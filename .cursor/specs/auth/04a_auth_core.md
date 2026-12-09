# Auth Spec 04a: Backend Auth Core (Signup, Login, JWT, Current User)

**Prerequisites**: migration 008 applied, DB spec `03_auth_db.md` done, `uv run pytest` green.
**Next**: `04b_household_isolation.md`. Do not start it in this task.
**Supersedes**: Phase 2 of `auth/auth_and_multitenancy.md`. Its paths (`backend/app/...`, `requirements.txt`) do not exist here; this repo uses `backend/src/...` and uv.
**Rules**: no schema change. Existing routers keep behaving exactly as before; the only edits to existing tests are the `conftest.py` env line (Step 0) and the router list in the architecture test (Step 7). Plan briefly, implement step by step, run `uv run pytest` after each step. When done, report changed files, tests run, unresolved failures.

## 1. Scope

In: `POST /auth/signup`, `POST /auth/login`, `GET /auth/me`, password hashing, JWT create/verify, `get_auth_context` and `require_roles` dependencies, real demo password hashes in the seed, tests, docs.

Out (do not build): refresh tokens, logout endpoint, password reset or change, email verification, invitations, rate limiting, cookies, Row-Level Security, protecting existing routers or household filtering (04b), any frontend work.

## 2. Decisions (explain these in the viva)

| Decision                                                                                                | Reason                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Stateless access JWT, HS256, 60 min, no refresh token                                                   | Simplest correct design for the course scope; logout = client discards token                                                                                       |
| Token holds only `sub` (user_id as **string**), `iat`, `exp`                                            | Role and household are loaded from the DB on every request, so deactivation and role changes apply immediately and a token cannot be edited into another household |
| `Authorization: Bearer` via `HTTPBearer(auto_error=False)`                                              | Swagger `/docs` gets an Authorize button; we control the 401                                                                                                       |
| argon2id (argon2-cffi defaults), `SecretStr` for passwords                                              | Slow salted hash; secrets never appear in repr or logs                                                                                                             |
| One generic 401 "Invalid email or password" for unknown email, wrong password, inactive member          | No user enumeration; a dummy verify keeps timing similar                                                                                                           |
| Signup is ONE transaction: household, Admin member, user_account, default categories and income sources | Atomicity (ACID demo); the client cannot choose role or household                                                                                                  |
| `src/auth/` holds crypto and FastAPI dependencies only; logic stays in services and repositories        | Keeps routers -> services -> repositories                                                                                                                          |

## 3. Files

```
src/auth/__init__.py        empty
src/auth/security.py        hashing + JWT (no FastAPI, no DB)
src/auth/context.py         AuthContext dataclass
src/auth/dependencies.py    get_auth_context, require_roles
src/repositories/auth.py    login and context queries
src/services/auth.py        signup, login, load_context, token_response
src/routers/auth.py         /auth endpoints
src/models/schemas.py       + auth request/response models
src/services/errors.py      + UnauthorizedError, ForbiddenError
tests/test_auth.py, tests/auth_helpers.py
backend/.env.example
```

## 4. Steps

### Step 0: Dependencies and config

- `uv add pyjwt` (argon2-cffi and email-validator are already installed).
- New env vars: `JWT_SECRET` (required, at least 32 chars) and `ACCESS_TOKEN_EXPIRE_MINUTES` (optional, default 60).
- Create `backend/.env.example` with placeholders only (never real secrets): `DATABASE_URL`, `TEST_DATABASE_URL`, `ALLOW_DB_RESET=false`, `JWT_SECRET=change-me`, `ACCESS_TOKEN_EXPIRE_MINUTES=60`, `FRONTEND_ORIGIN=http://localhost:3000`.
- Generate a secret: `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
- `tests/conftest.py`: before app imports add `os.environ.setdefault("JWT_SECRET", "test-only-secret-key-at-least-32-characters")`.

### Step 1: `src/auth/security.py`

```python
import os
from datetime import UTC, datetime, timedelta

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from dotenv import load_dotenv

load_dotenv()
JWT_ALGORITHM = "HS256"  # fixed in code, never read from the token
JWT_SECRET = os.getenv("JWT_SECRET") or ""
if len(JWT_SECRET) < 32:
    raise RuntimeError("JWT_SECRET must be set to at least 32 characters")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))

_hasher = PasswordHasher()
_DUMMY_HASH = _hasher.hash("timing-equalizer")


def hash_password(plain: str) -> str:
    return _hasher.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return _hasher.verify(hashed, plain)
    except (VerificationError, InvalidHashError):  # mismatch or malformed hash
        return False


def verify_dummy() -> None:
    verify_password("timing-equalizer-x", _DUMMY_HASH)


def create_access_token(user_id: int) -> tuple[str, int]:
    now = datetime.now(UTC)
    exp = now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    token = jwt.encode({"sub": str(user_id), "iat": now, "exp": exp}, JWT_SECRET, algorithm=JWT_ALGORITHM)
    return token, ACCESS_TOKEN_EXPIRE_MINUTES * 60


def decode_access_token(token: str) -> int | None:
    try:
        payload = jwt.decode(
            token, JWT_SECRET, algorithms=[JWT_ALGORITHM],
            options={"require": ["exp", "iat", "sub"]},
        )
        return int(payload["sub"])
    except (jwt.PyJWTError, ValueError, KeyError):
        return None
```

PyJWT 2.10+ rejects a non-string `sub`; keep `str(user_id)`.

### Step 2: `src/auth/context.py`

```python
@dataclass(frozen=True)
class AuthContext:
    user_id: int
    member_id: int
    household_id: int
    household_name: str
    full_name: str
    email: str
    role: str  # "Admin" | "Earning Member" | "Dependent"
```

This is the only source of household and role for the rest of the app.

### Step 3: Schemas (`src/models/schemas.py`)

```python
NormalizedEmail = Annotated[
    EmailStr,
    BeforeValidator(lambda v: v.strip() if isinstance(v, str) else v),
    AfterValidator(lambda v: v.lower()),
]  # must satisfy the user_account CHECK (lowercase)

class SignupRequest(SQLModel):
    model_config = ConfigDict(extra="forbid")  # role / household_id in body -> 422
    full_name: Name100
    email: NormalizedEmail
    password: SecretStr = PydanticField(min_length=8, max_length=128)
    household_name: Name100 | None = None

class LoginRequest(SQLModel):
    model_config = ConfigDict(extra="forbid")
    email: Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, min_length=3, max_length=254)]
    password: SecretStr = PydanticField(min_length=1, max_length=128)

class AuthUser(SQLModel):
    user_id: int; member_id: int; household_id: int; household_name: str
    full_name: str; email: str; role: str

class TokenResponse(SQLModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int  # seconds
    user: AuthUser
```

Never return `password_hash` anywhere.

### Step 4: Repository `src/repositories/auth.py` (no commits)

- `get_login_row(session, email) -> tuple[UserAccount, Member] | None`: `select(UserAccount, Member).join(Member, Member.member_id == UserAccount.member_id).where(UserAccount.email == email)`.
- `get_auth_row(session, user_id) -> tuple[UserAccount, Member, Household] | None`: same join plus `Household`, filtered by `UserAccount.user_id`.
- Inserts reuse `crud.create`.

### Step 5: Service `src/services/auth.py`

```python
DEFAULT_EXPENSE_CATEGORIES = ("Food", "Utilities", "Rent", "Transport", "Education", "Medical", "Entertainment")
DEFAULT_INCOME_CATEGORIES = ("Salary", "Freelancing", "Business")
DEFAULT_INCOME_SOURCES = ("Employer", "Client", "Family Business")

def signup(session, data: SignupRequest) -> AuthContext:
    password_hash = hash_password(data.password.get_secret_value())  # CPU heavy: before any SQL
    household = create(session, Household(name=(data.household_name or f"{data.full_name} Household")[:100]))
    member = create(session, Member(household_id=household.household_id,
                    full_name=data.full_name, role=MemberRole.ADMIN.value))
    try:
        user = create(session, UserAccount(member_id=member.member_id, email=data.email, password_hash=password_hash))
    except IntegrityError as exc:
        raise ConflictError("An account with this email already exists") from exc
    # then create the Category rows (Expense / Income) and IncomeSource rows with household_id=household.household_id
    return AuthContext(...)  # built from the objects just created
```

- `login(session, email, password) -> AuthContext`: row = `get_login_row`. If None: `verify_dummy()` then raise `UnauthorizedError("Invalid email or password")`. Else verify the password first, then check `member.is_active`; any failure raises the same error. Return `AuthContext` (needs the household name, so use `get_auth_row(session, user.user_id)` or join Household in the login query).
- `load_context(session, user_id) -> AuthContext | None`: `get_auth_row`; return None if the row is missing or the member is inactive.
- `token_response(ctx) -> TokenResponse`: calls `create_access_token(ctx.user_id)`.
- `errors.py`: add `UnauthorizedError` (401) and `ForbiddenError` (403, used in 04b).
- `routers/common.py::service_error`: for status 401 add header `{"WWW-Authenticate": "Bearer"}`.

### Step 6: `src/auth/dependencies.py`

```python
bearer_scheme = HTTPBearer(auto_error=False, description="Paste access_token from POST /auth/login")

def _unauthorized() -> HTTPException:
    return HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated", headers={"WWW-Authenticate": "Bearer"})

def get_auth_context(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    session: Session = Depends(get_session),
) -> AuthContext:
    if credentials is None:
        raise _unauthorized()
    user_id = decode_access_token(credentials.credentials)
    ctx = auth_service.load_context(session, user_id) if user_id is not None else None
    if ctx is None:
        raise _unauthorized()
    return ctx

def require_roles(*allowed: MemberRole):
    allowed_values = {role.value for role in allowed}
    def checker(ctx: AuthContext = Depends(get_auth_context)) -> AuthContext:
        if ctx.role not in allowed_values:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "You do not have permission to perform this action")
        return ctx
    return checker
```

FastAPI caches `get_auth_context` per request, so the DB is hit once.

### Step 7: Router `src/routers/auth.py` and `main.py`

| Endpoint            | Auth                        | Success             | Errors                |
| ------------------- | --------------------------- | ------------------- | --------------------- |
| `POST /auth/signup` | public                      | 201 `TokenResponse` | 409 email exists, 422 |
| `POST /auth/login`  | public                      | 200 `TokenResponse` | 401 generic, 422      |
| `GET /auth/me`      | `Depends(get_auth_context)` | 200 `AuthUser`      | 401                   |

- Signup: `ctx = _write(session, lambda: auth.signup(session, data))` (same `_write` pattern as other routers, one commit), then `return auth.token_response(ctx)`.
- Login: call the service, map `ServiceError` with `service_error`.
- `main.py`: import and `app.include_router(auth.router)`. Do not add auth to the other routers yet.
- Add `auth` to the module list in `test_architecture_routers_do_not_import_repositories`.

### Step 8: Seed demo login

The seed hashes (`...$seed$seed`) are invalid. In `sql/seed/seed.sql` replace all four with this real argon2id hash of the fabricated demo password `Demo@12345`:

```
$argon2id$v=19$m=65536,t=3,p=4$U8WXXv/3ctqPSi1PCx54FQ$ctpffjx70U9aZH8VxZmkibkNIU/wKurCUX0AVJCOsqo
```

Verify first (single quotes outside so the shell does not expand `$`): `uv run python -c 'from argon2 import PasswordHasher as P; print(P().verify("<hash>", "Demo@12345"))'`. Demo users: `ayesha@` (Admin), `bilal@`, `sara@` (Earning Member), `hamza@` (Dependent), all `@example.com`. Do not change the seeded row counts (tests rely on them).

### Step 9: Tests (`tests/test_auth.py`, `tests/auth_helpers.py`)

`auth_helpers.py`: `signup(client, email, password, full_name)`, `auth_headers(token)`, `make_login(session, *, household_id=1, role="Admin", email, password)` (inserts member and a user_account with a real `hash_password`). Use the existing `client` fixture; auth routes are public.

- AU1 signup creates household, Admin member, user_account (hash starts `$argon2id$`, never the plaintext), 7 expense and 3 income categories, 3 income sources; response has token and user, no hash.
- AU2 `role` or `household_id` in the signup body -> 422.
- AU3 duplicate email, including `"  A@X.COM "` vs `a@x.com` -> 409 and no extra household row (rollback).
- AU4 validation: password under 8 or over 128, bad email, blank name -> 422.
- AU5 login succeeds, email case and whitespace insensitive; token works on `/auth/me`.
- AU6 wrong password, unknown email and inactive member all return an identical 401 body with `WWW-Authenticate: Bearer`.
- AU7 `/auth/me` returns 401 for: no header, garbage token, expired token, wrong signature, `alg=none` token, token missing `exp`.
- AU8 a token for a member made inactive afterwards, or a deleted user_account, -> 401.
- AU9 role changed in the DB shows in `/auth/me` without a new token.
- AU10 after loading `seed.sql`, `ayesha@example.com` / `Demo@12345` logs in as Admin of household 1.
- AU11 missing or short `JWT_SECRET` raises `RuntimeError` (reload `src.auth.security` with `monkeypatch`; restore the env and reload again).
- AU12 no response, and no `repr(SignupRequest(...))`, contains the plaintext password.

### Step 10: Docs

- `backend/README.md`: env vars, the three auth endpoints, demo credentials (fabricated, demo only), and a "Known limitations" list: no rate limiting, no refresh or logout, no password reset or change, HTTPS required in deployment.
- Root `AGENTS.md` (Backend rules): add "Auth lives in `src/auth/`; household and role come only from `AuthContext`; never accept `household_id` from a client; never log tokens or passwords." Leave the frontend rule about fake login unchanged until spec 05.
- Prepend to `.cursor/specs/auth/auth_and_multitenancy.md`: "Phases 1-3 and 5 superseded by 03_auth_db.md, 04a and 04b. Phase 4 moves to spec 05."

## 5. Acceptance

- `uv run pytest` fully green, including all AU tests and every pre-existing test.
- `uv run fastapi dev main.py`, then in `/docs`: signup, copy `access_token`, click Authorize, call `GET /auth/me` -> 200 with your identity.
- Wrong password and unknown email return the same message. `GET /auth/me` without a token returns 401.
- `rg "password_hash" src/routers src/models/schemas.py` shows no response model exposing it.
- No migration file added or edited. `.env` not committed; `.env.example` is.
- Not safe to expose until 04b is done: existing endpoints are still unauthenticated and not household-scoped.
