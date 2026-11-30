
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from uuid import UUID
from typing import Literal

from app.db_compat import (
    is_mssql_database_configured,
    validate_email_whitespace,
)


EmployeeStatus = Literal["active", "inactive"]


class EmployeeCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    role_ids: list[int] = Field(min_length=1)
    experience_years: float = Field(default=0, ge=0)
    status: EmployeeStatus = "active"

    @field_validator("role_ids")
    @classmethod
    def validate_unique_role_ids(cls, value: list[int]) -> list[int]:
        if len(value) != len(set(value)):
            raise ValueError("Duplicate role IDs are not allowed")
        return value

    @field_validator("email", mode="before")
    @classmethod
    def reject_mssql_email_whitespace(cls, value: object) -> object:
        if is_mssql_database_configured():
            validate_email_whitespace(value, "mssql")
        return value


class EmployeeUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    email: EmailStr | None = None
    role_ids: list[int] | None = Field(default=None, min_length=1)
    experience_years: float | None = Field(default=None, ge=0)
    status: EmployeeStatus | None = None

    @field_validator("role_ids")
    @classmethod
    def validate_unique_role_ids(cls, value: list[int] | None) -> list[int] | None:
        if value is not None and len(value) != len(set(value)):
            raise ValueError("Duplicate role IDs are not allowed")
        return value

    @field_validator("email", mode="before")
    @classmethod
    def reject_mssql_email_whitespace(cls, value: object) -> object:
        if is_mssql_database_configured():
            validate_email_whitespace(value, "mssql")
        return value

class EmployeeResponse(BaseModel):
    employee_id: UUID
    name: str
    email: str
    role_ids: list[int]
    experience_years: float
    status: EmployeeStatus

    model_config = ConfigDict(from_attributes=True)

    @field_validator("role_ids", mode="before")
    @classmethod
    def extract_role_ids(cls, value):
        if not value:
            return []

        return [
            assignment.role_id
            if hasattr(assignment, "role_id")
            else assignment
            for assignment in value
        ]

class EmployeeCreateResponse(EmployeeResponse):
    temporary_password: str

class EmployeeTemporaryCredential(BaseModel):
    email: EmailStr
    temporary_password: str


class EmployeeBulkCreateResponse(BaseModel):
    message: str
    total_inserted: int
    credentials: list[EmployeeTemporaryCredential]