# Spec: Auth & Multi-Tenancy (Household Isolation)

> Phases 1-3 and 5 are superseded by `03_auth_db.md`, `04a_auth_core.md`, and `04b_household_isolation.md`. Phase 4 moves to spec 05.

**Goal**: Add user authentication and strict data isolation so each signup creates a new, independent household.
**Rule**: Never break existing passing tests. Update schemas and queries incrementally.

## Phase 1: Database Migration (008_households.sql)

**Objective**: Introduce the `household` entity and enforce isolation at the database level.

1. Create `household` table: `household_id` (PK), `name` (VARCHAR), `created_at` (TIMESTAMP).
2. Add `household_id` (INT, FK to household) to: `member`, `account`, `category`, `income_source`, `bill`, `savings_goal`, `budget`.
   - _Note_: Do NOT add to `expense`, `bill_payment`, or `savings_contribution`. They inherit `household_id` via their parent tables (preserving 3NF).
3. Update UNIQUE constraints to be composite: e.g., `UNIQUE (household_id, category_name)`. This allows two different households to have a "Groceries" category.
4. Backfill existing seed data: Assign all current rows to `household_id = 1`.
5. Update Views (`v_monthly_summary`, `v_category_spending`, etc.): Add `household_id` to the `GROUP BY` and `WHERE` clauses so reports are isolated.
6. **Viva Ready**: Add a comment in the SQL explaining that composite FKs/Uniques prevent cross-household data leakage at the DB level.

## Phase 2: Auth Core & Security

**Objective**: Implement secure signup, login, and token validation.

1. Install `pyjwt` (or `python-jose`) and ensure `argon2-cffi` is in `requirements.txt`.
2. Add `JWT_SECRET` and `JWT_ALGORITHM="HS256"` to `.env.example`.
3. Create `backend/app/core/security.py`:
   - `verify_password(plain, hashed)` using argon2.
   - `create_access_token(data: dict)` returning a JWT string.
   - `decode_token(token)` returning the payload.
4. Create `backend/app/routers/auth.py`:
   - `POST /auth/signup`:
     - **Transaction**: Create `household` -> Create `member` (role='Admin', is_active=true) -> Seed default `category` and `income_source` rows for this `household_id`.
     - Return JWT token.
   - `POST /auth/login`: Verify email/password. Return generic "Invalid email or password" on failure. Return JWT on success.
   - `GET /auth/me`: Return current member details based on the JWT.
5. Create `backend/app/core/deps.py`:
   - `get_current_member`: Extracts JWT from `Authorization: Bearer <token>`, decodes it, fetches the member from DB, and raises 401 if inactive or invalid.
   - `require_roles(*roles)`: Dependency that checks if `current_member.role` is in the allowed list.

## Phase 3: Router Protection & Isolation (Prevent IDOR)

**Objective**: Ensure no user can read or modify another household's data.

1. Update `backend/app/routers/accounts.py` (as the pilot):
   - Inject `current_member: Member = Depends(get_current_member)`.
   - `GET /accounts`: Query `WHERE household_id = current_member.household_id`.
   - `GET /accounts/{id}`: Query `WHERE account_id = {id} AND household_id = current_member.household_id`. Return 404 if not found (do not reveal existence).
   - `POST /expenses`: Remove `member_id` from the Pydantic request body. Derive it from `current_member.member_id`.
   - **Crucial**: When an expense references an `account_id` or `category_id`, verify that the referenced ID belongs to `current_member.household_id` before processing.
2. Roll this pattern out to: `members`, `categories`, `income`, `expenses`, `budgets`, `bills`, `savings`.
3. Lock `POST /members` and `PUT /members/{id}` with `Depends(require_roles("Admin"))`.

## Phase 4: Frontend Integration

**Objective**: Provide a seamless login/signup experience and attach tokens to requests.

1. Cleanup: Delete dead SVGs, stray `cn` package, and root package files.
2. Create `frontend/app/login/page.tsx` and `frontend/app/signup/page.tsx` (outside the `(dashboard)` layout group).
3. Update `frontend/lib/api.ts`:
   - On login/signup, save the JWT to `localStorage` (or a secure cookie).
   - Intercept all outgoing requests to append `Authorization: Bearer <token>`.
   - If a response is `401 Unauthorized`, clear storage and redirect to `/login`.
4. Update `frontend/components/Header.tsx`: Replace static text with a User Menu showing the member's name/role and a "Logout" button (which clears storage and redirects).
5. Update Navigation: Hide "Members" and "Budgets" management links if `current_member.role !== 'Admin'`.

## Phase 5: Testing & Demo Prep

**Objective**: Prove isolation and prepare for deployment.

1. Write `backend/tests/test_isolation.py`:
   - Create User A (Household A) and User B (Household B).
   - Assert User A gets `404` when trying to `GET` User B's account.
   - Assert User A gets `403` or `400` when trying to `POST` an expense using User B's `account_id`.
2. Add a visible disclaimer to the Signup page: _"⚠️ Demo Environment: Do not enter real financial data. All data is fabricated for demonstration."_
3. Fix `db.py` and `migrate.py` to strictly read `DATABASE_URL` (remove ambiguous `TEST_DB` fallbacks).
