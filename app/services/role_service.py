from sqlalchemy import select
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.db_compat import exact_string_equal
from app.models.role import Role
from app.schemas.role import RoleCreate, RoleUpdate
from app.models.employee_role import EmployeeRole


# CREATE
def create_role(db: Session, role_data: RoleCreate):
    existing_role = db.scalar(
        select(Role).where(
            exact_string_equal(Role.role_name, role_data.role_name)
        )
    )

    if existing_role:
        raise ValueError("Role already exists")

    new_role = Role(role_name=role_data.role_name)

    try:
        db.add(new_role)
        db.commit()
        db.refresh(new_role)
        return new_role

    except IntegrityError:
        db.rollback()
        raise ValueError("Role already exists")


# GET ALL
def get_all_roles(db: Session):
    statement = select(Role).order_by(Role.role_id)
    return db.scalars(statement).all()


# GET BY ID
def get_role_by_id(db: Session, role_id: int):
    return db.get(Role, role_id)


# UPDATE
def update_role(
    db: Session,
    role_id: int,
    role_data: RoleUpdate
):
    role = db.get(Role, role_id)

    if role is None:
        return None

    existing_role = db.scalar(
        select(Role).where(
            exact_string_equal(Role.role_name, role_data.role_name),
            Role.role_id != role_id
        )
    )

    if existing_role:
        raise ValueError("Role name already exists")

    role.role_name = role_data.role_name

    try:
        db.commit()
        db.refresh(role)
        return role

    except IntegrityError:
        db.rollback()
        raise ValueError("Role name already exists")


# DELETE
def delete_role(db: Session, role_id: int):
    role = db.get(Role, role_id)

    if role is None:
        return False

    try:
        # Find employees assigned to this role
        employee_ids = db.scalars(
            select(EmployeeRole.employee_id).where(
                EmployeeRole.role_id == role_id
            )
        ).all()

        if employee_ids:
            # Check whether any affected employee has only one role
            role_counts = db.execute(
                select(
                    EmployeeRole.employee_id,
                    func.count(EmployeeRole.role_id)
                )
                .where(EmployeeRole.employee_id.in_(employee_ids))
                .group_by(EmployeeRole.employee_id)
            ).all()

            if any(count <= 1 for _, count in role_counts):
                raise ValueError(
                    "Cannot delete this role because it is the "
                    "only assigned role for one or more employees"
                )

        db.delete(role)
        db.commit()

        return True

    except Exception:
        db.rollback()
        raise