# 08a — Members Management

Read `00_frontend_overview.md` and `frontend_design_theme.md` first. Follow the patterns of existing CRUD pages (e.g., Expenses, Income).

## Goal

Build a standalone `/members` page to list, create, and update family members, integrating with the existing API and TanStack Query setup.

## Route

`/members`

## Endpoints used

- `GET /members` → `MemberRead[]`
- `POST /members` → `MemberCreate` → `MemberRead` (201)
- `PATCH /members/{member_id}` → `MemberUpdate` → `MemberRead`

## Types

- `MemberRead`, `MemberCreate`, `MemberUpdate`, `MemberRole` from `src/types/api.d.ts`.
- `MemberRole` is `"Admin" | "Earning Member" | "Dependent"`.

## Pre-implementation verification (required before coding)

Before writing any form or error-handling code, the implementer must inspect these files and derive rules from them rather than assuming values:

1. **Backend constraints**: Read `backend/src/models/schemas.py` (the `MemberCreate`, `MemberUpdate` Pydantic models) and the generated types in `frontend/src/types/api.d.ts`. Derive zod validation rules from the actual constraints (required fields, string length, email format, role enum values, date format). Do not hardcode assumptions like "minimum 2 characters for full_name" or "minimum 6 for password" — use what the backend actually enforces. Client-side validation supplements but does not replace backend validation.
2. **Error response structure**: Inspect `frontend/src/lib/api.ts` (the `ApiError` class and how it parses `detail` strings vs. 422 arrays) and test the backend endpoints via `/docs` to see the actual shape of error responses (e.g., duplicate-email 409, validation 422). Map field-level errors only when the backend's response key matches a form field; otherwise show a general toast.
3. **Existing member selectors**: Inspect the form dialogs in `frontend/src/components/expenses/`, `income/`, `bills/`, `savings/`, and `budgets/` to find every place that renders a member `<Select>`. Note how each form currently calls `useMembers()` and maps `data` to options.

## UI

1. **`app/(dashboard)/members/page.tsx`**: Server component rendering only `<MembersView />`.
2. **`components/members/members-view.tsx`**: Client component. Renders `PageHeader` (title: "Members", description: "Manage family members and their roles.") and `MemberTable` with an "Add Member" button.
3. **`components/members/member-table.tsx`**: shadcn `Table`. Columns: Full Name, Email, Role, Date of Birth, Status (Active/Inactive `Badge`), Actions (Edit button). Wraps data in `DataState` for loading, error, and empty states.
4. **`components/members/member-form-dialog.tsx`**: shadcn `Dialog` + `Form` (react-hook-form + zod).
   - **Create mode**: fields from `MemberCreate` — `full_name`, `email`, `password`, `role`, optional `date_of_birth`.
   - **Update mode**: fields from `MemberUpdate` — `full_name`, `email`, `role`, `date_of_birth`, `is_active`. **No password field** (backend does not support password updates).
   - Zod schema must mirror the constraints discovered in the pre-implementation verification step.

## Behaviour

- **List**: Uses existing `useMembers()` hook. Shows all members (active and inactive).
- **Create**: `useMutation` with `apiPost<MemberRead>("/members", data)`. On success: `queryClient.invalidateQueries({ queryKey: queryKeys.members })`, close dialog, toast "Member created".
- **Update**: `useMutation` with `apiPatch<MemberRead>(`/members/${id}`, data)`. On success: invalidate, close dialog, toast "Member updated".
- **Error handling**: Catch `ApiError`. Inspect `error.fieldErrors` (populated from 422 array details by `api.ts`). For each key in `fieldErrors`, if a matching form field exists, call `setError(fieldName, { message })`. Otherwise, show a general sonner toast with `getErrorMessage(error)`. Do not assume specific keys like `email` will always be present — verify by testing the backend.
- **Status display**: Inactive members show a muted "Inactive" `Badge`. They remain in the list so historical records keep resolving their names via `useMembers().byId`.

## Cross-cutting: inactive members in other forms

When a member is deactivated, they must not be selectable in new-record forms elsewhere. The implementer must:

1. Locate every member `<Select>` in `frontend/src/components/{expenses,income,bills,savings,budgets}/*-form-dialog.tsx`.
2. In each selector, filter the options to `members.filter(m => m.is_active)` before mapping to `<SelectItem>`.
3. Do NOT change how historical records resolve member names — those continue to use `useMembers().byId.get(row.member_id)`, which must keep returning inactive members so past transactions still display a name.
4. Because `useMembers()` is reused (same `queryKeys.members`), the deactivation performed on `/members` will automatically propagate to every form and table that depends on it after invalidation.

## Backend gaps

None. Endpoints and schemas are complete.

## Out of scope

- Deleting members (backend enforces deactivation via `PATCH { is_active: false }`).
- Password changes after creation (backend does not support it).
- Authentication, JWT, route guards, or hiding pages by role.
- Modifying the Settings page or adding a Members tab there.
- Accounts management (handled in `08b_accounts.md`).

## Edits to other docs

1. **`00_frontend_overview.md`**:
   - Add `/members` to the Pages table as a top-level route.
   - Add "Members" to the sidebar order list.
   - Add `08a_members.md` to the build order.
2. **`components/layout/app-sidebar.tsx`**: Add `{ title: "Members", url: "/members", icon: Users }` to the `navigation` array (import `Users` from `lucide-react`).

## Done when

- [ ] `npm run lint` and `npm run build` pass.
- [ ] `/members` is accessible from the sidebar and renders correctly within the dashboard layout.
- [ ] Members list loads correctly, showing loading, empty, and error states.
- [ ] A member can be created successfully; invalid form values are rejected by client-side zod that matches backend constraints.
- [ ] Duplicate email and other backend errors display useful messages (field-level when mappable, general toast otherwise).
- [ ] A newly created member appears without a page reload.
- [ ] Existing members can be updated, including toggling active/inactive status.
- [ ] Active/inactive status is displayed correctly in the table.
- [ ] After deactivation, the member is no longer selectable in Expenses, Income, Bills, Savings, or Budgets forms, but their name still appears on past transactions.
- [ ] Settings page remains completely unaffected.
