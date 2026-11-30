from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.auth import AccessTokenResponse, LoginRequest
from app.services.auth_service import authenticate_employee
from app.utils.security import JWTConfigurationError, create_access_token
from app.schemas.auth import ResetPasswordRequest
from app.services.auth_service import rotate_employee_credential
from app.dependencies.auth import get_current_employee
from app.models.employee import Employee

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


@router.post(
    "/login",
    response_model=AccessTokenResponse,
)
def login(
    login_data: LoginRequest,
    db: Session = Depends(get_db),
) -> AccessTokenResponse:
    authenticated_employee = authenticate_employee(
        db,
        login_data.email,
        login_data.password.get_secret_value(),
    )
    if authenticated_employee is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    print("everything good")

    employee, credential_version = authenticated_employee
    print(authenticated_employee)
    try:
        access_token = create_access_token(
            employee.employee_id,
            credential_version,
        )
    except JWTConfigurationError as error:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Authentication is not configured",
        ) from error

    return AccessTokenResponse(access_token=access_token)

@router.post("/reset-password")
def reset_password(
    password_data: ResetPasswordRequest,
    current_employee: Employee = Depends(get_current_employee),
    db: Session = Depends(get_db),
):
    try:
        rotate_employee_credential(
            db=db,
            employee_email=current_employee.email,
            current_password=password_data.current_password.get_secret_value(),
            new_password=password_data.new_password.get_secret_value(),
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from None
    except LookupError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Employee credentials not found",
        ) from None

    return {
        "message": "Password updated successfully. Please log in again."
    }