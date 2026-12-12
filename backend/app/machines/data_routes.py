
import io
import json
from datetime import datetime, timezone

import numpy as np
import pandas as pd

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile
)
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user

from app.models.user import User
from app.models.machine import Machine
from app.models.reading import SensorReading
from app.models.prediction import Prediction
from app.models.alert import Alert

from sqlalchemy import desc

from app.ml.anomaly_detection import (
    train_machine_model,
    predict_anomaly
)


router = APIRouter(
    prefix="/api/v1",
    tags=["Historical Sensor Data"]
)


# =====================================================
# REQUEST SCHEMAS
# =====================================================

class PredictionRequest(BaseModel):
    sensor_values: dict[str, float]


# =====================================================
# 1. HISTORICAL CSV UPLOAD
# =====================================================

@router.post("/machines/{machine_id}/upload-csv")
async def upload_historical_csv(
    machine_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # Verify machine ownership
    machine = db.query(Machine).filter(
        Machine.id == machine_id,
        Machine.organization_id == current_user.organization_id
    ).first()

    if not machine:
        raise HTTPException(
            status_code=404,
            detail="Machine not found"
        )

    # Validate file extension
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a CSV file"
        )

    contents = await file.read()

    if not contents:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty"
        )

    try:
        df = pd.read_csv(io.BytesIO(contents))
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Unable to read CSV file"
        )

    if df.empty:
        raise HTTPException(
            status_code=400,
            detail="CSV contains no records"
        )

    # Validate required sensor columns
    required_columns = list(machine.parameters.keys())

    missing_columns = [
        column for column in required_columns
        if column not in df.columns
    ]

    if missing_columns:
        raise HTTPException(
            status_code=400,
            detail={
                "message": "CSV is missing required sensor columns",
                "missing_columns": missing_columns
            }
        )

    # Convert sensor values to numeric
    try:
        sensor_df = df[required_columns].apply(
            pd.to_numeric,
            errors="raise"
        )
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=400,
            detail="Sensor columns must contain numeric values"
        )

    # Reject missing and infinite values
    if sensor_df.isnull().any().any():
        raise HTTPException(
            status_code=400,
            detail="Sensor columns cannot contain empty values"
        )

    if not np.isfinite(sensor_df.to_numpy(dtype=float)).all():
        raise HTTPException(
            status_code=400,
            detail="Sensor columns cannot contain infinite values"
        )

    # Create database records
    records = []

    for _, row in sensor_df.iterrows():

        records.append(
            SensorReading(
                organization_id=current_user.organization_id,
                machine_id=machine.id,
                readings={
                    column: float(row[column])
                    for column in required_columns
                },
                recorded_at=datetime.now(timezone.utc)
            )
        )

    try:
        db.add_all(records)
        db.commit()

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to save sensor readings"
        )

    return {
        "message": "Historical data uploaded successfully",
        "machine_id": machine.id,
        "machine_name": machine.name,
        "records_uploaded": len(records)
    }


# =====================================================
# 2. TRAIN MACHINE-SPECIFIC ML MODEL
# =====================================================

@router.post("/machines/{machine_id}/train-model")
def train_model_for_machine(
    machine_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # Verify machine ownership
    machine = db.query(Machine).filter(
        Machine.id == machine_id,
        Machine.organization_id == current_user.organization_id
    ).first()

    if not machine:
        raise HTTPException(
            status_code=404,
            detail="Machine not found"
        )

    # Retrieve historical sensor readings
    readings = db.query(SensorReading).filter(
        SensorReading.machine_id == machine_id,
        SensorReading.organization_id == current_user.organization_id
    ).all()

    if len(readings) < 10:
        raise HTTPException(
            status_code=400,
            detail="At least 10 historical readings are required"
        )

    # Convert readings into DataFrame
    sensor_data = pd.DataFrame([
        reading.readings for reading in readings
    ])

    # Ensure consistent feature ordering
    required_columns = list(machine.parameters.keys())

    if not all(column in sensor_data.columns for column in required_columns):
        raise HTTPException(
            status_code=400,
            detail="Historical data does not match machine configuration"
        )

    sensor_data = sensor_data[required_columns]

    # Train the model
    try:
        result = train_machine_model(
            machine_id=machine_id,
            sensor_data=sensor_data
        )

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    return {
        "message": "Machine model trained successfully",
        "machine_name": machine.name,
        **result
    }


# =====================================================
# 3. REAL-TIME ANOMALY PREDICTION + ALERT GENERATION
# =====================================================

@router.post("/machines/{machine_id}/predict")
def predict_machine_anomaly(
    machine_id: int,
    data: PredictionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # Verify machine ownership
    machine = db.query(Machine).filter(
        Machine.id == machine_id,
        Machine.organization_id == current_user.organization_id
    ).first()

    if not machine:
        raise HTTPException(
            status_code=404,
            detail="Machine not found"
        )

    # Verify sensor parameters match machine configuration
    if set(data.sensor_values.keys()) != set(machine.parameters.keys()):
        raise HTTPException(
            status_code=400,
            detail="Sensor parameters do not match machine configuration"
        )

    # Run ML prediction
    try:
        result = predict_anomaly(
            machine_id=machine_id,
            sensor_values=data.sensor_values
        )

    except FileNotFoundError:
        raise HTTPException(
            status_code=400,
            detail="No trained model found. Train the model first."
        )

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    # Create prediction database record
    prediction_record = Prediction(
        organization_id=current_user.organization_id,
        machine_id=machine.id,
        prediction=result["prediction"],
        anomaly_score=result["anomaly_score"],
        sensor_values=json.dumps(data.sensor_values)
    )

    alert_record = None

    try:
        db.add(prediction_record)

        # Obtain prediction ID before creating related alert
        db.flush()

        # Generate alert only for anomalies
        if result["prediction"] == "ANOMALY":

            alert_record = Alert(
                organization_id=current_user.organization_id,
                machine_id=machine.id,
                prediction_id=prediction_record.id,
                severity="HIGH",
                message=(
                    f"Abnormal operating condition detected "
                    f"for machine {machine.name}. "
                    f"Anomaly score: {result['anomaly_score']}"
                ),
                status="OPEN"
            )

            db.add(alert_record)

        # Save prediction and alert together
        db.commit()

        db.refresh(prediction_record)

        if alert_record:
            db.refresh(alert_record)

    except Exception:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Failed to save prediction or generate alert"
        )

    return {
        "message": "Prediction generated and saved successfully",
        "prediction_id": prediction_record.id,
        "machine_name": machine.name,
        **result,
        "alert_generated": alert_record is not None,
        "alert_id": alert_record.id if alert_record else None
    }


# =====================================================
# 4. MACHINE-SPECIFIC PREDICTION HISTORY
# =====================================================

@router.get("/machines/{machine_id}/predictions")
def get_machine_predictions(
    machine_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    # Verify machine ownership
    machine = db.query(Machine).filter(
        Machine.id == machine_id,
        Machine.organization_id == current_user.organization_id
    ).first()

    if not machine:
        raise HTTPException(
            status_code=404,
            detail="Machine not found"
        )

    # Retrieve prediction history
    predictions = db.query(Prediction).filter(
        Prediction.machine_id == machine_id,
        Prediction.organization_id == current_user.organization_id
    ).order_by(
        Prediction.predicted_at.desc()
    ).all()

    return {
        "machine_id": machine.id,
        "machine_name": machine.name,
        "total_predictions": len(predictions),
        "predictions": [
            {
                "prediction_id": record.id,
                "prediction": record.prediction,
                "anomaly_score": record.anomaly_score,
                "sensor_values": json.loads(record.sensor_values),
                "predicted_at": record.predicted_at
            }
            for record in predictions
        ]
    }

@router.get("/alerts")
def get_company_alerts(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    alerts = (
        db.query(Alert)
        .filter(Alert.organization_id == current_user.organization_id)
        .order_by(desc(Alert.created_at))
        .all()
    )

    return {
        "total_alerts": len(alerts),
        "alerts": [
            {
                "id": alert.id,
                "machine_id": alert.machine_id,
                "prediction_id": alert.prediction_id,
                "severity": alert.severity,
                "message": alert.message,
                "status": alert.status,
                "created_at": alert.created_at,
                "acknowledged_at": alert.acknowledged_at,
                "resolved_at": alert.resolved_at
            }
            for alert in alerts
        ]
    }
