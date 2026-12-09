import uuid

from sqlalchemy import insert, select
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.db_compat import validate_email_whitespace
from app.models.employee import Employee
from app.models.role import Role
from app.schemas.employee import EmployeeCreate, EmployeeUpdate
from app.models.employee_skill import EmployeeSkill
from app.models.employee_project_allocation import EmployeeProjectAllocation
from app.models.employee_role import EmployeeRole
import secrets

from app.models.employee_credential import EmployeeCredential
from app.utils.security import hashed_password


# CREATE EMPLOYEE
def create_employee(db: Session, employee_data: EmployeeCreate):
    validate_email_whitespace(
        employee_data.email,
        db.get_bind().dialect.name,
    )

    role_ids = employee_data.role_ids

    roles = db.scalars(
        select(Role).where(Role.role_id.in_(role_ids))
    ).all()

    existing_role_ids = {role.role_id for role in roles}
    missing_role_ids = set(role_ids) - existing_role_ids

    if missing_role_ids:
        raise ValueError(
            f"Role IDs do not exist: {sorted(missing_role_ids)}"
        )

    existing_employee = db.scalar(
        select(Employee).where(Employee.email == employee_data.email)
    )

    if existing_employee:
        raise ValueError("Email already registered")

    temporary_password = secrets.token_urlsafe(16)

    new_employee = Employee(
        employee_id=uuid.uuid4(),
        name=employee_data.name,
        email=employee_data.email,
        experience_years=employee_data.experience_years,
        status=employee_data.status,
    )

    try:
        db.add(new_employee)
        db.flush()

        new_employee.employee_role_assignments = [
            EmployeeRole(role_id=role_id)
            for role_id in role_ids
        ]

        db.add(
            EmployeeCredential(
                emp_email=new_employee.email,
                password_hash=hashed_password(temporary_password),
                credential_version=uuid.uuid4(),
            )
        )

        db.commit()
        db.refresh(new_employee)

        return new_employee, temporary_password

    except IntegrityError as error:
        db.rollback()

        message = str(error.orig).lower()

        if "email" in message:
            raise ValueError(
                "Email already registered"
            ) from error

        raise ValueError(
            "Unable to create employee due to conflicting data"
        ) from error

# GET ALL EMPLOYEES
def get_all_employees(db: Session):

    statement = select(Employee).order_by(Employee.name)

    return db.scalars(statement).all()


# GET EMPLOYEE BY ID
def get_employee_by_id(db: Session, employee_id: uuid.UUID):

    return db.get(Employee, employee_id)


# UPDATE EMPLOYEE
def update_employee(
    db: Session,
    employee_id: uuid.UUID,
    employee_data: EmployeeUpdate
):
    employee = db.get(Employee, employee_id)

    if employee is None:
        return None

    updates = employee_data.model_dump(exclude_unset=True)

    if "email" in updates:
        validate_email_whitespace(
            updates["email"],
            db.get_bind().dialect.name,
        )

        existing_employee = db.scalar(
            select(Employee).where(
                Employee.email == updates["email"],
                Employee.employee_id != employee_id
            )
        )

        if existing_employee:
            raise ValueError("Email already registered")

    # Validate role assignments before changing the employee
    if "role_ids" in updates:
        role_ids = updates.pop("role_ids")

        if role_ids is None:
            raise ValueError("role_ids cannot be null")

        roles = db.scalars(
            select(Role).where(Role.role_id.in_(role_ids))
        ).all()

        existing_role_ids = {role.role_id for role in roles}
        missing_role_ids = set(role_ids) - existing_role_ids

        if missing_role_ids:
            raise ValueError(
                f"Role IDs do not exist: {sorted(missing_role_ids)}"
            )

    else:
        role_ids = None

    try:
        # Update ordinary employee fields
        for field, value in updates.items():
            setattr(employee, field, value)

        # Replace role assignments only when role_ids was supplied
        if role_ids is not None:
            employee.employee_role_assignments = [
                EmployeeRole(role_id=role_id)
                for role_id in role_ids
            ]

        db.commit()
        db.refresh(employee)

        return employee

    except IntegrityError as error:
        db.rollback()

        message = str(error.orig).lower()

        if "email" in message:
            raise ValueError(
                "Email already registered"
            ) from error

        raise ValueError(
            "Unable to update employee due to conflicting data"
        ) from error

# DELETE EMPLOYEE
def delete_employee(db: Session, employee_id: uuid.UUID):

    employee = db.get(Employee, employee_id)

    if employee is None:
        return False

    has_skills = db.scalar(
        select(EmployeeSkill.employee_id)
        .where(EmployeeSkill.employee_id == employee_id)
        .limit(1)
    ) is not None
    has_allocations = db.scalar(
        select(EmployeeProjectAllocation.allocation_id)
        .where(
            (EmployeeProjectAllocation.employee_id == employee_id)
            | (EmployeeProjectAllocation.assigned_by == employee_id)
        )
        .limit(1)
    ) is not None

    if has_skills or has_allocations:
        employee.status = "inactive"
        db.commit()
        db.refresh(employee)
        return True

    try:
        db.delete(employee)
        db.commit()

        return True

    except IntegrityError:
        db.rollback()
        raise RuntimeError(
            "Cannot delete employee because related records exist"
        )


def bulk_insert_employees(db: Session, batch):
    dialect_name = db.get_bind().dialect.name

    records = []
    employee_roles = []
    employee_credentials = []
    generated_credentials = []

    batch_emails = set()

    for record in batch:
        record = dict(record)

        row_number = record.pop("_row_number", None)
        row_label = (
            f"Row {row_number}" if row_number is not None else "Excel row"
        )

        # Validate employee name
        name = record.get("name")

        if not isinstance(name, str) or len(name.strip()) < 2:
            raise ValueError(
                f"{row_label}: name is required and must be at least 2 characters"
            )

        # Validate email
        email = record.get("email")

        if not isinstance(email, str) or not email.strip():
            raise ValueError(f"{row_label}: email is required")

        if dialect_name != "mssql":
            email = email.strip()

        try:
            validate_email_whitespace(email, dialect_name)
        except ValueError as error:
            raise ValueError(f"{row_label}: {error}") from error

        normalized_email = email.lower()

        if normalized_email in batch_emails:
            raise ValueError(
                f"{row_label}: duplicate email '{email}' in upload"
            )

        batch_emails.add(normalized_email)

        existing_employee = db.scalar(
            select(Employee.employee_id).where(
                Employee.email == email
            )
        )

        if existing_employee is not None:
            raise ValueError(
                f"{row_label}: email '{email}' is already registered"
            )

        # Validate status
        record_status = record.get("status", "active")

        if record_status not in ("active", "inactive"):
            raise ValueError(
                f"{row_label}: invalid employee status '{record_status}'"
            )

        # Parse comma-separated role IDs
        raw_role_ids = str(record.get("role_ids"))

        if not isinstance(raw_role_ids, str) or not raw_role_ids.strip():
            raise ValueError(
                f"{row_label}: role_ids is required. "
                "Example: 1,2,3"
            )

        try:
            role_ids = [
                int(role_id.strip())
                for role_id in raw_role_ids.split(",")
            ]
        except ValueError:
            raise ValueError(
                f"{row_label}: role_ids must contain comma-separated integers"
            ) from None

        if not role_ids:
            raise ValueError(
                f"{row_label}: at least one role ID is required"
            )

        if len(role_ids) != len(set(role_ids)):
            raise ValueError(
                f"{row_label}: duplicate role IDs are not allowed"
            )

        # Validate that all requested roles exist
        existing_role_ids = set(
            db.scalars(
                select(Role.role_id).where(
                    Role.role_id.in_(role_ids)
                )
            ).all()
        )

        missing_role_ids = set(role_ids) - existing_role_ids

        if missing_role_ids:
            raise ValueError(
                f"{row_label}: role IDs do not exist: "
                f"{sorted(missing_role_ids)}"
            )

        # Validate experience
        raw_experience = record.get("experience_years")

        if raw_experience is None or raw_experience == "":
            experience_years = 0
        else:
            try:
                experience_years = float(raw_experience)
            except (TypeError, ValueError):
                raise ValueError(
                    f"{row_label}: experience_years must be numeric"
                ) from None

        if experience_years < 0:
            raise ValueError(
                f"{row_label}: experience_years must be non-negative"
            )

        # Generate employee ID and temporary password
        employee_id = uuid.uuid4()
        temporary_password = secrets.token_urlsafe(16)

        # Prepare employee record
        records.append({
            "employee_id": employee_id,
            "name": name.strip(),
            "email": email,
            "experience_years": experience_years,
            "status": record_status,
        })

        # Prepare employee-role association records
        for role_id in role_ids:
            employee_roles.append({
                "employee_id": employee_id,
                "role_id": role_id,
            })

        # Prepare hashed employee credential
        employee_credentials.append({
            "emp_email": email,
            "password_hash": hashed_password(temporary_password),
            "credential_version": uuid.uuid4(),
        })

        # Keep raw password only for the API response
        generated_credentials.append({
            "email": email,
            "temporary_password": temporary_password,
        })

    # Insert employees, roles, and credentials.
    # The calling route manages the transaction.
    if records:
        db.execute(insert(Employee), records)
        db.execute(insert(EmployeeRole), employee_roles)
        db.execute(insert(EmployeeCredential), employee_credentials)

    return generated_credentials