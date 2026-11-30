from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.project import Project
from app.schemas.project import ProjectCreate, ProjectUpdate


def create_project(db: Session, project_data: ProjectCreate):
    project = Project(**project_data.model_dump())
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


def get_all_projects(db: Session):
    statement = select(Project).order_by(Project.project_name)
    return db.scalars(statement).all()


def get_project_by_id(db: Session, project_id: UUID):
    return db.get(Project, project_id)

def update_project(
    db: Session,
    project_id: UUID,
    project_data: ProjectUpdate
):
    project = db.get(Project, project_id)

    if project is None:
        return None

    update_data = project_data.model_dump(exclude_unset=True)

    # Validate the final date range after applying the requested changes
    new_start_date = update_data.get("start_date", project.start_date)
    new_end_date = update_data.get("end_date", project.end_date)

    if (
        new_start_date is not None
        and new_end_date is not None
        and new_end_date < new_start_date
    ):
        raise ValueError("end_date must be on or after start_date")

    for field, value in update_data.items():
        setattr(project, field, value)

    db.commit()
    db.refresh(project)
    return project

def delete_project(db: Session, project_id: UUID):
    project = db.get(Project, project_id)

    if project is None:
        return False

    try:
        db.delete(project)
        db.commit()
        return True

    except IntegrityError as error:
        db.rollback()
        raise RuntimeError(
            "Cannot delete project because employee allocations exist"
        ) from error
