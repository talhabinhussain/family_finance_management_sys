from fastapi import HTTPException

from src.services.errors import ServiceError


def service_error(exc: ServiceError) -> HTTPException:
    headers = {"WWW-Authenticate": "Bearer"} if exc.status_code == 401 else None
    return HTTPException(status_code=exc.status_code, detail=str(exc), headers=headers)
