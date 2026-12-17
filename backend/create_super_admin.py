"""
CLI helper to bootstrap or promote a Super Admin developer account.

Usage:
    # Promote an existing registered user to super_admin
    python create_super_admin.py --promote admin@company.com

    # Or create a dedicated platform super_admin account
    python create_super_admin.py --create --email dev@cloudsense.ai --password YourStrongPassword --name "Platform Admin"
"""

import argparse
import sys

from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.models.alert import Alert  # noqa: F401
from app.models.machine import Machine, MachineType  # noqa: F401
from app.models.organization import Organization
from app.models.prediction import Prediction  # noqa: F401
from app.models.reading import SensorReading  # noqa: F401
from app.models.user import User


def promote_user(email: str):
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email.strip().lower()).first()
        if not user:
            print(f"Error: No user found with email '{email}'.")
            sys.exit(1)

        user.role = "super_admin"
        db.commit()
        print(f"Success: '{user.email}' (id={user.id}) is now role='super_admin'.")
    finally:
        db.close()


def create_super_admin(email: str, password: str, name: str, company_name: str):
    if len(password) < 8:
        print("Error: Password must be at least 8 characters.")
        sys.exit(1)

    cleaned_email = email.strip().lower()
    db = SessionLocal()
    try:
        existing_user = db.query(User).filter(User.email == cleaned_email).first()
        if existing_user:
            print(
                f"User '{cleaned_email}' already exists. Use --promote {cleaned_email} instead."
            )
            sys.exit(1)

        org = db.query(Organization).filter(Organization.email == cleaned_email).first()
        if not org:
            org = Organization(
                name=company_name.strip(),
                industry="Platform Operations",
                email=cleaned_email,
                is_active=True,
            )
            db.add(org)
            db.flush()

        user = User(
            name=name.strip(),
            email=cleaned_email,
            hashed_password=hash_password(password),
            organization_id=org.id,
            role="super_admin",
        )
        db.add(user)
        db.commit()
        print(
            f"Success: Created super_admin '{user.email}' in organization '{org.name}'."
        )
    finally:
        db.close()


def main():
    Base.metadata.create_all(bind=engine)

    parser = argparse.ArgumentParser(
        description="Manage CloudSense-AI super_admin accounts."
    )
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument(
        "--promote",
        metavar="EMAIL",
        help="Promote an existing user to super_admin",
    )
    group.add_argument(
        "--create",
        action="store_true",
        help="Create a new super_admin organization and user",
    )

    parser.add_argument("--email", help="Super admin email (with --create)")
    parser.add_argument("--password", help="Super admin password (with --create)")
    parser.add_argument(
        "--name",
        default="Platform Super Admin",
        help="Display name (with --create)",
    )
    parser.add_argument(
        "--company",
        default="CloudSense-AI Platform",
        help="Organization name (with --create)",
    )

    args = parser.parse_args()

    if args.promote:
        promote_user(args.promote)
    elif args.create:
        if not args.email or not args.password:
            parser.error("--create requires --email and --password")
        create_super_admin(args.email, args.password, args.name, args.company)


if __name__ == "__main__":
    main()
