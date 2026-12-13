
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
from datetime import datetime, timezone

from sqlalchemy import desc, func

import math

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

class AlertStatusRequest(BaseModel):
    status: str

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

    if machine.status == "inactive":
        machine.status = "active"
        db.commit()
        db.refresh(machine)

    return {
        "message": "Machine model trained successfully",
        "machine_name": machine.name,
        "status": machine.status,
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


@router.patch("/alerts/{alert_id}/status")
def update_alert_status(
    alert_id: int,
    data: AlertStatusRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    allowed_statuses = ["ACKNOWLEDGED", "RESOLVED"]

    new_status = data.status.strip().upper()

    if new_status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Status must be ACKNOWLEDGED or RESOLVED"
        )

    alert = (
        db.query(Alert)
        .filter(
            Alert.id == alert_id,
            Alert.organization_id == current_user.organization_id
        )
        .first()
    )

    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")

    if alert.status == "RESOLVED":
        raise HTTPException(
            status_code=400,
            detail="Resolved alerts cannot be updated"
        )

    now = datetime.now(timezone.utc)

    if new_status == "ACKNOWLEDGED":
        if alert.status != "OPEN":
            raise HTTPException(
                status_code=400,
                detail="Only OPEN alerts can be acknowledged"
            )
        alert.status = "ACKNOWLEDGED"
        alert.acknowledged_at = now

    elif new_status == "RESOLVED":
        if alert.status not in ["OPEN", "ACKNOWLEDGED"]:
            raise HTTPException(
                status_code=400,
                detail="Alert cannot be resolved in its current state"
            )
        alert.status = "RESOLVED"
        alert.resolved_at = now

    db.commit()
    db.refresh(alert)

    return {
        "message": "Alert status updated successfully",
        "alert_id": alert.id,
        "status": alert.status,
        "acknowledged_at": alert.acknowledged_at,
        "resolved_at": alert.resolved_at
    }

@router.post("/machines/{machine_id}/telemetry")
def ingest_telemetry(
    machine_id: int,
    data: PredictionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Verify machine ownership
    machine = (
        db.query(Machine)
        .filter(
            Machine.id == machine_id,
            Machine.organization_id == current_user.organization_id
        )
        .first()
    )

    if not machine:
        raise HTTPException(status_code=404, detail="Machine not found")

    # Validate sensor parameters
    if set(data.sensor_values.keys()) != set(machine.parameters.keys()):
        raise HTTPException(
            status_code=400,
            detail="Sensor parameters do not match machine configuration"
        )

    if not all(math.isfinite(value) for value in data.sensor_values.values()):
        raise HTTPException(
            status_code=400,
            detail="Sensor values must be finite numbers"
        )

    try:
        # Run anomaly detection
        result = predict_anomaly(machine_id, data.sensor_values)

        now = datetime.now(timezone.utc)

        # Save incoming sensor reading
        reading = SensorReading(
            organization_id=current_user.organization_id,
            machine_id=machine_id,
            readings=data.sensor_values,
            recorded_at=now
        )

        # Save prediction
        prediction_record = Prediction(
            organization_id=current_user.organization_id,
            machine_id=machine_id,
            prediction=result["prediction"],
            anomaly_score=result["anomaly_score"],
            sensor_values=json.dumps(data.sensor_values),
            predicted_at=now
        )

        db.add(reading)
        db.add(prediction_record)
        db.flush()

        # Automatically generate alert for anomalies
        alert_record = None

        if result["prediction"] == "ANOMALY":
            alert_record = Alert(
                organization_id=current_user.organization_id,
                machine_id=machine_id,
                prediction_id=prediction_record.id,
                severity="HIGH",
                message=(
                    f"Anomaly detected in {machine.name}. "
                    f"Anomaly score: {result['anomaly_score']}"
                ),
                status="OPEN"
            )

            db.add(alert_record)

        if machine.status == "inactive":
            machine.status = "active"

        db.commit()
        db.refresh(prediction_record)
        db.refresh(machine)

        if alert_record:
            db.refresh(alert_record)

        return {
            "message": "Telemetry received and processed successfully",
            "machine_id": machine_id,
            "machine_name": machine.name,
            "status": machine.status,
            "reading_id": reading.id,
            "prediction_id": prediction_record.id,
            **result,
            "alert_generated": alert_record is not None,
            "alert_id": alert_record.id if alert_record else None
        }

    except FileNotFoundError as error:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(error))

    except Exception as error:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(error))

@router.get("/dashboard/summary")
def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    org_id = current_user.organization_id

    total_machines = db.query(Machine).filter(
        Machine.organization_id == org_id
    ).count()

    active_machines = db.query(Machine).filter(
        Machine.organization_id == org_id,
        Machine.status == "active"
    ).count()

    total_readings = db.query(SensorReading).filter(
        SensorReading.organization_id == org_id
    ).count()

    total_predictions = db.query(Prediction).filter(
        Prediction.organization_id == org_id
    ).count()

    normal_predictions = db.query(Prediction).filter(
        Prediction.organization_id == org_id,
        Prediction.prediction == "NORMAL"
    ).count()

    anomaly_predictions = db.query(Prediction).filter(
        Prediction.organization_id == org_id,
        Prediction.prediction == "ANOMALY"
    ).count()

    open_alerts = db.query(Alert).filter(
        Alert.organization_id == org_id,
        Alert.status == "OPEN"
    ).count()

    acknowledged_alerts = db.query(Alert).filter(
        Alert.organization_id == org_id,
        Alert.status == "ACKNOWLEDGED"
    ).count()

    resolved_alerts = db.query(Alert).filter(
        Alert.organization_id == org_id,
        Alert.status == "RESOLVED"
    ).count()

    return {
        "organization_id": org_id,
        "machine_metrics": {
            "total_machines": total_machines,
            "active_machines": active_machines,
            "inactive_machines": total_machines - active_machines
        },
        "telemetry_metrics": {
            "total_readings": total_readings
        },
        "prediction_metrics": {
            "total_predictions": total_predictions,
            "normal_predictions": normal_predictions,
            "anomaly_predictions": anomaly_predictions
        },
        "alert_metrics": {
            "open_alerts": open_alerts,
            "acknowledged_alerts": acknowledged_alerts,
            "resolved_alerts": resolved_alerts
        }
    }


@router.get("/dashboard/prediction-trends")
def get_prediction_trends(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    predictions = (
        db.query(Prediction)
        .filter(
            Prediction.organization_id == current_user.organization_id
        )
        .order_by(Prediction.predicted_at.asc())
        .all()
    )

    trends = {}

    for prediction in predictions:
        date_key = prediction.predicted_at.strftime("%Y-%m-%d")

        if date_key not in trends:
            trends[date_key] = {
                "date": date_key,
                "normal": 0,
                "anomaly": 0,
                "total": 0
            }

        if prediction.prediction == "NORMAL":
            trends[date_key]["normal"] += 1
        elif prediction.prediction == "ANOMALY":
            trends[date_key]["anomaly"] += 1

        trends[date_key]["total"] += 1

    return {
        "total_days": len(trends),
        "trends": list(trends.values())
    }


@router.get("/dashboard/machine-analytics")
def get_machine_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    machines = (
        db.query(Machine)
        .filter(Machine.organization_id == current_user.organization_id)
        .all()
    )

    analytics = []

    for machine in machines:
        total_readings = db.query(SensorReading).filter(
            SensorReading.machine_id == machine.id,
            SensorReading.organization_id == current_user.organization_id
        ).count()

        total_predictions = db.query(Prediction).filter(
            Prediction.machine_id == machine.id,
            Prediction.organization_id == current_user.organization_id
        ).count()

        normal_predictions = db.query(Prediction).filter(
            Prediction.machine_id == machine.id,
            Prediction.organization_id == current_user.organization_id,
            Prediction.prediction == "NORMAL"
        ).count()

        anomaly_predictions = db.query(Prediction).filter(
            Prediction.machine_id == machine.id,
            Prediction.organization_id == current_user.organization_id,
            Prediction.prediction == "ANOMALY"
        ).count()

        open_alerts = db.query(Alert).filter(
            Alert.machine_id == machine.id,
            Alert.organization_id == current_user.organization_id,
            Alert.status == "OPEN"
        ).count()

        analytics.append({
            "machine_id": machine.id,
            "machine_name": machine.name,
            "status": machine.status,
            "total_readings": total_readings,
            "total_predictions": total_predictions,
            "normal_predictions": normal_predictions,
            "anomaly_predictions": anomaly_predictions,
            "open_alerts": open_alerts
        })

    return {
        "total_machines": len(machines),
        "machines": analytics
    }
