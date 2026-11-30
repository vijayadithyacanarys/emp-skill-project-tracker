import secrets
import uuid
from decimal import Decimal

from sqlalchemy import insert, select
from sqlalchemy.exc import IntegrityError

from app.database import SessionLocal
from app.models.employee import Employee
from app.models.employee_role import EmployeeRole
from app.models.employee_credential import EmployeeCredential
from app.models.role import Role
from app.utils.security import hashed_password


def create_admin():
    name = input("Enter admin name: ").strip()
    email = input("Enter admin email: ").strip()

    if not name:
        raise ValueError("Admin name cannot be empty")

    if not email:
        raise ValueError("Admin email cannot be empty")

    if len(name) > 100:
        raise ValueError("Admin name cannot exceed 100 characters")

    if len(email) > 150:
        raise ValueError("Admin email cannot exceed 150 characters")

    temporary_password = secrets.token_urlsafe(16)

    employee_id = uuid.uuid4()
    credential_version = uuid.uuid4()

    try:
        with SessionLocal() as db:
            with db.begin():

                # 1. Check whether employee already exists
                employee_table = Employee.__table__

                existing_employee = db.execute(
                    select(employee_table.c.employee_id).where(
                        employee_table.c.email == email
                    )
                ).first()

                if existing_employee:
                    raise ValueError(
                        f"An employee with email {email} already exists"
                    )

                # 2. Find the existing Admin role
                role_table = Role.__table__

                roles = db.execute(
                    select(
                        role_table.c.role_id,
                        role_table.c.role_name,
                    )
                ).all()

                admin_role = next(
                    (
                        role
                        for role in roles
                        if role.role_name == "Admin"
                    ),
                    None,
                )

                if admin_role is None:
                    raise ValueError(
                        "Admin role not found. Run the RBAC seeder first."
                    )

                # 3. Create employee
                db.execute(
                    insert(employee_table).values(
                        employee_id=employee_id,
                        name=name,
                        email=email,
                        experience_years=Decimal("0.0"),
                        status="active",
                    )
                )

                # 4. Assign Admin role
                db.execute(
                    insert(EmployeeRole.__table__).values(
                        employee_id=employee_id,
                        role_id=admin_role.role_id,
                    )
                )

                # 5. Create hashed credentials
                db.execute(
                    insert(EmployeeCredential.__table__).values(
                        emp_email=email,
                        password_hash=hashed_password(
                            temporary_password
                        ),
                        credential_version=credential_version,
                    )
                )

        # Transaction has committed successfully here.
        print("\nAdmin account created successfully!")
        print("-----------------------------------")
        print(f"Name: {name}")
        print(f"Email: {email}")
        print(f"Temporary password: {temporary_password}")
        print("-----------------------------------")
        print("Save this password securely. It will not be shown again.")
        print("Log in using this password and change it.")

    except IntegrityError as exc:
        raise RuntimeError(
            "Admin creation failed because of a database constraint. "
            "Check whether the employee or credentials already exist."
        ) from exc


if __name__ == "__main__":
    try:
        create_admin()
    except (ValueError, RuntimeError) as exc:
        print(f"\nError: {exc}")