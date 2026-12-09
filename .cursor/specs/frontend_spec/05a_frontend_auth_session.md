# Frontend Spec 05a: Auth Session, API Client, Login and Signup

Read root `AGENTS.md`, `frontend/AGENTS.md`, `frontend_design_theme.md`. This repo uses **Next.js 16** with `cacheComponents: true`: before writing code read the relevant guide in `frontend/node_modules/next/dist/docs/` (routing, `useSearchParams` + Suspense, client components). Do not use `middleware.ts` or `proxy.ts`: the token lives in the browser, so the server cannot check it.

**Prerequisites**: backend specs 04a and 04b implemented and green; backend running on `http://localhost:8000`.
**Next**: `05b_roles_and_members_ui.md`. Do not start it here.
**Replaces** Phase 4 of `.cursor/specs/auth/auth_and_multitenancy.md` (its paths `frontend/app/...` and `Header.tsx` are wrong for this repo).
**Rules**: follow existing patterns (react-hook-form + zod, shadcn, sonner, TanStack Query, `ApiError`). No new libraries. Do not edit `components/ui/`. Plan briefly, work step by step, run `npm run lint` and `npm run build` after each step. Report changed files, checks run, open issues.

## 1. Scope

In: token storage, `lib/api.ts` auth support, session provider and `useAuth`, route guard for the dashboard group, real login and signup forms, header user menu, logout, 401 handling, regenerated API types.
Out: role-based hiding and member management (05b), refresh tokens, password reset or change, cookies or server-side sessions, social login, "remember me", any backend change.

## 2. Backend contract (from specs 04a/04b; confirm in `/openapi.json`)

| Call                | Body                                            | Success             | Errors                               |
| ------------------- | ----------------------------------------------- | ------------------- | ------------------------------------ |
| `POST /auth/signup` | `{full_name, email, password, household_name?}` | 201 `TokenResponse` | 409 email exists, 422                |
| `POST /auth/login`  | `{email, password}`                             | 200 `TokenResponse` | 401 `Invalid email or password`, 422 |
| `GET /auth/me`      | none                                            | 200 `AuthUser`      | 401                                  |

`TokenResponse = {access_token, token_type: "bearer", expires_in (seconds), user: AuthUser}`.
`AuthUser = {user_id, member_id, household_id, household_name, full_name, email, role}`.
Every other endpoint needs `Authorization: Bearer <token>`: 401 = not logged in or expired, 403 = role not allowed. Signup constraints: full name 1-100, password 8-128, household name 1-100 optional, email at most 254.

## 3. Decisions (explain in the viva)

| Decision                                                                                | Reason                                                                                                                                                                   |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Token in `localStorage` (try/catch around every access) plus an in-memory copy          | Backend is Bearer-only on a separate origin; simplest for the course. Known trade-off: readable by injected scripts (XSS); a production app would use an httpOnly cookie |
| Store only `{access_token, expires_at}`; never the password; user comes from `/auth/me` | Role and household can change; the server is the authority                                                                                                               |
| Guard is client-side (`AuthGuard`)                                                      | Required by localStorage; the real protection is the backend 401/403/404                                                                                                 |
| `queryClient.clear()` on login, logout and 401                                          | Prevents the previous user's cached household data showing for the next user                                                                                             |
| `?next=` redirect only if it is a same-site relative path                               | Prevents open-redirect abuse                                                                                                                                             |

## 4. Files

```
src/lib/auth-storage.ts                 get/set/clear token, subscribe (storage event)
src/lib/api.ts                          (edit) auth header, skipAuth, 401 handler
src/components/auth/auth-provider.tsx   session state + useAuth
src/components/auth/auth-guard.tsx      AuthGuard (private) and GuestOnly (login/signup)
src/components/auth/account-page.tsx    (rewrite) real forms
src/components/auth/user-menu.tsx       header dropdown
src/hooks/use-auth-actions.ts           useLogin, useSignup (mutations)
src/app/providers.tsx                   (edit) mount AuthProvider
src/app/(dashboard)/layout.tsx          (edit) wrap with AuthGuard
src/app/login/page.tsx, signup/page.tsx (edit) wrap with GuestOnly + Suspense
src/components/layout/app-header.tsx, app-sidebar.tsx   (edit)
src/types/index.ts, src/types/api.d.ts  (edit / regenerate)
```

## 5. Steps

### Step 1: Types

With the backend running: `npm run gen:api`. Then add aliases in `types/index.ts`: `AuthUser`, `TokenResponse`, `SignupRequest`, `LoginRequest`. The old `MemberRead.email` and `MemberCreate.email/password` disappear after regeneration; expect type errors in `members/` and fix **only** what stops the build with the smallest edit (05b rewrites those files properly).

### Step 2: `lib/auth-storage.ts`

```ts
const KEY = "famledger.session";
type Stored = { access_token: string; expires_at: number }; // epoch ms
let memory: Stored | null | undefined; // undefined = not read yet
export function readSession(): Stored | null; // reads localStorage once; drops it if expires_at <= Date.now()
export function writeSession(token: string, expiresInSeconds: number): void;
export function clearSession(): void;
export function getToken(): string | null;
export function subscribeSession(cb: () => void): () => void; // notifies on write/clear and on window "storage" events for KEY
```

All storage access inside try/catch (private mode, SSR). Nothing here may run during render on the server.

### Step 3: `lib/api.ts`

- `request()` adds `Authorization: Bearer <token>` when `getToken()` returns one, and `Content-Type` as today. Add an option `{ skipAuth?: boolean }` (exposed as an optional last argument of `apiPost`) used by login and signup so no header is sent.
- On `response.status === 401` and not `skipAuth`: call `clearSession()`, call the registered handler, then throw `ApiError(message, 401)` as before.
- Export `setUnauthorizedHandler(fn: () => void)` (module variable). The provider registers it; `api.ts` does not import React or the router.
- Keep `ApiError`, `getErrorMessage`, field-error mapping unchanged. Network errors keep their message.
- Add `export const authApi = { login, signup, me }` thin wrappers (typed with the aliases), all HTTP stays in this file.

### Step 4: `components/auth/auth-provider.tsx` (client)

`useAuth()` returns:

```ts
{ status: "loading" | "authenticated" | "unauthenticated",
  user: AuthUser | null, role: MemberRole | null,
  login(res: TokenResponse): void,   // writeSession + cache user + clear other cache
  logout(opts?: { expired?: boolean }): void }
```

- Token via `useSyncExternalStore(subscribeSession, getToken, () => null)`. Until `useMounted()` is true, status is `"loading"` (avoids hydration mismatch).
- No token -> `"unauthenticated"`. Token -> `useQuery({ queryKey: queryKeys.me, queryFn: authApi.me, retry: false, staleTime: 5 * 60_000 })`; pending -> `"loading"`, success -> `"authenticated"`, 401 -> unauthenticated (the api handler already cleared the token). Other errors (network): show an error state with Retry, do not log out.
- Add `me: ["auth", "me"] as const` to `queryKeys`.
- `login(res)`: `queryClient.clear()`, `writeSession(res.access_token, res.expires_in)`, `queryClient.setQueryData(queryKeys.me, res.user)`.
- `logout()`: `clearSession()`, `queryClient.clear()`, `router.replace("/login")`; toast "You have been logged out." or, when `expired`, "Your session expired. Please log in again."
- Registered unauthorized handler: `logout({ expired: true })` once per burst (guard with a ref so several parallel 401s do not toast repeatedly).
- Mount `AuthProvider` inside `QueryClientProvider` in `providers.tsx`. Remember `providers.tsx` retry rule already skips 4xx.

### Step 5: Guards (`auth-guard.tsx`)

- `AuthGuard`: loading -> full-page `Skeleton` layout (no flash of dashboard); unauthenticated -> `router.replace("/login?next=" + encodeURIComponent(pathname))` and render the skeleton meanwhile; authenticated -> children. Wrap `DashboardShell` in `(dashboard)/layout.tsx` (the layout stays a server component).
- `GuestOnly`: authenticated -> `router.replace(safeNext ?? "/dashboard")`; otherwise children. Used on `/login` and `/signup`.
- `safeNext(value)`: accept only strings starting with `/` and not `//` or `/\`; otherwise `null`.
- `useSearchParams` for `next` lives in a client component wrapped in `<Suspense>` (required with cacheComponents).

### Step 6: Login and signup forms (rewrite `account-page.tsx`)

Keep the existing layout, logo, headings, show/hide password button and the link between the two pages. Remove: the "Account access is coming soon" alert, `disabled` on the submit button, the `preventDefault` stub, and the "Open dashboard without signing in" block.

- Forms: react-hook-form + zod, same field styling as `member-form-dialog.tsx` (`Label`, `Input`, `aria-invalid`, `text-xs text-destructive`).
- **Login** schema: `email` trim, required, valid, max 254; `password` required (no length rule, the server decides).
- **Signup** schema: `full_name` trim 1-100; `email` as above; `password` 8-128; `household_name` optional trim 1-100 (label "Household name (optional)", placeholder "e.g. Khan Family"); omit it from the body when empty.
- Submit: `useLogin` / `useSignup` mutations (`hooks/use-auth-actions.ts`) call `authApi.*` with `skipAuth`, then `auth.login(res)`, toast "Welcome back, <first name>." / "Your household is ready.", then `router.replace(safeNext ?? "/dashboard")`.
- Button shows pending text ("Logging in...", "Creating account...") and is disabled while pending. Inputs get `autoComplete` (`email`, `current-password`, `new-password`, `name`).
- Errors: login 401 -> an `Alert variant="destructive"` above the form with the server message (no toast, no field highlighting, so we do not hint which field was wrong). Signup 409 -> field error on `email` ("An account with this email already exists"). 422 -> `error.fieldErrors` onto matching fields, else toast. Network error -> `getErrorMessage`.
- Signup page shows a visible `Alert`: "Demo environment: do not enter real financial data. All data is fabricated." Login page shows no such alert.
- Never log or `console.*` the form values, token or response.

### Step 7: Header user menu and sidebar

- `shadcn add dropdown-menu` (use the shadcn skill/MCP; no other new components).
- `app-header.tsx` becomes a client component. Right side: `UserMenu`: a round button with the user's initials (plain `div`, no avatar library) opening a `DropdownMenu` with: full name, email, `Badge` with the role, household name, a separator, "Settings" (link) and "Log out" (calls `logout()`). While `status === "loading"` render a small `Skeleton` circle.
- `app-sidebar.tsx` footer (currently an empty paragraph, hidden when collapsed): show `household_name`.
- Mobile: user menu stays visible next to the sidebar trigger.

### Step 8: Cross-tab and expiry behaviour

- Logging out in one tab logs out the others (the `storage` event listener in `subscribeSession` triggers the unauthenticated state and the redirect).
- A token past `expires_at` at page load is treated as no token (Step 2). No background timers.

## 6. Acceptance (manual; the frontend has no test runner and none may be added)

- `npm run lint` and `npm run build` pass; `rg "fetch\(" src` shows it only in `lib/api.ts`; `rg "console\." src/components/auth src/lib` is empty.
- Open `/dashboard` logged out -> lands on `/login?next=%2Fdashboard`; after login returns to `/dashboard`.
- Wrong password -> inline alert "Invalid email or password"; unknown email shows the same text.
- Signup with a new email -> logged in, header shows the new name, role Admin, household name; reusing the email -> inline email error.
- `/login?next=https://evil.example` and `?next=//evil.example` -> after login go to `/dashboard`.
- Refresh the page while logged in -> stays logged in, no flash of dashboard content when logged out.
- Log out -> redirected to `/login`; Back button does not show cached household data; logging in as another user shows only that user's data (cache cleared).
- Delete `famledger.session` in DevTools and click any nav link -> redirected to login. Edit the stored token to junk -> 401 -> toast "Your session expired" -> login (exactly one toast).
- Two browser tabs: log out in one, the other leaves the dashboard.
- Stop the backend -> forms show the "Cannot reach the backend" message, not a crash or a logout.
- Seeded Admin `ayesha@example.com` / `Demo@12345` can log in.

## 7. Report

List changed files, the output of lint and build, any generated-type fallout you fixed in `members/`, and anything in section 6 you could not verify.
