
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.core.database import get_db
from app.core.dependencies import get_current_user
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
    TokenResponse,
    UpdateCredentialsRequest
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

    if not organization.is_active and user.role != "super_admin":
        raise HTTPException(
            status_code=403,
            detail="Organization account is suspended. Contact platform administrator."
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
        "company_name": organization.name,
        "role": user.role,
        "email": user.email
    }


@router.patch("/credentials")
def update_account_credentials(
    data: UpdateCredentialsRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not verify_password(data.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=400,
            detail="Current password is incorrect"
        )

    organization = db.query(Organization).filter(
        Organization.id == current_user.organization_id
    ).first()

    if not organization:
        raise HTTPException(
            status_code=404,
            detail="Associated organization not found"
        )

    has_changes = False
    old_email = current_user.email

    if data.new_email is not None and data.new_email.strip():
        cleaned_email = data.new_email.strip().lower()
        if "@" not in cleaned_email or "." not in cleaned_email.split("@")[-1] or " " in cleaned_email:
            raise HTTPException(
                status_code=400,
                detail="Please enter a valid email address"
            )

        if cleaned_email != current_user.email:
            email_in_users = db.query(User).filter(
                User.email == cleaned_email,
                User.id != current_user.id
            ).first()
            email_in_orgs = db.query(Organization).filter(
                Organization.email == cleaned_email,
                Organization.id != current_user.organization_id
            ).first()

            if email_in_users or email_in_orgs:
                raise HTTPException(
                    status_code=409,
                    detail="This email is already in use by another account"
                )

            current_user.email = cleaned_email
            if organization.email == old_email:
                organization.email = cleaned_email
            has_changes = True

    if data.new_password is not None and data.new_password != "":
        if len(data.new_password) < 8:
            raise HTTPException(
                status_code=400,
                detail="New password must be at least 8 characters long"
            )
        current_user.hashed_password = hash_password(data.new_password)
        has_changes = True

    if data.name is not None and data.name.strip():
        cleaned_name = data.name.strip()
        if cleaned_name != current_user.name:
            current_user.name = cleaned_name
            has_changes = True

    if not has_changes:
        raise HTTPException(
            status_code=400,
            detail="Provide a new email, password, or display name to update"
        )

    try:
        db.commit()
        db.refresh(current_user)
        db.refresh(organization)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Account update conflict. Please verify the email address."
        )

    token = create_access_token({
        "sub": str(current_user.id),
        "organization_id": current_user.organization_id,
        "role": current_user.role
    })

    return {
        "message": "Account credentials updated successfully",
        "access_token": token,
        "token_type": "bearer",
        "organization_id": current_user.organization_id,
        "user_id": current_user.id,
        "name": current_user.name,
        "company_name": organization.name,
        "role": current_user.role,
        "email": current_user.email
    }
