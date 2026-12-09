# Frontend Spec 05b: Role-Based UI, Member Logins, Profile

Read root `AGENTS.md`, `frontend/AGENTS.md`, `frontend_design_theme.md`, and spec `05a` (already implemented). Same Next.js 16 note as 05a: check `node_modules/next/dist/docs/` before using routing or client/server APIs.

**Prerequisites**: backend 04a and 04b done; frontend 05a done and its acceptance list passes.
**Rules**: follow existing patterns; no new libraries; do not edit `components/ui/`; do not touch money or report logic. Plan briefly, work step by step, run `npm run lint` and `npm run build` after each step. Report changed files, checks run, open issues.

## 1. Principle

The backend is the authority (401/403/404). The UI only hides what a role cannot use, to avoid dead buttons. Never rely on hiding for security, and always show the backend `detail` when it answers 403 or 409.

## 2. Backend dependency (do first, small)

The members page must know who already has a login. `MemberRead` currently has no such field.

- Backend: add `has_login: bool` to `MemberRead`, computed with an `EXISTS` on `user_account.member_id` for `GET /members`, `GET /members/{id}`, and the create/update responses (new member: `false`). Keep routers free of SQL and repository imports (service builds the response). Add one test: a member with a `user_account` returns `true`, one without returns `false`. Run `uv run pytest`.
- Then `npm run gen:api` and add `MemberLoginCreate` and `MemberLoginRead` aliases in `types/index.ts`.
- If the agent cannot change the backend in this task, use the fallback: show a "Create login" action on every member and handle the 409 "already has a login" with a toast.

## 3. Permission matrix (mirrors backend 04b section 2)

| Area                                                                             | Admin | Earning Member | Dependent               |
| -------------------------------------------------------------------------------- | ----- | -------------- | ----------------------- |
| Routes: `/dashboard /expenses /savings /accounts /categories /members /settings` | yes   | yes            | yes                     |
| Routes: `/income /bills /budgets /reports`                                       | yes   | yes            | no                      |
| Manage members, accounts, categories, budgets, bills (add/edit/delete)           | yes   | no             | no                      |
| Create or edit savings goals, record income, bill payment, contribution          | yes   | yes            | no                      |
| Record expense                                                                   | yes   | yes            | yes (own accounts only) |
| Choose which member a record belongs to                                          | yes   | no             | no                      |
| Lists of income, expenses, payments, contributions                               | all   | own            | own                     |

"Own" is enforced by the backend. `GET /accounts` already returns only owned accounts for a Dependent.

## 4. Steps

### Step 1: `lib/permissions.ts` and `usePermissions`

```ts
export const ROUTE_ROLES: Record<string, MemberRole[]>; // by first path segment, section 3
export function canAccessRoute(role: MemberRole, pathname: string): boolean;
export const ACTION_ROLES = {
  manageMembers: ["Admin"],
  manageAccounts: ["Admin"],
  manageCategories: ["Admin"],
  manageBudgets: ["Admin"],
  manageBills: ["Admin"],
  writeSavings: ["Admin", "Earning Member"],
  recordIncome: ["Admin", "Earning Member"],
  recordBillPayment: ["Admin", "Earning Member"],
  chooseMember: ["Admin"],
} as const;
```

`usePermissions()` (in `hooks/`) reads `useAuth().role` and returns a boolean per action plus `canAccessRoute`. This file is the single place that mirrors the backend matrix; add a comment pointing to backend spec 04b.

### Step 2: Sidebar and route gate

- `app-sidebar.tsx`: filter `navigation` with `canAccessRoute(role, href)`; while the role is not yet known render no links (the guard already shows a skeleton).
- New `components/auth/route-gate.tsx`: if `!canAccessRoute(role, pathname)` render an `Empty` state ("This page isn't available for your role") with a button to `/dashboard`; otherwise children. Mount it around `{children}` in `DashboardShell`.

### Step 3: Dashboard by role

`dashboard-view.tsx`: Admin and Earning Member unchanged. Dependent: description "Your accounts and savings goals.", render only `AccountsCard` and `SavingsSnapshotCard`; do not render the month input, `SummaryCards`, `TrendCard`, `BudgetAlertsCard`, `CategorySnapshotCard`, `BillsSnapshotCard` (their report endpoints return 403 for Dependents).

### Step 4: Member field in record forms

Files: `expenses/expense-form-dialog`, `income/income-form-dialog`, `bills/bill-payment-dialog`, `savings/contribution-form-dialog`, `savings/goal-form-dialog` (field `created_by_member_id`).

- The backend now defaults the member to the logged-in user.
- `chooseMember` true (Admin): keep the member `Select`, prefilled with `user.member_id`.
- Otherwise: do not render the field and omit it from the payload.
- zod: the member field becomes optional in the schema; for Admin the prefilled value keeps it effectively required.
- `expenses/expense-filters` and `income/income-filters`: render the Member filter only when `chooseMember`. Non-admins pass no `member_id` query (a different member would return 403).
- Dependent with no accounts (empty `GET /accounts`): in the expense dialog show "No account is assigned to you yet. Ask an Admin to create one for you." and disable submit.

### Step 5: Hide write actions by permission

Use `usePermissions()` inside the feature views (not in `ui/`):

- `members/members-view`, `accounts/accounts-view` + `account-table`, `categories/categories-view` + `category-table`: hide Add, Edit, Delete unless the matching `manage*` is true.
- `budgets/budgets-view`: hide Add/Edit/Delete unless `manageBudgets`.
- `bills/bills-view` + `registered-bills-table`: hide Add bill and Edit unless `manageBills`; "Record payment" stays (Admin and Earning only reach this page).
- `savings/savings-view`: hide "New goal", goal edit and "Add contribution" unless `writeSavings`.
- `income/income-view`: no restriction (route already limited).
  Show tables with the remaining read-only columns; do not leave an empty Actions column (drop it when no action is allowed).

### Step 6: Members page for the new backend contract

The current `member-table.tsx` and `member-form-dialog.tsx` still use `email` and `password` on members; the backend no longer has them.

- `member-table.tsx`: columns Full Name, Role, Date of Birth, Login (`Badge`: "Has login" / "No login"), Status, Actions (Edit; "Create login" only when `!has_login`).
- `member-form-dialog.tsx`: remove `email` and `password`. Create: `full_name`, `role`, optional `date_of_birth` (`POST /members`). Edit: also `is_active` (`PATCH`). Mirror the backend constraints from `schemas.py` / `api.d.ts`.
- New `members/member-login-dialog.tsx` (pattern of the existing dialogs): fields `email` (trim, valid, max 254) and `password` (8-128, password input, show/hide not required); description "Lets this person log in with their role. Share the password with them securely." Hook `useCreateMemberLogin` in `hooks/use-members.ts`: `POST /members/{id}/account`, invalidates `queryKeys.members`. Errors: 409 -> toast with the backend detail (email in use or member already has a login), 422 -> field errors.
- Surface the backend 409 "A household must keep at least one active Admin" as a toast on edit.
- Update the header note of `.cursor/specs/frontend_spec/08a_members.md`: "Members section superseded by 05b".

### Step 7: Profile in Settings

`settings/settings-view.tsx`: add `settings/profile-card.tsx` above the appearance card: full name, email, role `Badge`, household name (all from `useAuth().user`, read-only) and a "Log out" button (`logout()`). Update the page description to "Your account and how the app looks on this device."

### Step 8: Global 403 and 404 behaviour

- Queries that fail with 403 show the existing `ErrorState` with the backend message; no retry (already true for 4xx).
- Mutations that fail with 403 or 409 show `toast.error(getErrorMessage(error))`.
- A 404 on a detail or edit action shows the backend message ("... not found") and refetches the list.
- Do not redirect on 403 (only 401 logs out).

### Step 9: Demo shortcuts (only when `NEXT_PUBLIC_DEMO_MODE=true`)

On the login page add a small row "Demo accounts: Admin, Earning Member, Dependent" with buttons that fill the form with the seeded users (`ayesha@example.com`, `bilal@example.com`, `hamza@example.com`, password `Demo@12345`). Render nothing when the flag is not `"true"`. Add `frontend/.env.local.example` with `NEXT_PUBLIC_API_URL=http://localhost:8000` and `NEXT_PUBLIC_DEMO_MODE=true`. The flag is not a secret; the seeded data is fabricated.

### Step 10: Docs

- Root `AGENTS.md` and `frontend/AGENTS.md`: replace the rule "Auth and roles are not implemented in the backend. Do not build fake login or role-based hiding." with: "Auth is implemented (Bearer JWT). Role-based hiding is UX only and must mirror `lib/permissions.ts`; the backend is the authority. Never log tokens or passwords; all HTTP stays in `lib/api.ts`." Fix the stale path `.cursor/spec/frontend_spec/` to `.cursor/specs/frontend_spec/`.
- `frontend/README.md`: env vars, demo accounts, token storage trade-off (localStorage, XSS note) in two sentences.

## 5. Acceptance (manual; no test runner may be added)

Prepare: backend freshly reset and seeded; frontend running; use a second browser profile for a second household.

| Check                                          | Expected                                                                                                                                                          |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Admin (Ayesha): sidebar                        | all 11 links; Add/Edit/Delete visible on members, accounts, categories, budgets, bills                                                                            |
| Admin: record an expense for Bilal             | member select works; expense appears; balance changes                                                                                                             |
| Admin: Members page                            | Login badges correct; "Create login" only on members without one                                                                                                  |
| Admin: create a login for Hamza, log in as him | works; role badge shows Dependent                                                                                                                                 |
| Earning (Bilal): sidebar                       | no Members management buttons; Bills page has no Add/Edit but has Record payment; no member select in forms                                                       |
| Earning: expense list                          | only his own records; no member filter                                                                                                                            |
| Dependent (Hamza): sidebar                     | no Income, Bills, Budgets, Reports                                                                                                                                |
| Dependent: open `/reports` by URL              | "This page isn't available for your role" (not a crash)                                                                                                           |
| Dependent: dashboard                           | only Accounts and Savings cards, no 403 errors in the network tab                                                                                                 |
| Dependent: add expense                         | needs an account he owns. First, as Admin, create an account with Hamza as owner (the seed has none). With no account the dialog shows the "ask an Admin" message |
| Dependent: Savings                             | sees goals and progress; no New goal or Add contribution                                                                                                          |
| Last-Admin rule                                | editing the only Admin to Dependent or Inactive shows the 409 toast; nothing changes                                                                              |
| Second household (new signup)                  | empty lists except default categories and sources; cannot see Khan data; try a Khan expense id in the URL/API and expect 404                                      |
| Settings                                       | profile card shows the right name, role, household; Log out works                                                                                                 |
| Network tab                                    | no request body contains `household_id`; no `password` in any URL or in console output                                                                            |
| `npm run lint`, `npm run build`                | pass                                                                                                                                                              |

## 6. Report

List changed files (frontend and the small backend change), check output, and any acceptance row you could not verify.
