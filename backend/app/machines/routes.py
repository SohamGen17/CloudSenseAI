import re
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin

from app.models.user import User
from app.models.machine import Machine, MachineType
from app.models.reading import SensorReading
from app.models.prediction import Prediction
from app.models.alert import Alert
from app.ml.anomaly_detection import delete_machine_model

from app.schemas.machine import (
    MachineCreate,
    MachineStatusUpdate,
    MachineTypeCreate
)


router = APIRouter(
    prefix="/api/v1",
    tags=["Machine Management"]
)


def normalize_supported_parameters(parameters):
    """Validate and normalize machine sensor definitions to snake_case keys."""
    if not parameters:
        raise HTTPException(
            status_code=400,
            detail="At least one sensor parameter is required"
        )

    normalized_params = []
    seen_names = set()

    for param in parameters:
        param_name = re.sub(
            r"[^a-z0-9]+",
            "_",
            param.name.strip().lower()
        ).strip("_")
        param_unit = param.unit.strip()
        param_desc = param.description.strip() if param.description else None

        if not param_name:
            raise HTTPException(
                status_code=400,
                detail="Each sensor parameter must have a valid name"
            )
        if not param_unit:
            raise HTTPException(
                status_code=400,
                detail=f"Sensor parameter '{param_name}' requires a unit"
            )
        if param_name in seen_names:
            raise HTTPException(
                status_code=400,
                detail=f"Duplicate sensor parameter '{param_name}'"
            )

        seen_names.add(param_name)
        entry = {
            "name": param_name,
            "unit": param_unit
        }
        if param_desc:
            entry["description"] = param_desc
        normalized_params.append(entry)

    return normalized_params


def serialize_machine_type(machine_type: MachineType):
    return {
        "id": machine_type.id,
        "name": machine_type.name,
        "description": machine_type.description,
        "organization_id": machine_type.organization_id,
        "scope": "global" if machine_type.organization_id is None else "organization",
        "supported_parameters": machine_type.supported_parameters
    }


@router.get("/machine-types")
def get_machine_types(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    types = (
        db.query(MachineType)
        .filter(
            or_(
                MachineType.organization_id.is_(None),
                MachineType.organization_id == current_user.organization_id
            )
        )
        .order_by(MachineType.organization_id.is_not(None), MachineType.id.asc())
        .all()
    )
    return [serialize_machine_type(item) for item in types]


@router.post("/machine-types", status_code=201)
def create_machine_type(
    data: MachineTypeCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    name = data.name.strip()
    if len(name) < 2:
        raise HTTPException(
            status_code=400,
            detail="Category name must be at least 2 characters"
        )

    if data.is_global and current_user.role != "super_admin":
        raise HTTPException(
            status_code=403,
            detail="Only super admins can publish categories to the global catalog"
        )

    target_org_id = None if data.is_global else current_user.organization_id

    if target_org_id is None:
        conflict = db.query(MachineType).filter(
            func.lower(MachineType.name) == name.lower()
        ).first()
    else:
        conflict = db.query(MachineType).filter(
            func.lower(MachineType.name) == name.lower(),
            or_(
                MachineType.organization_id.is_(None),
                MachineType.organization_id == target_org_id
            )
        ).first()

    if conflict:
        raise HTTPException(
            status_code=409,
            detail="A machine category with this name already exists in this scope"
        )

    normalized_params = normalize_supported_parameters(data.supported_parameters)

    machine_type = MachineType(
        name=name,
        description=data.description.strip() if data.description else None,
        organization_id=target_org_id,
        supported_parameters=normalized_params
    )

    db.add(machine_type)
    db.commit()
    db.refresh(machine_type)

    return {
        "message": "Machine category created successfully",
        "machine_type": serialize_machine_type(machine_type)
    }


@router.post("/machines", status_code=201)
def register_machine(
    data: MachineCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    machine_type = db.query(MachineType).filter(
        MachineType.id == data.machine_type_id,
        or_(
            MachineType.organization_id.is_(None),
            MachineType.organization_id == current_user.organization_id
        )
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
    current_user: User = Depends(require_admin)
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
    current_user: User = Depends(require_admin)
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
