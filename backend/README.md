# Family Finance Backend

FastAPI backend for the Family Finance Management System. Commands run from `backend/`.

## Setup

Create `backend/.env` with the Neon connection string:

```env
DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST/DB?sslmode=require
TEST_DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST/test_db?sslmode=require
ALLOW_DB_RESET=false
JWT_SECRET=change-me-to-a-random-secret-at-least-32-characters
ACCESS_TOKEN_EXPIRE_MINUTES=60
FRONTEND_ORIGIN=http://localhost:3000
```

```bash
uv sync
uv run python -m src.database.migrate
```

For a development-only destructive rebuild:

```bash
ALLOW_DB_RESET=true uv run python -m src.database.migrate --reset --seed
```

The runner applies `backend/sql/schema/*.sql` in filename order and records applied files in `schema_migrations`. The schema is FROZEN: never edit an applied schema file; add a new numbered file for future changes.

## Structure and database

```text
backend/
  main.py
  src/database/       connection and migration runner
  src/models/          SQLModel tables and API schemas
  src/repositories/    database access, no commits
  src/services/        business rules and transaction boundaries
  src/routers/         thin HTTP endpoints
  backend/sql/schema/  authoritative PostgreSQL DDL
  backend/sql/reports/ named-parameter report SQL
  backend/sql/seed/    fabricated demo data
  tests/               PostgreSQL-backed tests
```

This is a multi-household-ready design with 13 tables: `household`, `member`, `user_account`, `account`, `category`, `income_source`, `bill`, `savings_goal`, `budget`, `income`, `expense`, `bill_payment`, and `savings_contribution`.

- `member` is a household family profile (`full_name`, `role`, `date_of_birth`, `is_active`). Family profiles do not require login credentials.
- `user_account` stores optional login credentials (`member_id`, globally unique lowercase `email`, `password_hash`) with a zero-or-one relationship to `member`.
- Migration `008_households.sql` introduces `household` and `user_account`, scopes the seven parent tables (`member`, `account`, `category`, `income_source`, `bill`, `savings_goal`, `budget`) to `household_id`, migrates legacy `member` credentials into `user_account` with validation, adds composite ownership foreign keys, and exposes `household_id` on the three reporting views.

All money is `NUMERIC(12,2)`/`Decimal`. Accounts have an `opening_balance`; financial writes update balances and insert related rows in one transaction. Password hashes are stored only in `user_account`, never plaintext. Authentication and tenant isolation are enforced by the backend; household and role come only from the authenticated context, cross-household records return 404, and role violations return 403.

The database includes the `v_monthly_income_vs_expense`, `v_bill_schedule`, and `v_account_reconciliation` views, plus category-type and transaction-integrity triggers.

## Run

```bash
uv run fastapi dev main.py
uv run pytest
```

API documentation is available at `/docs`. Setup resources provide CRUD and partial update endpoints (`GET /{id}`, `PATCH /{id}`, and conditional `DELETE /{id}`), transaction endpoints provide creation and filtered history under `/transactions`, and reports are under `/reports`:

- `budget-vs-actual`
- `member-spending`
- `overdue-bills`
- `savings-progress`
- `monthly-income-vs-expense`
- `category-spending`
- `upcoming-bills`
- `account-balances`

Authentication

- `POST /auth/signup` creates a household, its Admin member, a login account, default categories and income sources, then returns a bearer access token.
- `POST /auth/login` returns a bearer access token for an active user.
- `GET /auth/me` returns the identity represented by the bearer token.

Demo credentials (fabricated data only): `ayesha@example.com`, `bilal@example.com`, `sara@example.com`, and `hamza@example.com` all use `Demo@12345`.

Known limitations: there is no rate limiting, refresh token, logout endpoint, password reset or password change flow. HTTPS is required in deployment.

Database tests require `TEST_DATABASE_URL` and exit immediately if it is unset or matches `DATABASE_URL` (fail-fast safety; never falls back to `DATABASE_URL`, `TEST_DB`, or `TEST_DB_URL`).

```bash
uv run python -m src.database.migrate
ALLOW_DB_RESET=true uv run python -m src.database.migrate --reset --seed
uv run pytest
```
