# Auth Spec 04b: Role Authorization and Household Isolation

**Prerequisites**: `04a_auth_core.md` done and `uv run pytest` green.
**Next**: spec 05 (frontend login, signup, token handling). Do not start it here.
**Supersedes**: Phases 3 and 5 of `auth/auth_and_multitenancy.md`.
**Rules**: no schema change (migrations 001-008 frozen). Keep every business rule and every existing test's intent. Plan briefly, work step by step, run `uv run pytest` after each step. Report changed files, tests run, unresolved failures.

## 1. Goal and isolation contract

After this spec: every route except `/health`, `/auth/signup`, `/auth/login` and the docs routes requires a valid token; every query is scoped to the caller's household; roles are enforced; the temporary `default=1` is gone.

- R1 Household and role come only from `AuthContext`. No request body, query or path field named `household_id`.
- R2 Every repository function touching `member, account, category, income_source, bill, savings_goal, budget` takes `household_id` and filters in SQL. No bare `session.get(Model, id)` for these tables.
- R3 Transaction tables (no `household_id` column) are reached by joins: `income` and `expense` via `account`; `bill_payment` via `bill`; `savings_contribution` via `savings_goal`.
- R4 Every id the client sends (member, account, category, income source, bill, goal) is checked to belong to the household before use. Otherwise **404 "<Thing> not found"** (never reveal that it exists elsewhere).
- R5 Status codes: 401 not authenticated; 403 role or own-record rule; 404 not found or other household; 409 conflict; 422 validation.
- R6 Balance updates include the household: `UPDATE account SET balance = balance - :amount WHERE account_id = :account_id AND household_id = :household_id AND balance >= :amount`.
- R7 Every report SQL file filters by `:household_id`.
- R8 Services take `(session, ctx: AuthContext, ...)` and use `ctx.household_id`. Coarse role checks live in the router dependency; row-level rules (own records, last Admin) live in the service.

## 2. Permission matrix (single source of truth)

Role sets in `src/auth/dependencies.py`: `ANY_ROLE`, `ADMIN_OR_EARNER`, `ADMIN_ONLY` = `require_roles(...)` instances.

| Area                                                                                    | Admin       | Earning Member | Dependent                   |
| --------------------------------------------------------------------------------------- | ----------- | -------------- | --------------------------- |
| `GET /members`, `/members/{id}`                                                         | all         | all            | all (read only)             |
| `POST/PATCH /members`, `POST /members/{id}/account`                                     | yes         | no             | no                          |
| `GET /accounts`                                                                         | all         | all            | only accounts they own      |
| `POST/PATCH/DELETE /accounts`                                                           | yes         | no             | no                          |
| `GET /categories`                                                                       | yes         | yes            | yes                         |
| `POST/PATCH/DELETE /categories`, income-source writes, budget writes, bill `POST/PATCH` | yes         | no             | no                          |
| `GET /income-sources`, `/budgets`, `/bills`                                             | yes         | yes            | no                          |
| `GET /savings-goals`                                                                    | yes         | yes            | yes                         |
| `POST/PATCH /savings-goals`                                                             | yes         | yes            | no                          |
| Income `POST`, `GET`                                                                    | all members | own            | no                          |
| Expense `POST`, `GET`                                                                   | all members | own            | own, from own accounts only |
| Bill payment `POST`, `GET`                                                              | all members | own            | no                          |
| Savings contribution `POST`                                                             | all members | own            | no                          |
| Savings contribution `GET`                                                              | all         | own            | own                         |
| `GET /reports/*`                                                                        | yes         | yes            | only `savings-progress`     |

"own" means `member_id == ctx.member_id`. Non-Admins never see other members' transactions in lists; a get-by-id of someone else's record returns 404. If a non-Admin passes a different `member_id` query filter -> 403.

On create, `member_id` (or `created_by_member_id`) becomes **optional** and defaults to `ctx.member_id`. A different member is allowed only for Admin (that member must be active and in the household, else 404). Non-Admin sending another member -> 403. Admin needs this to record for family members without a login.

## 3. Steps

### Step 1: Repositories (`repositories/crud.py`, `setup.py`, `transactions.py`)

Add to `crud.py` (replaces `list_all` and `get_by_id` for the seven parent tables):

```python
def get_owned(session, model, pk_name: str, item_id: int, household_id: int):
    stmt = select(model).where(getattr(model, pk_name) == item_id, model.household_id == household_id)
    return session.exec(stmt).first()

def list_owned(session, model, household_id: int):
    return list(session.exec(select(model).where(model.household_id == household_id)).all())
```

- Every getter gains `household_id` (second parameter): `get_member(session, household_id, member_id)` etc. `list_categories` and `has_active_bill_for_category` too.
- Add `count_active_admins(session, household_id) -> int`.
- Transaction getters and lists join for ownership, for example:

```python
def get_expense(session, household_id, expense_id, owner_member_id=None):
    stmt = (select(Expense).join(Account, Account.account_id == Expense.account_id)
            .where(Expense.expense_id == expense_id, Account.household_id == household_id))
    if owner_member_id is not None:
        stmt = stmt.where(Expense.member_id == owner_member_id)
    return session.exec(stmt).first()
```

Same join pattern (and `owner_member_id`) for income, lists, bill payments (join `Bill`, plus `Expense` for member scope) and savings contributions (join `SavingsGoal`). Lists take `member_id` and apply it.

- `update_balance`, `budget_limit`, `is_bill_period_scheduled` (raw SQL) gain `household_id` in the WHERE clause. `monthly_expense_total` stays by category (the category was already verified in the household).
- Delete `setup.list_model` and any remaining unscoped `list_all` use.

### Step 2: Services `services/setup.py`

All functions become `(session, ctx, ...)`.

- Create functions set `household_id=ctx.household_id` explicitly. Replace `Model.model_validate(data)` with explicit construction (`IncomeSource(household_id=..., source_name=...)`, `Budget(household_id=..., **data.model_dump())`, `SavingsGoal(...)`).
- Every referenced id is checked with the scoped getter -> `NotFoundError` (owner member, category, created-by member).
- `list_accounts` / `get_account`: if `ctx.role == "Dependent"`, only `owner_member_id == ctx.member_id`; others 404.
- `update_member`: after `_update` (flush), if `count_active_admins(...) == 0` raise `ConflictError("A household must keep at least one active Admin")`. The unit of work rolls back. Covers demoting or deactivating the last Admin, including yourself.
- `create_savings_goal`: `created_by_member_id` rule from section 2.
- New `create_member_login(session, ctx, member_id, data)`: scoped `get_member` (404), then insert `UserAccount` with `hash_password`. `IntegrityError` -> `ConflictError("This member already has a login or the email is in use")`. Schemas: `MemberLoginCreate` (`NormalizedEmail`, `SecretStr` password 8-128, `extra="forbid"`), `MemberLoginRead` (`user_id, member_id, email`). Endpoint `POST /members/{member_id}/account` -> 201, `ADMIN_ONLY`. This is how Earning Member and Dependent users get credentials; no email or invitation flow.

### Step 3: Services `services/transactions.py`

All functions take `ctx`.

```python
def _actor_member_id(ctx, requested):
    if requested is None or requested == ctx.member_id:
        return ctx.member_id
    if ctx.role != "Admin":
        raise ForbiddenError("You can only record your own transactions")
    return requested

def _scope(ctx, member_id):  # for list/get
    if ctx.role == "Admin":
        return member_id
    if member_id not in (None, ctx.member_id):
        raise ForbiddenError("You can only view your own records")
    return ctx.member_id
```

- `_member_and_account(session, ctx, member_id, account_id)`: resolve the actor, scoped member lookup (404, inactive -> existing `ServiceError`), scoped account lookup (404). If `ctx.role == "Dependent"` and `account.owner_member_id != ctx.member_id` -> `ForbiddenError("Dependents can only use their own accounts")`.
- Income, expense, bill payment, savings contribution: every id (category, income source, bill, goal) via scoped getters. Pass `household_id` to `update_balance`, `budget_limit`, `is_bill_period_scheduled`.
- Get and list functions pass the `_scope(...)` result as `owner_member_id` / `member_id` to the repository.
- Keep: one commit in the unit of work, atomic balance update, budget warning flags, all current error messages.

### Step 4: Reports (`sql/reports/*.sql`, `services/reports.py`)

Every service function becomes `(session, ctx, ...)` and adds `"household_id": ctx.household_id` to the params.

| File                              | Change                                                                                                                                                                         |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `account_balances`                | `WHERE household_id = :household_id` on `v_account_reconciliation`                                                                                                             |
| `monthly_income_vs_expense`       | `WHERE household_id = :household_id AND (...)` on the view                                                                                                                     |
| `overdue_bills`, `upcoming_bills` | `AND household_id = :household_id` on `v_bill_schedule`                                                                                                                        |
| `budget_vs_actual`                | CTE `monthly_spend`: `FROM expense e JOIN account a ON a.account_id = e.account_id WHERE a.household_id = :household_id`; outer `WHERE b.household_id = :household_id AND ...` |
| `category_spending`               | `WHERE c.category_type = 'Expense' AND c.household_id = :household_id`                                                                                                         |
| `member_spending`                 | `WHERE m.household_id = :household_id AND (...)`                                                                                                                               |
| `savings_progress`                | `WHERE g.household_id = :household_id`                                                                                                                                         |

Named parameters only, no f-strings. Report output shapes do not change.

### Step 5: Schemas

`member_id` -> `int | None = PydanticField(default=None, gt=0)` in `IncomeCreate`, `ExpenseCreate`, `BillPaymentCreate`, `SavingsContributionCreate`; same for `created_by_member_id` in `SavingsGoalCreate`. Add the member-login schemas.

### Step 6: Routers and `main.py`

- `main.py`: every router except `auth` is included with `dependencies=[Depends(get_auth_context)]`. Keep `/health` public.
- Each endpoint declares `ctx: AuthContext = Depends(<ROLE_SET>)` from section 2 and passes `ctx` to the service. Routers still never import repositories.
- Remove `default=1` and every `TEMP: spec 04 removes default=1` comment from `models/tables.py` (7 models). A missing `household_id` must now fail loudly.

### Step 7: Update existing tests (mechanical, keep intent)

- `conftest.py`: the existing `client` fixture overrides `get_auth_context` with a fixed Admin of household 1:
  `AuthContext(user_id=0, member_id=0, household_id=1, household_name="Khan Household", full_name="Test Admin", email="admin@test", role="Admin")`. Document in a comment that this is test-only and that real auth is covered by `test_auth.py`, `test_rbac.py`, `test_isolation.py`. Existing tests always pass `member_id` explicitly, so the fake id 0 is never inserted.
- Add `anon_client` (no auth override, only the `get_session` override) for real tokens.
- `tests/test_services.py` and any direct service calls: pass `ctx` (helper `admin_ctx(household_id=1)` in `auth_helpers.py`).
- `tests/test_db_*` raw SQL helpers keep their `household_id=1` defaults.

### Step 8: New tests

`tests/test_rbac.py`

- RB1 matrix test generated from a Python constant mirroring section 2: for each (method, path, role) send `{}`. Forbidden cells must return exactly 403; allowed cells must not return 401 or 403 (404 or 422 is fine). Authorization runs before body validation.
- RB2 Dependent: can create an expense on an owned account; 403 on a non-owned account; `GET /accounts` returns only owned accounts; cannot list other members' expenses.
- RB3 Earning Member: 403 when `member_id` is another member; Admin can record for another in-household member (201); Admin with another household's member id -> 404.
- RB4 last-Admin rule: demoting or deactivating the only Admin -> 409; works when a second Admin exists.
- RB5 `POST /members/{id}/account`: Admin 201; second login for the same member 409; duplicate email 409; Earning Member 403; other household's member 404; the new user can log in and gets the right role.

`tests/test_isolation.py` (fixture `two_households`: sign up A and B through `anon_client`, create an account, bill, goal, budget, income, expense, contribution in each through the API)

- IS1 each list endpoint returns only the caller's rows.
- IS2 GET, PATCH and DELETE of the other household's id -> 404 for all seven parent resources; GET of other household's income, expense, bill payment and contribution -> 404.
- IS3 POST referencing the other household's account, category, member, income source, bill or goal -> 404, no row created, balances unchanged.
- IS4 both households can create "Groceries"; a duplicate inside one household (case-insensitive) -> 409.
- IS5 all eight reports for A contain none of B's data and totals match A's own data.
- IS6 architecture checks: every file in `sql/reports/` contains `:household_id`; no `session.get(` remains in `repositories/setup.py` or `repositories/transactions.py`.
- IS7 route walk: call every `APIRoute` unauthenticated (path params = 1, body `{}`); each non-public route returns 401. Public set: `/health`, `/auth/signup`, `/auth/login`, `/docs`, `/openapi.json`, `/redoc`.
- IS8 the household-A token cannot see household-B data even when B's ids are guessed (covered by IS2/IS3; add one explicit id-enumeration loop over expense ids).

### Step 9: Docs

- `backend/README.md`: permission matrix table, status code conventions, "household isolation" paragraph (R1-R8 in short).
- `backend/docs/schema.md`: one paragraph explaining how transaction rows reach their household through joins (viva).
- Root `AGENTS.md`: add the isolation rules R1-R4 and R6-R7 under Backend rules. Add a note that auth is now implemented in the backend; do not edit the frontend rules (spec 05 does).

## 4. Acceptance

- `uv run pytest` fully green: all old tests, AU, RB and IS tests.
- `rg "default=1|TEMP: spec 04" src` returns nothing. `rg "session.get\(" src/repositories` returns nothing for the seven parent tables.
- Two signups in `/docs`: user B gets 404 on user A's ids and sees empty lists, while user A's data is intact.
- Seed login demo: Ayesha (Admin) reaches everything; Hamza (Dependent) gets 403 on `/reports/budget-vs-actual` and `/bills`. The seed has no account owned by Hamza, so the demo creates one as Admin first (do not edit the seed; row counts are asserted in tests).
- No migration added or edited. Router files contain no SQL and no `src.repositories` import.

## 5. Viva notes

- Why 404, not 403, for another household's id: 403 would confirm the record exists.
- Why role and household are not in the JWT: the database is the authority; a token only proves identity.
- Why transaction tables lack `household_id`: 3NF; the household is derivable through `account`, `bill` or `savings_goal`, and duplicating it could create inconsistent values. The service enforces the check on writes.
- Where each rule lives: DB (composite FKs, uniques), service (ownership, own-record, last Admin), router (role sets).

## 6. Stretch (do not start unless asked)

An optional migration `009` with triggers that reject an expense or income whose `account`, `category` and `member` belong to different households, as a database-level backstop for R4.
