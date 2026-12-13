
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user

from app.models.user import User
from app.models.machine import Machine, MachineType
from app.models.reading import SensorReading
from app.models.prediction import Prediction
from app.models.alert import Alert
from app.ml.anomaly_detection import delete_machine_model

from app.schemas.machine import MachineCreate, MachineStatusUpdate


router = APIRouter(
    prefix="/api/v1",
    tags=["Machine Management"]
)


@router.get("/machine-types")
def get_machine_types(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return db.query(MachineType).all()


@router.post("/machines", status_code=201)
def register_machine(
    data: MachineCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    machine_type = db.query(MachineType).filter(
        MachineType.id == data.machine_type_id
    ).first()

    if not machine_type:
        raise HTTPException(
            status_code=404,
            detail="Machine type not found"
        )

    supported = {
        parameter["name"]: parameter
        for parameter in machine_type.supported_parameters
    }

    if not data.parameters:
        raise HTTPException(
            status_code=400,
            detail="At least one sensor parameter is required"
        )

    invalid_parameters = [
        name for name in data.parameters
        if name not in supported
    ]

    if invalid_parameters:
        raise HTTPException(
            status_code=400,
            detail={
                "message": "Unsupported sensor parameters",
                "invalid_parameters": invalid_parameters
            }
        )

    machine = Machine(
        name=data.name.strip(),
        organization_id=current_user.organization_id,
        machine_type_id=data.machine_type_id,
        parameters=data.parameters,
        status="inactive"
    )

    db.add(machine)
    db.commit()
    db.refresh(machine)

    return {
        "message": "Machine registered successfully",
        "machine": {
            "id": machine.id,
            "name": machine.name,
            "organization_id": machine.organization_id,
            "machine_type_id": machine.machine_type_id,
            "parameters": machine.parameters,
            "status": machine.status
        }
    }


@router.get("/machines")
def get_company_machines(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    machines = db.query(Machine).filter(
        Machine.organization_id == current_user.organization_id
    ).all()

    return machines


@router.get("/machines/{machine_id}")
def get_machine(
    machine_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    machine = db.query(Machine).filter(
        Machine.id == machine_id,
        Machine.organization_id == current_user.organization_id
    ).first()

    if not machine:
        raise HTTPException(
            status_code=404,
            detail="Machine not found"
        )

    return machine


@router.patch("/machines/{machine_id}/status")
def update_machine_status(
    machine_id: int,
    data: MachineStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    allowed_statuses = {"active", "inactive", "maintenance"}
    new_status = data.status.strip().lower()

    if new_status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Status must be one of: active, inactive, maintenance"
        )

    machine = db.query(Machine).filter(
        Machine.id == machine_id,
        Machine.organization_id == current_user.organization_id
    ).first()

    if not machine:
        raise HTTPException(
            status_code=404,
            detail="Machine not found"
        )

    machine.status = new_status
    db.commit()
    db.refresh(machine)

    return {
        "message": "Machine status updated successfully",
        "machine_id": machine.id,
        "status": machine.status
    }


@router.delete("/machines/{machine_id}")
def delete_machine(
    machine_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    machine = db.query(Machine).filter(
        Machine.id == machine_id,
        Machine.organization_id == current_user.organization_id
    ).first()

    if not machine:
        raise HTTPException(
            status_code=404,
            detail="Machine not found"
        )

    machine_name = machine.name

    try:
        # Delete dependent records in foreign-key order (alerts -> predictions -> readings -> machine)
        deleted_alerts = db.query(Alert).filter(
            Alert.machine_id == machine_id,
            Alert.organization_id == current_user.organization_id
        ).delete(synchronize_session=False)

        deleted_predictions = db.query(Prediction).filter(
            Prediction.machine_id == machine_id,
            Prediction.organization_id == current_user.organization_id
        ).delete(synchronize_session=False)

        deleted_readings = db.query(SensorReading).filter(
            SensorReading.machine_id == machine_id,
            SensorReading.organization_id == current_user.organization_id
        ).delete(synchronize_session=False)

        db.delete(machine)
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to delete machine and associated data"
        )

    model_deleted = delete_machine_model(machine_id)

    return {
        "message": "Machine deleted successfully",
        "machine_id": machine_id,
        "machine_name": machine_name,
        "deleted_alerts": deleted_alerts,
        "deleted_predictions": deleted_predictions,
        "deleted_readings": deleted_readings,
        "model_deleted": model_deleted
    }
