# 08c — Categories Management

Read `00_frontend_overview.md` and `frontend_design_theme.md` first. Follow the patterns of existing CRUD pages (e.g., Members `08a`, Accounts `08b`).

## Goal

Build a standalone `/categories` page to list, create, and manage expense-type categories (rename, activate/deactivate), and add a quick-create category action to the Add Expense dialog.

## Route

`/categories`

## Endpoints used (Backend slice, built first)

- `GET /categories?category_type=Expense&active_only=false` → `CategoryRead[]` (List all expense categories, including inactive)
- `GET /categories?category_type=Expense&active_only=true` → `CategoryRead[]` (List only active expense categories, for the Add Expense form)
- `POST /categories` → `CategoryCreate` → `CategoryRead` (201)
- `PATCH /categories/{category_id}` → `CategoryUpdate` (accepts `category_name` and `is_active`) → `CategoryRead`

## Types

- `CategoryRead`, `CategoryCreate`, `CategoryUpdate` from `src/types/api.d.ts`.
- Shape: `category_id: number`, `category_name: string`, `category_type: "Expense" | "Income"`, `is_active: boolean`.

## Pre-implementation verification (required before coding)

1. **Backend constraints**: Inspect `backend/src/models/schemas.py` and the generated `frontend/src/types/api.d.ts` to confirm `category_name` max length (50 chars) and that `is_active` is a boolean. Regenerate types after the backend slice lands.
2. **Error response structure**: Verify the backend returns a 409 with a clear `detail` string when deactivating a category used by an active bill, or when a duplicate name is created.
3. **Existing hooks**: Inspect `frontend/src/hooks/use-categories.ts`. Note that `expenseCategories` currently filters by `category_type === "Expense"`. We will add `activeExpenseCategories` filtering by `category_type === "Expense" && is_active`. `byId` must remain built from ALL categories so historical expenses still resolve their names.

## UI

1. **`app/(dashboard)/categories/page.tsx`**: Server component rendering only `<CategoriesView />`.
2. **`components/categories/categories-view.tsx`**: Client component. Renders `PageHeader` (title: "Categories", description: "Manage expense categories. Deactivate categories instead of deleting them to preserve historical records.") and `CategoryTable` with an "Add Category" button.
3. **`components/categories/category-table.tsx`**: shadcn `Table`. Columns: Category Name, Status (Active/Inactive `Badge`), Actions (Edit button, Activate/Deactivate toggle button). Wraps data in `DataState` for loading, error, and empty states. **No delete button**.
4. **`components/categories/category-form-dialog.tsx`**: shadcn `Dialog` + `Form` (react-hook-form + zod).
   - **Create mode**: field `category_name` (string, 1-50 chars, trimmed).
   - **Edit mode**: field `category_name` (string, 1-50 chars, trimmed).
   - Zod schema mirrors backend constraints. Client-side validation is for UX only; the database is the authority.
5. **`components/expenses/expense-form-dialog.tsx` (modification)**:
   - The Category `Select` dropdown will include a sentinel option at the bottom: `<SelectItem value="create_new">+ Create new category</SelectItem>`.
   - Intercept this sentinel value in `onValueChange`. If selected, open a small, nested `Dialog` for quick category creation.
   - The parent dialog stays mounted so `react-hook-form` values are preserved.
   - On successful quick-creation, write the returned category into the query cache with `queryClient.setQueryData` before calling `setValue("category_id", newId)`.
   - On failure, keep form values and show the error in a toast or inline.

## Behaviour

- **List**: Uses `useCategories()` with params `{ category_type: "Expense", active_only: false }`. Shows all expense categories.
- **Create**: `useMutation` with `apiPost<CategoryRead>("/categories", data)`. On success: `queryClient.invalidateQueries({ queryKey: queryKeys.categories })`, close dialog, toast "Category created".
- **Update (Rename)**: `useMutation` with `apiPatch<CategoryRead>(`/categories/${id}`, { category_name: newName })`. On success: invalidate, close dialog, toast "Category updated".
- **Toggle Active/Inactive**: `useMutation` with `apiPatch<CategoryRead>(`/categories/${id}`, { is_active: !currentStatus })`. On success: invalidate, toast "Category activated/deactivated".
- **Error handling**: Catch `ApiError`. If 409 on deactivation, show the backend `detail` message in a sonner toast (e.g., "Cannot deactivate: an active bill uses this category"). If 409 on create/update (duplicate name), show inline form error.
- **Status display**: Inactive categories show a muted "Inactive" `Badge`. They remain in the list and in `byId` so historical records keep resolving their names.

## Cross-cutting: active categories in Add Expense form

1. Modify `useCategories` to export `activeExpenseCategories` (filtered by `category_type === "Expense" && is_active`). Do not change the existing `expenseCategories` export.
2. In `expense-form-dialog.tsx`, map `activeExpenseCategories` to `<SelectItem>` options.
3. Add the sentinel `<SelectItem value="create_new">+ Create new category</SelectItem>` at the bottom of the `SelectContent`.
4. In the `Select`'s `onValueChange`, if `val === "create_new"`, open the quick-create dialog. Do not call `field.onChange("create_new")`.
5. Quick-create dialog uses `apiPost`. On success, `queryClient.setQueryData(queryKeys.categories, (old) => [...(old ?? []), newCategory])`, then `setValue("category_id", newCategory.category_id)`, then close the quick-create dialog.

## Backend gaps

None, assuming the backend slice (migration 007, `is_active` column, PATCH accepting `category_name` and `is_active`, GET query params `category_type` and `active_only`, clear 409 messages) is completed first. Regenerate `src/types/api.d.ts` after it lands.

## Out of scope

- Income categories and income sources.
- Subcategories, icons, colors, budgets, or description fields for categories.
- Deleting categories (backend enforces deactivation; no delete button in UI).
- Authentication, JWT, route guards, or hiding pages by role. **Known limitation**: No auth exists in the backend, so do not build role-based hiding or fake login.

## Edits to other docs

1. **`00_frontend_overview.md`**:
   - Add `/categories` to the Pages table as a top-level route.
   - Add "Categories" to the sidebar order list (next to Members and Accounts).
   - Add `08c_categories.md` to the build order.
2. **`components/layout/app-sidebar.tsx`**: Add `{ title: "Categories", url: "/categories", icon: Tags }` to the `navigation` array (import `Tags` from `lucide-react`).
3. **`frontend/src/hooks/use-categories.ts`**: Add `activeExpenseCategories` useMemo.

## Conflicts and assumptions

- The prompt specifies a "small dialog" for quick creation inside the Add Expense form. I assume this will be implemented as a separate state-driven dialog component rendered within or alongside the parent dialog, ensuring the parent remains mounted and `react-hook-form` state is preserved.
- The prompt states "Do not change the existing expenseCategories in useCategories". I have explicitly added `activeExpenseCategories` as a new export to satisfy the Add Expense form requirement without breaking existing consumers of `expenseCategories`.

## Done when

- [ ] `npm run lint` and `npm run build` pass.
- [ ] `/categories` is accessible from the sidebar and renders correctly within the dashboard layout.
- [ ] Categories list loads correctly, showing loading (Skeleton), empty, and error states.
- [ ] A category can be created successfully; invalid form values (empty, >50 chars) are rejected by client-side zod.
- [ ] Duplicate category names display a useful error message (field-level or general toast) and the dialog stays open.
- [ ] A newly created category appears without a page reload.
- [ ] Existing categories can be renamed.
- [ ] Categories can be deactivated and reactivated.
- [ ] Deactivating a category used by an active bill shows the backend 409 detail message in a toast and keeps the category active.
- [ ] Inactive categories are hidden from the Add Expense category dropdown.
- [ ] Old expenses still display deactivated category names correctly (via `byId`).
- [ ] The "Create new category" sentinel in the Add Expense form opens a quick-create dialog.
- [ ] Quick-creation preserves parent form values, updates the query cache, and auto-selects the new category.
- [ ] Settings page and other unrelated components remain completely unaffected.

## Manual Test Script

1. Start backend (`uv run fastapi dev main.py`) and frontend (`npm run dev`).
2. Navigate to `/categories`. Verify loading skeleton appears briefly, then the table renders.
3. Click "Add Category". Enter "Groceries Test" (valid). Verify success toast and new row appears.
4. Click "Add Category". Enter "Groceries Test" again. Verify duplicate error (409) and dialog stays open.
5. Click "Add Category". Enter a name > 50 characters. Verify client-side zod error.
6. Click the Activate/Deactivate toggle on "Groceries Test". Verify it changes to "Inactive" badge and a success toast appears.
7. Navigate to `/expenses` and click "Add Expense". Open the Category dropdown. Verify "Groceries Test" is NOT in the list.
8. In the same Category dropdown, scroll to the bottom and select "+ Create new category".
9. Verify the parent Add Expense dialog stays open and a new small dialog appears.
10. In the small dialog, enter "Quick Test Category" and submit.
11. Verify the small dialog closes, the parent dialog's Category dropdown now has "Quick Test Category" selected, and the form values (member, account, amount) are preserved.
12. Navigate back to `/categories`. Verify "Quick Test Category" is listed as Active.
13. Attempt to deactivate a category that is known to be used by an active bill (seed data). Verify the 409 toast appears with the backend detail message, and the category remains Active.
14. Run `npm run lint` and `npm run build` to confirm no regressions.
