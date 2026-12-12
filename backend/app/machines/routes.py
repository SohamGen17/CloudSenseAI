
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user

from app.models.user import User
from app.models.machine import Machine, MachineType

from app.schemas.machine import MachineCreate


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
