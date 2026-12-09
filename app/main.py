from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.Exceptions.app_exception import BaseAppException
from fastapi.responses import JSONResponse

app = FastAPI()

@app.exception_handler(BaseAppException)
async def my_exception_handler(request,exc):
    return JSONResponse(
        status_code= exc.http_code,
        content=create_error_response(
            message=exc.message
            )
    )



app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


from app.routes.auth import router as auth_router
app.include_router(auth_router)

from app.routes.role import router as role_router
app.include_router(role_router)

from app.routes.employee import router as employee_router  
app.include_router(employee_router)

from app.routes.skill import router as skill_router
app.include_router(skill_router)

from app.routes.employee_skill import router as employee_skill_router
app.include_router(employee_skill_router)

from app.routes.project import router as project_router
app.include_router(project_router)

from app.routes.project_required_skill import router as project_required_skill_router
app.include_router(project_required_skill_router)

from app.routes.employee_project_allocation import (
    router as employee_project_allocation_router
)
app.include_router(employee_project_allocation_router)

from app.routes.module import router as module_router
app.include_router(module_router)

from app.routes.assignment import router as assignment_router
app.include_router(assignment_router)

def create_error_response(
        message:str,
)->dict :
    return{
        "error":{
            "message":message
        }
    }
    
