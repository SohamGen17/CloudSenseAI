from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import desc, func
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_super_admin
from app.machines.routes import (
    normalize_supported_parameters,
    serialize_machine_type,
)
from app.models.alert import Alert
from app.models.machine import Machine, MachineType
from app.models.organization import Organization
from app.models.prediction import Prediction
from app.models.reading import SensorReading
from app.models.user import User
from app.schemas.machine import MachineTypeCreate, MachineTypeUpdate


router = APIRouter(
    prefix="/api/v1/super-admin",
    tags=["Super Admin"],
    dependencies=[Depends(require_super_admin)]
)


class TenantStatusRequest(BaseModel):
    is_active: bool


@router.get("/overview")
def get_platform_overview(db: Session = Depends(get_db)):
    total_orgs = db.query(Organization).count()
    active_orgs = db.query(Organization).filter(Organization.is_active.is_(True)).count()
    total_users = db.query(User).count()
    total_machines = db.query(Machine).count()
    active_machines = db.query(Machine).filter(Machine.status == "active").count()
    total_readings = db.query(SensorReading).count()
    total_predictions = db.query(Prediction).count()
    open_alerts = db.query(Alert).filter(Alert.status == "OPEN").count()
    global_categories = db.query(MachineType).filter(
        MachineType.organization_id.is_(None)
    ).count()
    private_categories = db.query(MachineType).filter(
        MachineType.organization_id.is_not(None)
    ).count()

    return {
        "total_organizations": total_orgs,
        "active_organizations": active_orgs,
        "suspended_organizations": total_orgs - active_orgs,
        "total_users": total_users,
        "total_machines": total_machines,
        "active_machines": active_machines,
        "total_readings": total_readings,
        "total_predictions": total_predictions,
        "open_alerts": open_alerts,
        "global_categories": global_categories,
        "private_categories": private_categories,
    }


@router.get("/tenants")
def list_tenants(db: Session = Depends(get_db)):
    organizations = db.query(Organization).order_by(Organization.created_at.desc()).all()

    tenants = []
    for org in organizations:
        users_count = db.query(User).filter(User.organization_id == org.id).count()
        machines_count = db.query(Machine).filter(Machine.organization_id == org.id).count()
        active_machines_count = db.query(Machine).filter(
            Machine.organization_id == org.id,
            Machine.status == "active"
        ).count()
        readings_count = db.query(SensorReading).filter(
            SensorReading.organization_id == org.id
        ).count()
        predictions_count = db.query(Prediction).filter(
            Prediction.organization_id == org.id
        ).count()
        open_alerts_count = db.query(Alert).filter(
            Alert.organization_id == org.id,
            Alert.status == "OPEN"
        ).count()

        tenants.append({
            "id": org.id,
            "name": org.name,
            "industry": org.industry,
            "email": org.email,
            "is_active": org.is_active,
            "created_at": org.created_at,
            "users_count": users_count,
            "machines_count": machines_count,
            "active_machines_count": active_machines_count,
            "readings_count": readings_count,
            "predictions_count": predictions_count,
            "open_alerts_count": open_alerts_count,
        })

    return {
        "total_tenants": len(tenants),
        "tenants": tenants,
    }


@router.patch("/tenants/{org_id}/status")
def update_tenant_status(
    org_id: int,
    data: TenantStatusRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_super_admin)
):
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    if org.id == current_user.organization_id and not data.is_active:
        raise HTTPException(
            status_code=400,
            detail="Cannot suspend the super admin's own organization"
        )

    org.is_active = data.is_active
    db.commit()
    db.refresh(org)

    return {
        "message": (
            f"Organization '{org.name}' reactivated"
            if org.is_active
            else f"Organization '{org.name}' suspended"
        ),
        "organization_id": org.id,
        "is_active": org.is_active,
    }


@router.get("/tenants/{org_id}/inspect")
def inspect_tenant(org_id: int, db: Session = Depends(get_db)):
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    users = (
        db.query(User)
        .filter(User.organization_id == org.id)
        .order_by(User.created_at.asc())
        .all()
    )
    machines = (
        db.query(Machine)
        .filter(Machine.organization_id == org.id)
        .order_by(Machine.id.asc())
        .all()
    )
    type_map = {
        mt.id: mt.name for mt in db.query(MachineType).all()
    }

    machine_rows = []
    for machine in machines:
        readings_count = db.query(SensorReading).filter(
            SensorReading.machine_id == machine.id
        ).count()
        predictions_count = db.query(Prediction).filter(
            Prediction.machine_id == machine.id
        ).count()
        open_alerts_count = db.query(Alert).filter(
            Alert.machine_id == machine.id,
            Alert.status == "OPEN"
        ).count()
        machine_rows.append({
            "id": machine.id,
            "name": machine.name,
            "machine_type": type_map.get(machine.machine_type_id, f"Type #{machine.machine_type_id}"),
            "status": machine.status,
            "parameters": machine.parameters,
            "readings_count": readings_count,
            "predictions_count": predictions_count,
            "open_alerts_count": open_alerts_count,
            "created_at": machine.created_at,
        })

    recent_alerts = (
        db.query(Alert)
        .filter(Alert.organization_id == org.id)
        .order_by(desc(Alert.created_at))
        .limit(20)
        .all()
    )

    return {
        "organization": {
            "id": org.id,
            "name": org.name,
            "industry": org.industry,
            "email": org.email,
            "is_active": org.is_active,
            "created_at": org.created_at,
        },
        "users": [
            {
                "id": u.id,
                "name": u.name,
                "email": u.email,
                "role": u.role,
                "created_at": u.created_at,
            }
            for u in users
        ],
        "machines": machine_rows,
        "recent_alerts": [
            {
                "id": a.id,
                "machine_id": a.machine_id,
                "severity": a.severity,
                "message": a.message,
                "status": a.status,
                "created_at": a.created_at,
            }
            for a in recent_alerts
        ],
    }


@router.get("/machine-types")
def list_all_machine_types(db: Session = Depends(get_db)):
    types = db.query(MachineType).order_by(
        MachineType.organization_id.is_not(None),
        MachineType.id.asc()
    ).all()
    org_map = {org.id: org.name for org in db.query(Organization).all()}

    items = []
    for item in types:
        machine_count = db.query(Machine).filter(
            Machine.machine_type_id == item.id
        ).count()
        payload = serialize_machine_type(item)
        payload["organization_name"] = (
            org_map.get(item.organization_id)
            if item.organization_id is not None
            else "Global Catalog"
        )
        payload["machines_using_count"] = machine_count
        items.append(payload)

    return {
        "total": len(items),
        "machine_types": items,
    }


@router.post("/machine-types", status_code=201)
def create_global_machine_type(
    data: MachineTypeCreate,
    db: Session = Depends(get_db)
):
    name = data.name.strip()
    if len(name) < 2:
        raise HTTPException(
            status_code=400,
            detail="Category name must be at least 2 characters"
        )

    conflict = db.query(MachineType).filter(
        func.lower(MachineType.name) == name.lower()
    ).first()

    if conflict:
        raise HTTPException(
            status_code=409,
            detail="A machine category with this name already exists"
        )

    normalized_params = normalize_supported_parameters(data.supported_parameters)

    machine_type = MachineType(
        name=name,
        description=data.description.strip() if data.description else None,
        organization_id=None,
        supported_parameters=normalized_params
    )

    db.add(machine_type)
    db.commit()
    db.refresh(machine_type)

    return {
        "message": "Global catalog category created successfully",
        "machine_type": serialize_machine_type(machine_type),
    }


@router.patch("/machine-types/{type_id}")
def update_machine_type(
    type_id: int,
    data: MachineTypeUpdate,
    db: Session = Depends(get_db)
):
    machine_type = db.query(MachineType).filter(MachineType.id == type_id).first()
    if not machine_type:
        raise HTTPException(status_code=404, detail="Machine category not found")

    if data.name is not None:
        cleaned_name = data.name.strip()
        if len(cleaned_name) < 2:
            raise HTTPException(
                status_code=400,
                detail="Category name must be at least 2 characters"
            )
        conflict = db.query(MachineType).filter(
            func.lower(MachineType.name) == cleaned_name.lower(),
            MachineType.id != type_id
        ).first()
        if conflict:
            raise HTTPException(
                status_code=409,
                detail="Another machine category with this name already exists"
            )
        machine_type.name = cleaned_name

    if data.description is not None:
        machine_type.description = data.description.strip() or None

    if data.supported_parameters is not None:
        machine_type.supported_parameters = normalize_supported_parameters(
            data.supported_parameters
        )

    db.commit()
    db.refresh(machine_type)

    return {
        "message": "Machine category updated successfully",
        "machine_type": serialize_machine_type(machine_type),
    }


@router.delete("/machine-types/{type_id}")
def delete_machine_type(
    type_id: int,
    db: Session = Depends(get_db)
):
    machine_type = db.query(MachineType).filter(MachineType.id == type_id).first()
    if not machine_type:
        raise HTTPException(status_code=404, detail="Machine category not found")

    in_use_count = db.query(Machine).filter(
        Machine.machine_type_id == type_id
    ).count()

    if in_use_count > 0:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot delete category while {in_use_count} machine(s) use it"
        )

    name = machine_type.name
    db.delete(machine_type)
    db.commit()

    return {
        "message": f"Category '{name}' deleted successfully",
        "type_id": type_id,
    }
