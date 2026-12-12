
import io
from datetime import datetime, timezone

import pandas as pd
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.machine import Machine
from app.models.reading import SensorReading

router = APIRouter(prefix="/api/v1", tags=["Historical Sensor Data"])


@router.post("/machines/{machine_id}/upload-csv")
async def upload_historical_csv(
    machine_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Verify that the machine belongs to the logged-in company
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
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    try:
        df = pd.read_csv(io.BytesIO(contents))
    except Exception:
        raise HTTPException(status_code=400, detail="Unable to read CSV file")

    if df.empty:
        raise HTTPException(status_code=400, detail="CSV contains no records")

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

    # Validate numeric sensor values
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

    if sensor_df.isnull().any().any():
        raise HTTPException(
            status_code=400,
            detail="Sensor columns cannot contain empty values"
        )

    if not sensor_df.map(lambda value: pd.notna(value) and abs(value) != float("inf")).all().all():
        raise HTTPException(
            status_code=400,
            detail="Sensor columns cannot contain infinite values"
        )

    # Save readings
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
