Database Spec 3 (Revised): Households and Separate User Accounts
Project: Family Finance Management System
Phase: Database foundation for authentication and household onboarding
Prerequisites: Database specs 01 and 02 are complete; migrations 001 through 007 are applied; PostgreSQL tests are green.

1. Purpose
   This revision changes the original Database Spec 3. It introduces household-level ownership and separates a family-member profile from login credentials.

- member represents a person in a household whose income, expenses, account ownership, and savings activity can be tracked.
- user_account represents credentials for a person who can sign in.
- A member may have zero or one user account. A family profile does not require an email address or password.
- Existing member credentials must be migrated to user_account before the old columns are removed.
  The future signup service creates a household, its initial Admin member, and that member's user account in one database transaction. Adding a family profile later does not automatically create login credentials.

2. Scope
   In scope

- Add backend/sql/schema/008_households.sql.
- Create household and user_account.
- Add household_id to member, account, category, income_source, bill, savings_goal, and budget.
- Copy existing member.email and member.password_hash values into user_account.
- Drop email and password_hash from member after validating the copy.
- Keep login email globally unique and lowercase in user_account.
- Scope names and budgets to a household.
- Add composite foreign keys for household ownership where appropriate.
- Expose household_id from existing reporting views.
- Update seed data, SQLModel mirrors, test helpers, tests, and database documentation.
- Make database URL handling test-safe.
  Out of scope
- FastAPI signup/login routes or services, JWTs, password hashing implementation, refresh tokens, logout, password reset, email verification, or invitations.
- Frontend signup, login, onboarding, and family-management screens.
- Row-Level Security.
- Adding household_id to income, expense, bill_payment, or savings_contribution.
  This is a database specification. Authentication behavior is described as a contract for the next backend specification, not implemented here.

3. Decisions and invariants
1. TEST_DATABASE_URL is the only test database variable. Remove TEST_DB and TEST_DB_URL.
1. Missing TEST_DATABASE_URL is a test configuration error; pytest must exit rather than silently skip database tests.
1. DATABASE_URL remains the application and migration default. The explicit url= argument to the migration runner takes precedence.
1. member is a family profile, not an authentication identity.
1. user_account.member_id is NOT NULL and UNIQUE, so each user account belongs to exactly one member and a member can have at most one user account.
1. A member is allowed to have no user account.
1. user_account.email is globally unique and lowercase. Do not scope email uniqueness by household.
1. user_account does not duplicate household_id; resolve the household through user_account.member_id -> member.household_id.
1. Existing credentials are copied exactly from member to user_account before the old columns are dropped. Migration must fail and roll back if any credential is missing or mismatched.
1. Existing records are assigned to household 1, named Khan Household.
1. Existing member credentials become existing user_account rows. This preserves current login identities. Newly added family profiles do not automatically get login accounts.
1. Existing schema files 001 through 007 are frozen. Add 008_households.sql; do not edit old migrations.
1. The migration must not contain BEGIN or COMMIT; the migration runner applies each migration in one transaction.
1. Do not define a database DEFAULT 1 for household_id. A temporary Python-side default of 1 is allowed for compatibility and must be removed by the next backend authentication spec.
1. Household deletion remains ON DELETE RESTRICT.
1. Do not add is_active to user_account. Use the existing member.is_active flag; login must reject an inactive linked member.
1. Store password hashes only, never plaintext passwords.
1. Report SQL and transaction ownership checks are completed in the later backend authentication specification.
1. Implementation order
   Step 0 — Test database configuration
   Update backend/src/database/db.py and backend/src/database/migrate.py:

- Load .env, read DATABASE_URL, and raise RuntimeError if it is missing.
- Remove reads of TEST_DB and TEST_DB_URL.
- Preserve pool_pre_ping=True.
  At the top of backend/tests/conftest.py, before importing application modules:
  load_dotenv(ROOT / ".env")

def \_norm(url):
return (url or "").replace("postgresql+psycopg://", "postgresql://", 1)

\_test_url = os.getenv("TEST_DATABASE_URL")
if not \_test_url:
pytest.exit("TEST_DATABASE_URL is required; tests never use DATABASE_URL", returncode=2)
if \_norm(\_test_url) == \_norm(os.getenv("DATABASE_URL")):
pytest.exit("TEST_DATABASE_URL must not equal DATABASE_URL", returncode=2)
os.environ["DATABASE_URL"] = \_test_url
Remove assignments to TEST_DB and TEST_DB_URL. Keep the migration fixture and call run(reset=True, url=\_test_url). Update backend/README.md to document fail-fast behavior.
Step 1 — Pre-flight before Neon migration

1. Create a Neon branch or verified backup.
2. Run the constraint query in Section 9.
3. Confirm every constraint named in DROP CONSTRAINT exists.
4. Verify existing member emails are non-null, lowercase, and unique.
5. Verify existing password hashes are non-null.
6. Apply the migration only after these checks pass.
   Use plain DROP CONSTRAINT, not IF EXISTS; a mismatch must fail and roll back rather than altering an unexpected schema.
   Step 2 — Create migration 008_households.sql
   2.1 Create household
   CREATE TABLE household (
   household_id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
   name VARCHAR(100) NOT NULL CHECK (length(btrim(name)) > 0),
   created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
   );

INSERT INTO household (household_id, name)
VALUES (1, 'Khan Household');

SELECT setval(
pg_get_serial_sequence('household', 'household_id'),
1,
true
);
2.2 Add household ownership
For each of member, account, category, income_source, bill, savings_goal, and budget:

1. Add nullable household_id INTEGER.
2. Backfill existing rows with 1.
3. Set household_id to NOT NULL.
4. Add fk\_<table>\_household referencing household(household_id) ON DELETE RESTRICT.
5. Add idx\_<table>\_household.
   Do not add household_id to income, expense, bill_payment, or savings_contribution.
   2.3 Create user_account and migrate credentials
   Create this table after member.household_id has been added:
   CREATE TABLE user_account (
   user_id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
   member_id INTEGER NOT NULL UNIQUE,
   email VARCHAR(254) NOT NULL UNIQUE CHECK (
   email = lower(email)
   AND email ~ '^[^@\s]+@[^@\s]+$'
   ),
   password_hash VARCHAR(255) NOT NULL,
   created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
   CONSTRAINT fk_user_account_member
   FOREIGN KEY (member_id)
   REFERENCES member(member_id)
   ON DELETE RESTRICT
   );
   Then migrate every existing credential:
   INSERT INTO user_account (member_id, email, password_hash)
   SELECT member_id, email, password_hash
   FROM member;
   Before dropping the old columns, validate inside the migration that:

- The number of user_account rows equals the number of member rows at this point.
- Every old member email and password hash matches the row linked by the same member_id.
- No member credential was omitted.
  Use a DO assertion block or equivalent migration-time validation. Raise an exception on any mismatch so the whole migration rolls back.

Only after successful validation:
ALTER TABLE member
DROP CONSTRAINT member_email_key;

ALTER TABLE member
DROP COLUMN email,
DROP COLUMN password_hash;
Do not retain nullable credential columns on member. Do not make user_account.email household-scoped. The unique member_id constraint permits zero-or-one login per member; it must not require every member to have a login.
2.4 Replace global name uniqueness
Drop and replace:
Table Remove Add
account account_account_name_key uq_account_household_name on (household_id, account_name)
category category_category_name_category_type_key and uq_category_name_type_ci uq_category_household_name_type on (household_id, category_name, category_type) and uq_category_household_name_type_ci on (household_id, lower(btrim(category_name)), category_type)
income_source income_source_source_name_key uq_income_source_household_name on (household_id, source_name)
bill bill_bill_name_key uq_bill_household_name on (household_id, bill_name)
savings_goal savings_goal_goal_name_key uq_savings_goal_household_name on (household_id, goal_name)
budget budget_category_id_budget_month_key uq_budget_household_category_month on (household_id, category_id, budget_month)

Login email uniqueness is now enforced by user_account.email, not by member.
2.5 Composite ownership constraints
Add:
ALTER TABLE member
ADD CONSTRAINT uq_member_id_household UNIQUE (member_id, household_id);

ALTER TABLE category
ADD CONSTRAINT uq_category_id_household UNIQUE (category_id, household_id);
Replace these single-column foreign keys with composite foreign keys:
Child Remove New relationship
account account_owner_member_id_fkey fk_account_owner_household: (owner_member_id, household_id) -> member(member_id, household_id)
bill bill_category_id_fkey fk_bill_category_household: (category_id, household_id) -> category(category_id, household_id)
budget budget_category_id_fkey fk_budget_category_household: (category_id, household_id) -> category(category_id, household_id)
savings_goal savings_goal_created_by_member_id_fkey fk_savings_goal_creator_household: (created_by_member_id, household_id) -> member(member_id, household_id)

All use ON DELETE RESTRICT. account.owner_member_id remains nullable; PostgreSQL's default MATCH SIMPLE permits a null owner.

The user_account.member_id foreign key references the member primary key with ON DELETE RESTRICT. It does not need a duplicate household_id.
2.6 Recreate reporting views
Drop and recreate:

- v_monthly_income_vs_expense
- v_bill_schedule
- v_account_reconciliation
  Each view must expose household_id:
- v_monthly_income_vs_expense groups income, expenses, and savings contributions by household reached through account and by month.
- v_bill_schedule selects bill.household_id and retains existing recurrence/payment behavior.
- v_account_reconciliation selects account.household_id and retains existing reconciliation behavior.
  Do not hardcode a household filter in views. Later callers filter with :household_id.
  Step 3 — Update seed data
  Update backend/sql/seed/seed.sql:

1. Ensure household 1 exists before inserting household-owned records; do not duplicate it on repeated seed execution if the seed process is designed to be repeatable.
2. Insert members without credentials:
   INSERT INTO member (full_name, role) VALUES
   ('Ayesha Khan', 'Admin'),
   ('Bilal Khan', 'Earning Member'),
   ('Sara Khan', 'Earning Member'),
   ('Hamza Khan', 'Dependent');
3. Insert the existing fabricated demo credentials into user_account, linked to the corresponding member. Use a deterministic mapping by seeded full name or another unambiguous seed key:
   INSERT INTO user_account (member_id, email, password_hash)
   SELECT m.member_id, seed.email, seed.password_hash
   FROM (
   VALUES
   ('Ayesha Khan', 'ayesha@example.com', '$argon2id$v=19$m=65536,t=3,p=4$seed$seed'),
        ('Bilal Khan', 'bilal@example.com', '$argon2id$v=19$m=65536,t=3,p=4$seed$seed'),
   ('Sara Khan', 'sara@example.com', '$argon2id$v=19$m=65536,t=3,p=4$seed$seed'),
        ('Hamza Khan', 'hamza@example.com', '$argon2id$v=19$m=65536,t=3,p=4$seed$seed')
   ) AS seed(full_name, email, password_hash)
   JOIN member AS m ON m.full_name = seed.full_name;
   These are the repository's existing fabricated seed hashes. They are placeholders for local database testing; the authentication spec must provide a valid demo Argon2 hash if demo login is required.
4. Add household_id = 1 to inserts for all seven household-owned parent tables.
5. Do not add it to the four transaction tables.
6. Replace seed subqueries that previously searched member.email. Use user_account joined to member when resolving a login identity, or resolve the member by its deterministic seed name for financial relationships.
7. Keep the final account reconciliation update.
   Step 4 — Update test infrastructure and SQLModel mirrors
   4.1 backend/tests/conftest.py

- Use the fail-fast TEST_DATABASE_URL configuration from Step 0.
- Truncate household first, followed by dependent tables, using RESTART IDENTITY CASCADE.
- Ensure household 1 exists after truncation so compatibility fixtures can insert parent rows.
- Commit before yielding.
- Do not set TEST_DB or TEST_DB_URL.
  4.2 backend/tests/db_helpers.py
- Update make_member to insert only profile fields: full_name, role, optional date_of_birth, and household_id.
- It must not insert email or password hash into member.
- Add a separate make_user_account(session, \*, member_id, email, password_hash) helper.
- Tests requiring a login identity must explicitly create a user account; do not silently create one for every member.
- Add keyword-only household_id: int = 1 to helpers inserting the seven household-owned parent tables.
- Do not add household_id to transaction helper functions.
  4.3 backend/src/models/tables.py
- Add Household with household_id, name, and created_at.
- Change Member: remove email and password_hash; add household_id as a foreign key to household.household_id.
- Add UserAccount with user_id, member_id, email, password_hash, and created_at.
- Represent UserAccount.member_id as unique in the model metadata where practical. SQL migration constraints remain authoritative.
- Add household_id to the other six parent models as a foreign key to household.household_id.
- Use Python-side default=1 only temporarily and annotate it TEMP: spec 04 removes default=1.
- Do not add household columns to transaction models.
- Do not call SQLModel.metadata.create_all(); SQL files remain the schema source of truth.
  Step 5 — Database tests
  Create/update backend/tests/test_db_households.py using real PostgreSQL and pytest.raises(IntegrityError) for expected failures.

Required tests:

- T22 — Household-scoped names: two households can each create Groceries; duplicate names within one household, including case-only differences, fail.
- T23 — Composite ownership: same-household references succeed; cross-household references fail for budget/category, bill/category, account/owner, and savings-goal/creator.
- T24 — Global login email: the same email cannot be inserted for members in different households.
- T25 — Member without login: a member without a user_account can be inserted.
- T26 — One login per member: a second user_account for the same member fails.
- T27 — User account requires member: an unknown member_id fails; deleting a member with a user account is restricted.
- T28 — Credential migration: in a migration test starting from the pre-008 schema, verify each old email/hash pair is copied to the matching member's user_account; verify the old member columns are absent after migration.
- T29 — View isolation: all three views retain household identity and do not mix households.
- T30 — Required ownership/deletion: null parent household_id fails; deleting a household containing members fails with RESTRICT.
- T31 — Member activation: retain member.is_active; the later application authentication tests must reject login for an inactive member.
  Update existing T1–T21 helpers/call sites to use member profiles and explicit user accounts where required. Preserve their original business-rule intent. Email uniqueness tests must now target user_account.email.
  Step 6 — Documentation
  Update backend/README.md:
- Describe the household-owned data model.
- Explain member as a family profile and user_account as login credentials.
- State that family profiles do not require login credentials.
- Document TEST_DATABASE_URL fail-fast behavior and migration 008.
  Update backend/docs/schema.md:
- Add HOUSEHOLD and USER_ACCOUNT to the ER diagram.
- Show HOUSEHOLD one-to-many MEMBER.
- Show MEMBER one-to-zero-or-one USER_ACCOUNT.
- Show financial tables continuing to reference MEMBER.
- Document household-scoped uniqueness, composite foreign keys, and globally unique user_account.email.
- Explain why user_account does not duplicate household_id.
- Explain why the four transaction tables do not duplicate household_id.
- State that transaction ownership checks are enforced later in the backend service layer.

5. Isolation boundary
   The database directly protects:
   account.owner_member_id -> member
   bill.category_id -> category
   budget.category_id -> category
   savings_goal.created_by_member_id -> member
   user_account.member_id -> member
   The database does not directly enforce household consistency for these transaction relationships because transaction rows do not duplicate household_id:
   income.member_id, account_id, category_id, income_source_id
   expense.member_id, account_id, category_id
   bill_payment.bill_id, expense_id
   savings_contribution.goal_id, member_id, account_id
   The later backend authentication specification must enforce household ownership for these relationships and add household filters to report SQL and global-ID repository lookups.

An expense reaches its household through account_id -> account.household_id; duplicating the value on the expense could allow inconsistent household values. Similarly, a user account reaches its household through member_id -> member.household_id. 6. Authentication contract for the next backend specification
This section is a required contract for later implementation; do not implement HTTP authentication here.
Signup
The future signup service creates these records in one database transaction:

1. Create a household.
2. Create the initial member with role Admin and that household's ID.
3. Hash the submitted password in the backend using the library selected in the authentication spec.
4. Create user_account with the new member_id, normalized lowercase email, and password hash.
5. Commit only if all inserts succeed; otherwise roll back.
   The client must not choose the initial role or household ownership.
   Login
   The future login service must:
6. Trim and lowercase the submitted email consistently.
7. Find user_account by its globally unique email.
8. Join user_account to member.
9. Reject login if the linked member is inactive.
10. Verify the submitted password against user_account.password_hash.
11. Resolve member_id, role, and household_id from the joined member.
12. Place the authenticated identity and household context in the token/session according to the auth spec.
    Never query member.email or member.password_hash; those columns no longer exist.
    Add a family member
    The family-management service creates a member profile with household_id, full_name, and role. It does not create a user_account unless independent login is explicitly supported and requested.

Financial records continue referencing the member's member_id, including members without login access.
Authorization and tenant isolation

- Derive household context from the authenticated member, never from an untrusted client-supplied household_id.
- Enforce the existing roles: Admin, Earning Member, and Dependent.
- Add household ownership checks for transaction inserts and global-ID lookups.
- Parameterize reports by the authenticated household.
- Remove temporary Python-side household_id=1 defaults.

7. Manual rollback
   The migration runner has no down-migrations. Rollback is manual and must be performed in Neon SQL Editor only after a backup.

Rollback is safe only while all data belongs to household 1; restoring global unique constraints fails if multiple households reuse names.

The rollback must:

1. Drop the three recreated views.
2. Drop composite ownership foreign keys and supporting composite unique constraints.
3. Drop household-scoped indexes and constraints.
4. Re-add member.email and member.password_hash with the original types and NOT NULL requirements.
5. Copy every user_account.email and user_account.password_hash back to its linked member.
6. Verify every member credential was restored before dropping user_account.
7. Drop user_account.
8. Restore the original member_email_key unique constraint.
9. Drop household_id from all seven parent tables.
10. Restore original global unique constraints and original single-column foreign keys.
11. Drop household.
12. Remove 008_households.sql from schema_migrations.
13. Recreate the unchanged views from 006_views.sql.
    Manual rollback may use BEGIN/`COMMIT`; the forward migration must not.
14. Verification checklist
    Run commands from backend/.
    8.1 Test URL safety

- With TEST_DATABASE_URL unset, uv run pytest exits with the required-variable message and runs no tests.
- With TEST_DATABASE_URL equal to DATABASE_URL after URL normalization, pytest exits with the safety message.
- rg "TEST_DB|TEST_DB_URL" src tests returns no matches.
  8.2 Pre-flight constraint listing
  Before applying migration 008, run:
  SELECT conrelid::regclass AS table_name, conname
  FROM pg_constraint
  WHERE connamespace = 'public'::regnamespace
  AND contype IN ('u', 'f')
  ORDER BY 1, 2;
  Confirm these existing names are present:
  account_account_name_key
  category_category_name_category_type_key
  income_source_source_name_key
  bill_bill_name_key
  savings_goal_goal_name_key
  budget_category_id_budget_month_key
  member_email_key
  account_owner_member_id_fkey
  bill_category_id_fkey
  budget_category_id_fkey
  savings_goal_created_by_member_id_fkey
  Inspect credential readiness:
  SELECT
  COUNT(_) AS member_count,
  COUNT(email) AS nonnull_email_count,
  COUNT(password_hash) AS nonnull_password_hash_count,
  COUNT(_) FILTER (WHERE email <> lower(email)) AS nonlowercase_email_count
  FROM member;
  Before migration, every existing member must have a non-null email and password hash, and all emails must be lowercase.
  8.3 Schema shape
  Verify:
- household and user_account exist.
- user_account.member_id is NOT NULL and unique.
- user_account.email is NOT NULL, globally unique, and lowercase-checked.
- user_account.password_hash is NOT NULL.
- member.email and member.password_hash no longer exist.
- Exactly seven household-owned parent tables contain household_id.
- All seven household_id columns are NOT NULL.
- None of the four transaction tables contains household_id.
- Existing records have household_id = 1.
- The household sequence reports last_value = 1 and is_called = true immediately after migration.
  8.4 Constraint behavior
  Verify:
- Two households can each have Groceries.
- Case-insensitive duplicates within one household fail.
- Cross-household budget/category, bill/category, account/owner, and savings-goal/creator references fail.
- Duplicate login email fails even across households.
- A member without a user account succeeds.
- A member cannot have two user accounts.
- A user account cannot reference a nonexistent member.
- A member with a user account cannot be deleted.
- A household with members cannot be deleted.
  8.5 Credential migration
  In a migration test initialized with the pre-008 schema, compare pre-migration credentials with post-migration user_account values by member_id.

Verify:

- Post-migration user_account row count equals the pre-migration member count.
- Every original email/hash pair is preserved for the same member.
- member.email and member.password_hash no longer exist.
- No plaintext password was introduced.
  8.6 Views and seed
  After reset and seed:
- All seeded view rows have household_id = 1.
- The reconciliation view has three account rows and all seeded accounts reconcile.
- The monthly view retains the existing three-month seeded behavior.
- Seeded login identities exist in user_account.
- Seeded family profiles exist in member.
  8.7 Full suite
  uv run pytest
  The full suite must pass, including existing T1–T21 after helper adaptation and new T22–T31.

9. Later backend work required
   The next authentication/backend specification must:

- Implement signup as one transaction creating household, initial Admin member, and user account.
- Implement login by querying user_account and joining member.
- Never query member.email or member.password_hash.
- Reject login when the linked member is inactive.
- Hash passwords in the backend; never store plaintext.
- Derive household context from the authenticated member, not client input.
- Remove temporary Python-side household_id=1 defaults.
- Add household ownership checks for transaction inserts and global-ID lookups.
- Parameterize these report queries with :household_id:
  account_balances
  budget_vs_actual
  category_spending
  member_spending
  monthly_income_vs_expense
  overdue_bills
  upcoming_bills
  savings_progress
- Add ownership checks to repositories/transactions.py::budget_limit and is_bill_period_scheduled.
- Implement authorization for the existing roles: Admin, Earning Member, and Dependent.
  No routers, JWT handling, or frontend work are part of migration 008.

10. Coding-agent instructions

- Read the current schema, migration runner, seed, SQLModel models, helpers, tests, and documentation before editing.
- Treat schema files 001 through 007 as immutable historical migrations.
- Implement schema changes only in 008_households.sql.
- Preserve existing member records and credentials during migration.
- Do not add email/password fields back to member for compatibility.
- Do not create login accounts for newly added family profiles automatically.
- Do not duplicate household_id on transaction tables or user_account.
- Do not use SQLModel.metadata.create_all(); SQL files are the schema source of truth.
- Keep constraints and foreign keys in PostgreSQL.
- Run tests only against TEST_DATABASE_URL, never the development DATABASE_URL.
- Report changed files, migration behavior, tests run, and unresolved failures.
