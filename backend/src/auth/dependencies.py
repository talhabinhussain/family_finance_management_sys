from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlmodel import Session

from src.auth.context import AuthContext
from src.auth.security import decode_access_token
from src.database.db import get_session
from src.models.tables import MemberRole
from src.services import auth as auth_service

bearer_scheme = HTTPBearer(auto_error=False, description="Paste access_token from POST /auth/login")


def _unauthorized() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_auth_context(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    session: Session = Depends(get_session),
) -> AuthContext:
    if credentials is None:
        raise _unauthorized()
    user_id = decode_access_token(credentials.credentials)
    context = auth_service.load_context(session, user_id) if user_id is not None else None
    if context is None:
        raise _unauthorized()
    return context


def require_roles(*allowed: MemberRole):
    allowed_values = {role.value for role in allowed}

    def checker(context: AuthContext = Depends(get_auth_context)) -> AuthContext:
        if context.role not in allowed_values:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action",
            )
        return context

    return checker


ANY_ROLE = require_roles(MemberRole.ADMIN, MemberRole.EARNING_MEMBER, MemberRole.DEPENDENT)
ADMIN_OR_EARNER = require_roles(MemberRole.ADMIN, MemberRole.EARNING_MEMBER)
ADMIN_ONLY = require_roles(MemberRole.ADMIN)
