# 08b — Accounts Management

Read `00_frontend_overview.md` and `frontend_design_theme.md` first. The visual and structural reference is the Members slice (`08a_members.md`, `components/members/`). Where this file and the overview conflict, the overview wins.

## A. Goal

Let the household register and manage its financial accounts (Cash, Bank, Mobile Wallet): create them with an opening balance, optionally assign an owner, rename or retype them, delete unused ones, and see every account's type, owner and current balance in one table.

The UI never changes a balance. `account.balance` is a running balance updated by the backend's income, expense, bill-payment and savings-contribution transactions.

## B. Route and Placement

- Route: **`/accounts`**, a standalone top-level page.
- Why standalone: Members is a standalone `/members` page (see `08a_members.md`), `/settings` contains only Appearance (see `08_settings.md`), and `00_frontend_overview.md` already lists `/accounts` → `08b_accounts.md` in its Pages table. The "Settings tabs: Members, Accounts, ..." wording in `AGENTS.md` is stale and is not followed.
- Sidebar: add `{ label: "Accounts", href: "/accounts", icon: Landmark }` to `navigation` in `components/layout/app-sidebar.tsx`, directly after Members and before Settings. This is the only navigation edit.
- Docs edit: in `00_frontend_overview.md` the sidebar order becomes Dashboard, Expenses, Income, Bills, Savings, Budgets, Reports, Members, Accounts, Settings.
- Do not touch the Settings page.

## C. Existing Architecture (reuse, do not duplicate)

```
page.tsx  →  AccountsView  →  hooks (useAccounts, useMembers, mutations)  →  lib/api.ts  →  FastAPI
```

| Need                          | Reuse                                                                                                            |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Page title + action button    | `components/shared/page-header.tsx` (`PageHeader` with `action`)                                                 |
| Loading / error+retry / empty | `components/shared/data-state.tsx` (`DataState`, `LoadingState`, `EmptyState`, `ErrorState`)                     |
| Money display                 | `components/shared/money.tsx` (`<Money>`), backed by `formatMoney()`                                             |
| HTTP                          | `apiGet`, `apiPost`, `apiPatch`, `apiDelete`, `ApiError`, `getErrorMessage` from `lib/api.ts`                    |
| Query keys                    | `queryKeys.accounts`, `queryKeys.members`, `queryKeys.reports`                                                   |
| Existing hooks                | `useAccounts()` (returns `data`, `byId`), `useMembers()` (returns `data`, `byId`)                                |
| UI primitives                 | shadcn `Table`, `Dialog`, `Select`, `Input`, `Label`, `Badge`, `Button`, `Alert`, `Skeleton` (never hand-edited) |
| Forms                         | react-hook-form + zod + `@hookform/resolvers/zod`, same as `member-form-dialog.tsx`                              |
| Delete confirmation           | `Dialog` with a destructive button, as in `budgets-view.tsx` (`alert-dialog` is not installed; do not add it)    |
| Toasts                        | `sonner` `toast`                                                                                                 |

`useAccounts()` currently has only the read query. This slice adds the three mutations to the same file. No second accounts hook file and no new API client.

## D. API Endpoints

| Method | Endpoint                 | Purpose                              | Used by UI                                |
| ------ | ------------------------ | ------------------------------------ | ----------------------------------------- |
| GET    | `/accounts`              | List all accounts                    | Yes (`useAccounts`)                       |
| GET    | `/accounts/{account_id}` | Get one account                      | No (the list already carries every field) |
| POST   | `/accounts`              | Create an account (201)              | Yes                                       |
| PATCH  | `/accounts/{account_id}` | Update name, type, owner             | Yes                                       |
| DELETE | `/accounts/{account_id}` | Delete an account (204)              | Yes                                       |
| GET    | `/members`               | Owner Select options and owner names | Yes (`useMembers`)                        |

No other endpoints are used or invented.

## E. Data Types

Add two aliases to `types/index.ts` (the others already exist):

```ts
export type AccountCreate = S["AccountCreate"];
export type AccountUpdate = S["AccountUpdate"];
```

| Type                      | Source     | Shape                                                                                                                                                 |
| ------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Account` (`AccountRead`) | `api.d.ts` | `account_id: number`, `account_name: string`, `account_type: string`, `owner_member_id: number \| null`, `opening_balance: string`, `balance: string` |
| `AccountCreate`           | `api.d.ts` | `account_name`, `account_type`, `owner_member_id?: number \| null`, `opening_balance: number \| string`                                               |
| `AccountUpdate`           | `api.d.ts` | `account_name?`, `account_type?`, `owner_member_id?: number \| null` (no balance fields)                                                              |
| `AccountType`             | `api.d.ts` | `"Cash" \| "Bank" \| "Mobile Wallet"`                                                                                                                 |
| `Member` (`MemberRead`)   | `api.d.ts` | `member_id`, `full_name`, `is_active`, ...                                                                                                            |

`account_type` in `AccountRead` is typed `string`, so display code must tolerate an unknown value (icon fallback). The form's list of types is typed `AccountType[]`, so a mismatch with the backend enum fails type-checking.

## F. UI Requirements

### F1. Page

`app/(dashboard)/accounts/page.tsx`: server component that renders only `<AccountsView />`.

`AccountsView` (client): `PageHeader` with title **Accounts**, description **"Manage the household's cash, bank and mobile wallet accounts."**, and an **Add Account** button (`PlusIcon`). Holds three pieces of state: form dialog open, account being edited (or `null` for create), account pending deletion.

### F2. Table (`account-table.tsx`)

Wrapped in `DataState` for the accounts query. Container: `overflow-hidden rounded-lg border border-border bg-card`, same as Members.

| Column          | Content                                                                                                                           | Notes                                                                                                                                                       |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account         | `account_name`, `font-medium`                                                                                                     | On mobile the owner is shown as muted text under the name                                                                                                   |
| Type            | `Badge variant="outline"` with a type icon (`Banknote` Cash, `Landmark` Bank, `Smartphone` Mobile Wallet) and the exact enum text | Icon is decorative (`aria-hidden`)                                                                                                                          |
| Owner           | Member's `full_name`, or **"Household (shared)"** when `owner_member_id` is null                                                  | Hidden below `sm` (shown under the name instead). Name resolved via `useMembers().byId`; skeleton while members load; "Unknown member" if the id is missing |
| Opening Balance | `<Money value={opening_balance}>`                                                                                                 | Right-aligned, `tabular-nums`, muted, hidden below `md`                                                                                                     |
| Balance         | `<Money value={balance}>`                                                                                                         | Right-aligned, `tabular-nums`, `font-medium`. Current balance, shown exactly as the API returns it                                                          |
| Actions         | Edit (`Pencil`) and Delete (`Trash2`) ghost buttons                                                                               | Labels hidden on mobile; each has `aria-label` including the account name. Delete uses `text-destructive`                                                   |

Rows are sorted by `account_id` ascending for display only, because `GET /accounts` has no `ORDER BY` and PostgreSQL returns an edited row last. No filtering, pagination or totals row (no browser arithmetic).

### F3. States

| State   | Rendering                                                                                                                                         |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading | `LoadingState rows={5}` (Skeleton)                                                                                                                |
| Error   | `ErrorState` message from `ApiError` with **Retry** (`refetch`)                                                                                   |
| Empty   | Title **"No accounts yet"**, description **"Add your cash, bank and mobile wallet accounts to start tracking balances."**, **Add Account** button |

### F4. Responsive

Desktop: all six columns. Tablet (`sm`): Opening Balance hidden. Mobile (`<sm`): Account (with owner underneath), Type, Balance, Actions; the table container scrolls horizontally if still too narrow. Dialogs use `w-full max-w-[calc(100%-2rem)] sm:max-w-md max-h-[90vh] overflow-y-auto`.

## G. Create Account Form (`account-form-dialog.tsx`, create mode)

Dialog title **Add Account**; description "Register a cash, bank or mobile wallet account. The opening balance cannot be changed later."

| Field                               | Control                                                                                                  | Validation (zod, mirrors backend)                                                                                                                                              | Sent as                             |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- |
| Account Name (`account_name`)       | `Input`                                                                                                  | Trimmed, required, max 100 ("Account name is required" / "Account name must be at most 100 characters")                                                                        | string                              |
| Account Type (`account_type`)       | `Select`, placeholder "Select account type"                                                              | Required, one of `Cash`, `Bank`, `Mobile Wallet`                                                                                                                               | enum string                         |
| Account Owner (`owner_member_id`)   | `Select` with first option **"No owner (household shared)"** (sentinel value `none`) then active members | Optional                                                                                                                                                                       | `number` id, or `null` for no owner |
| Opening Balance (`opening_balance`) | Text `Input`, `inputMode="decimal"`, placeholder `0.00`                                                  | Optional. When filled it must match `^\d{1,10}(\.\d{1,2})?$` (`NUMERIC(12,2)`, no minus sign so never negative). Message: "Enter a valid amount (up to 10 digits, 2 decimals)" | string; empty becomes `"0.00"`      |

Rules:

- Field names equal backend field names so 422 `fieldErrors` map directly.
- The money value is kept and sent as a string. No `Number()`, no rounding, no arithmetic.
- Owner options exclude inactive members (same rule as the other new-record forms).
- Submit button: **Add account**, disabled while pending, label "Adding..." with spinner.

## H. Edit Account Form (same dialog, edit mode)

Dialog title **Edit Account**. Pre-filled from the selected row.

- Editable: Account Name, Account Type, Account Owner (same controls and validation as G).
- Not editable and not rendered as inputs: account ID, opening balance, current balance. A read-only line shows the current balance via `<Money>` with the note "Balance changes only through income, expenses, bill payments and savings contributions."
- The Owner options are active members plus the account's current owner even if that member is now inactive, so the existing value always displays. Choosing "No owner" sends `owner_member_id: null`.
- PATCH body contains only `account_name`, `account_type`, `owner_member_id` (PATCH requires at least one field and rejects unknown fields, so no balance keys are ever sent).
- Submit button: **Save changes**.

## I. Delete Behaviour (`account-delete-dialog.tsx`)

- Delete button on each row opens a confirmation `Dialog`: title **"Delete account?"**, description naming the account and stating it cannot be undone.
- Buttons: **Cancel**, and destructive **Delete account** (disabled while pending, "Deleting...").
- Database behaviour: `income.account_id`, `expense.account_id` and `savings_contribution.account_id` reference `account` with `ON DELETE RESTRICT`. Deleting a referenced account violates the foreign key and the backend returns **409** with `detail` "Cannot delete record because dependent records exist".
- On success (204): toast "Account deleted.", close the dialog, accounts list refetched.
- On any error (409 included): the dialog **stays open**, a destructive `Alert` inside it shows the backend message, and for 409 adds "Income, expense or savings records still use this account." A `toast.error` also fires. The UI never assumes the delete succeeded and never removes the row optimistically.

## J. State Management and Validation

**Queries.** `useAccounts()` → `GET /accounts` under `queryKeys.accounts`. `useMembers()` → `GET /members` under `queryKeys.members`. Both are already cached app-wide, so the Expenses, Income, Bills and Savings forms and the dashboard Accounts card pick up changes automatically after invalidation.

**Mutations** (added to `hooks/use-accounts.ts`):

| Hook                 | Call                                                  | On success                    |
| -------------------- | ----------------------------------------------------- | ----------------------------- |
| `useCreateAccount()` | `apiPost<Account>("/accounts", AccountCreate)`        | invalidate accounts + reports |
| `useUpdateAccount()` | `apiPatch<Account>(`/accounts/${id}`, AccountUpdate)` | invalidate accounts + reports |
| `useDeleteAccount()` | `apiDelete(`/accounts/${id}`)`                        | invalidate accounts + reports |

`reports` is invalidated because the account-balances report shows names, types and owners. The mutation's `onSuccess` returns the invalidation promise so the table is refreshed before the dialog closes. Toasts are shown by the components, not the hooks (as in Members).

**Errors** (form dialog, `ApiError`):

1. 422 with `fieldErrors`: for each key that is a form field, `setError(field, msg)`.
2. 409 on create/update: `account.account_name` is the only UNIQUE column, so show "An account with this name already exists." on the Account Name field.
3. Any other error (404 owner not found, network status 0): root `Alert` inside the dialog and a `toast.error`.
4. The dialog stays open on every error. Client-side zod is for UX only; the database remains the authority (UNIQUE name, CHECK balance >= 0, CHECK account type, FK owner).

## K. Backend Gaps

None blocking. All five account endpoints and `GET /members` exist and match the generated types. Observations, not changed:

1. A duplicate account name returns the generic 409 "The record conflicts with an existing record or database constraint". The UI maps it to the name field because only `account_name` is UNIQUE.
2. `GET /accounts` returns every account with no `ORDER BY`, pagination or filter. The UI sorts by `account_id`; fine at household scale.
3. `AccountUpdate` does not check that the new owner is active; the UI only offers active members (plus the current owner).
4. `AccountCreate.opening_balance` is typed `number | string` in `api.d.ts`; the UI always sends a string.
5. `components/dashboard/accounts-card.tsx` says "Add accounts in Settings to see balances." That text is stale (accounts live at `/accounts`). Left unchanged because this slice must not edit other pages.

## L. Out of Scope

- Deposits, withdrawals or manual balance adjustments from the Accounts page.
- Transfers between accounts, transaction history, bank API integration, multi-currency.
- Editing opening balance or current balance.
- Authentication, roles, route guards.
- Dashboard or report changes, summary totals, charts.
- New backend endpoints, schema or migration changes.

Income, expenses, bill payments and savings contributions change balances through their existing backend transactions (one `UPDATE account SET balance = balance ± :amount` in the same database transaction as the row).

## M. Done When

- [ ] `npm run lint` and `npm run build` pass.
- [ ] `/accounts` opens from the sidebar ("Accounts" highlighted) inside the normal dashboard layout.
- [ ] Accounts load from the real backend; Skeleton shows while loading; Retry works after stopping the backend; empty state shows with an Add Account button.
- [ ] Table shows name, type badge, owner (or "Household (shared)"), opening balance and current balance as `Rs. 25,000.00`.
- [ ] Cash, Bank and Mobile Wallet can each be created.
- [ ] An account can be created with no owner and with an owner; an empty opening balance creates `Rs. 0.00`.
- [ ] A new account's current balance equals its opening balance.
- [ ] Invalid input is rejected: empty or over-100-char name, missing type, `-5`, `abc`, `1.234`, 11+ integer digits.
- [ ] A duplicate name shows an inline error and the dialog stays open.
- [ ] Edit changes name, type and owner (including clearing the owner) and the table updates without a reload.
- [ ] The edit dialog has no inputs for balance or opening balance.
- [ ] Deleting an unused account shows a confirmation, then removes it and toasts.
- [ ] Deleting an account used by income, expenses or savings shows the 409 message and keeps the row.
- [ ] Submit and delete buttons are disabled while their requests are pending.
- [ ] Mobile width: table readable, dialogs fit, actions reachable.
- [ ] Members page, Settings page and other forms behave as before; no files outside this slice's list changed.
