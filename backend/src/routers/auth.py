from fastapi import APIRouter, Depends, status
from sqlmodel import Session

from src.auth.dependencies import get_auth_context
from src.database.db import get_session
from src.models.schemas import AuthUser, LoginRequest, SignupRequest, TokenResponse
from src.routers.common import service_error
from src.services import auth
from src.services.errors import ServiceError
from src.services.unit_of_work import execute

router = APIRouter(prefix="/auth", tags=["auth"])


def _write(session: Session, operation):
    try:
        return execute(session, operation)
    except ServiceError as exc:
        session.rollback()
        raise service_error(exc) from exc


@router.post("/signup", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def signup(data: SignupRequest, session: Session = Depends(get_session)):
    context = _write(session, lambda: auth.signup(session, data))
    return auth.token_response(context)


@router.post("/login", response_model=TokenResponse)
def login(data: LoginRequest, session: Session = Depends(get_session)):
    try:
        context = auth.login(session, data.email, data.password.get_secret_value())
        return auth.token_response(context)
    except ServiceError as exc:
        raise service_error(exc) from exc


@router.get("/me", response_model=AuthUser)
def me(context=Depends(get_auth_context)):
    return context
