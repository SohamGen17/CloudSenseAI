
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.core.database import get_db
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token
)

from app.models.organization import Organization
from app.models.user import User

from app.schemas.auth import (
    RegisterRequest,
    LoginRequest,
    TokenResponse
)


router = APIRouter(
    prefix="/api/v1/auth",
    tags=["Authentication"]
)


@router.post("/register", status_code=201)
def register_company(
    data: RegisterRequest,
    db: Session = Depends(get_db)
):
    email = data.email.strip().lower()

    existing_user = db.query(User).filter(
        User.email == email
    ).first()

    existing_company = db.query(Organization).filter(
        Organization.email == email
    ).first()

    if existing_user or existing_company:
        raise HTTPException(
            status_code=409,
            detail="This email is already registered"
        )

    organization = Organization(
        name=data.company_name.strip(),
        industry=data.industry.strip(),
        email=email
    )

    try:
        db.add(organization)
        db.flush()

        user = User(
            name=data.name.strip(),
            email=email,
            hashed_password=hash_password(data.password),
            organization_id=organization.id,
            role="admin"
        )

        db.add(user)
        db.commit()

        db.refresh(organization)
        db.refresh(user)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Registration conflict. Please try again."
        )

    return {
        "message": "Company registered successfully",
        "organization_id": organization.id,
        "user_id": user.id,
        "company_name": organization.name
    }


@router.post("/login", response_model=TokenResponse)
def login(
    data: LoginRequest,
    db: Session = Depends(get_db)
):
    email = data.email.strip().lower()

    user = db.query(User).filter(
        User.email == email
    ).first()

    if not user or not verify_password(
        data.password,
        user.hashed_password
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    organization = db.query(Organization).filter(
        Organization.id == user.organization_id
    ).first()

    if not organization:
        raise HTTPException(
            status_code=403,
            detail="Organisation account is unavailable"
        )

    token = create_access_token({
        "sub": str(user.id),
        "organization_id": user.organization_id,
        "role": user.role
    })

    return {
        "access_token": token,
        "token_type": "bearer",
        "organization_id": user.organization_id,
        "user_id": user.id,
        "name": user.name,
        "company_name": organization.name
    }
