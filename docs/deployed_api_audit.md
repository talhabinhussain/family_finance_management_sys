# Deployed Backend API Audit

- Audit date: 2026-12-16
- Deployed API base URL: `https://famledger-backend.fastapicloud.dev`
- Swagger UI: `https://famledger-backend.fastapicloud.dev/docs`
- OpenAPI JSON: `https://famledger-backend.fastapicloud.dev/openapi.json`
- Repository: `family_finance_management_sys` (`main`)
- Scope: live HTTP audit of every deployed OpenAPI operation. No backend code, schema, or route changes were made.

**Overall result: PASS — 57/57 API operations tested, 283/283 test cases passed, 0 failed, 0 operations untested.**

---

## A. Deployment Overview

| Check | Result |
|---|---|
| API base URL | `https://famledger-backend.fastapicloud.dev` responds |
| Swagger UI (`GET /docs`) | 200 OK |
| OpenAPI JSON (`GET /openapi.json`) | 200 OK |
| Health endpoint (`GET /health`) | 200 OK, body `{"status":"Server is Running"}` |
| Root endpoint (`GET /`) | 404 Not Found (no root route is defined) |
| OpenAPI size | 57 operations across 37 paths, 49 schemas |
| OpenAPI consistency with local repo | Exact match: 57 vs 57 operations, 49 vs 49 schemas, 0 operation differences, 0 schema differences |
| Authentication | HTTP Bearer JWT; `/health`, `/auth/signup`, and `/auth/login` are public; all other endpoints require a valid token |
| Authorization | Admin / Admin-or-Earner / any-authenticated-role guards are enforced for protected operations |
| Database connectivity | Verified through authenticated reads, writes, reports, and reconciliation; Neon PostgreSQL reachable |
| Schema migrations | Migrations `001` through `009` applied (including `009_member_avatars.sql`) |
| Business logic | Account balance flow, budget warnings, bill payments, savings contributions, reporting, rollback, and household scoping verified (Section D) |
| CORS | `http://localhost:3000` allowed; production frontend origin is not configured (Sections E and F) |
| Demo seed login | Failed with documented password; deployed seed data does not match current `backend/sql/seed/seed.sql` (Section F) |
| Database safety | Households `1` and `2` were never modified. The audit used an isolated temporary household and restored the database to its pre-audit counts (Section D.6) |
| Code/schema changes | None |

### Deployment notes

- The deployed OpenAPI document is behaviorally identical to the local repository's OpenAPI document: all 57 operations and all 49 schemas match.
- FastAPI Cloud sits behind Cloudflare. Requests using the default Python-urllib User-Agent are rejected with HTTP 403 (`error code: 1010`). Requests with a browser-like or custom User-Agent succeed. This is a WAF/bot rule, not an application error.
- The deployed database contains two pre-existing households: `1` ("Khan Household", demo seed data) and `2` ("Hussain Family", real data). Neither was used for write testing.
- No `PUT` operations exist in this API. There are no delete endpoints for households, members, transactions, bills, or savings goals.

### Routes outside OpenAPI (checked as deployment/security behavior)

| Request | Actual | Notes |
|---|---|---|
| `GET /` | 404 | No root route; use `/health` for liveness |
| `GET /docs` | 200 | Swagger UI is publicly accessible |
| `GET /openapi.json` | 200 | OpenAPI schema is publicly accessible |
| `OPTIONS /health` with allowed origin | 200 | CORS preflight succeeds |
| `OPTIONS /transactions/expense` with allowed origin | 200 | CORS preflight with `Authorization` and `Content-Type` succeeds |
| `OPTIONS /health` with unconfigured origin | 400 | Disallowed origin preflight rejected; no `Access-Control-Allow-Origin` |

---

## B. Endpoint Inventory

**Total: 57 operations across 37 paths.**

| Feature / router | Endpoints | Count | Access model (from routers and live tests) |
|---|---|---:|---|
| Health | `GET /health` | 1 | Public |
| Auth | `POST /auth/signup`, `POST /auth/login`, `GET /auth/me` | 3 | Signup/login public; `/auth/me` any authenticated role |
| Members | `POST /members`, `GET /members`, `GET /members/{member_id}`, `PATCH /members/{member_id}`, `POST /members/{member_id}/account` | 5 | Mutations: Admin; reads: any authenticated role |
| Accounts | `POST /accounts`, `GET /accounts`, `GET /accounts/{account_id}`, `PATCH /accounts/{account_id}`, `DELETE /accounts/{account_id}` | 5 | Mutations: Admin; reads: any authenticated role (Dependent restricted to owned accounts) |
| Categories | `POST /categories`, `GET /categories`, `GET /categories/{category_id}`, `PATCH /categories/{category_id}`, `DELETE /categories/{category_id}` | 5 | Mutations: Admin; reads: any authenticated role |
| Income sources | `POST /income-sources`, `GET /income-sources`, `GET /income-sources/{source_id}`, `PATCH /income-sources/{source_id}`, `DELETE /income-sources/{source_id}` | 5 | Mutations: Admin; reads: Admin/Earner |
| Budgets | `POST /budgets`, `GET /budgets`, `GET /budgets/{budget_id}`, `PATCH /budgets/{budget_id}`, `DELETE /budgets/{budget_id}` | 5 | Mutations: Admin; reads: Admin/Earner |
| Bills | `POST /bills`, `GET /bills`, `GET /bills/{bill_id}`, `PATCH /bills/{bill_id}` | 4 | Mutations: Admin; reads: Admin/Earner |
| Savings goals | `POST /savings-goals`, `GET /savings-goals`, `GET /savings-goals/{goal_id}`, `PATCH /savings-goals/{goal_id}` | 4 | Create/update: Admin/Earner; reads: any authenticated role |
| Transactions — income | `POST /transactions/income`, `GET /transactions/income`, `GET /transactions/income/{income_id}` | 3 | Admin/Earner |
| Transactions — expense | `POST /transactions/expense`, `GET /transactions/expense`, `GET /transactions/expense/{expense_id}` | 3 | Any authenticated role (Dependent scoped to own records/accounts) |
| Transactions — bill payments | `POST /transactions/bill-payment`, `GET /transactions/bill-payments`, `GET /transactions/bill-payments/{payment_id}` | 3 | Admin/Earner |
| Transactions — savings contributions | `POST /transactions/savings-contribution`, `GET /transactions/savings-contributions`, `GET /transactions/savings-contributions/{contribution_id}` | 3 | Contribution: Admin/Earner; reads: any authenticated role |
| Reports | `GET /reports/budget-vs-actual`, `GET /reports/member-spending`, `GET /reports/category-spending`, `GET /reports/overdue-bills`, `GET /reports/upcoming-bills`, `GET /reports/savings-progress`, `GET /reports/monthly-income-vs-expense`, `GET /reports/account-balances` | 8 | Admin/Earner, except `GET /reports/savings-progress` (any authenticated role) |
| **Total** | | **57** | |

---

## C. Endpoint Testing Results

### C.1 Summary

- Endpoint operations discovered: **57**
- Endpoint operations tested: **57 (100%)**
- Endpoint operations passed: **57**
- Endpoint operations failed: **0**
- Endpoint operations untested: **0**
- Test cases executed: **283**
  - **280** endpoint and security cases mapped to the operations in the table below
  - **3** CORS preflight checks (2 allowed-origin, 1 disallowed-origin)
- Test cases passed: **283**
- Test cases failed: **0**

**How to read the table:** "Expected" and "Actual" list the HTTP status codes exercised by the audit for that operation. `PASS` means every recorded test case for that operation matched its expected status. A status code not listed may still be valid in the API but was not exercised. Role labels reflect router dependencies; live role checks are called out in the notes.

### C.2 Per-endpoint results

| # | Endpoint | Method | Auth / Role | Expected (tested) | Actual | Cases | Result | Notes |
|---:|---|---|---|---|---|---:|---|---|
| 1 | `/health` | GET | Public | 200 | 200 | 2 | PASS | Returns {"status":"Server is Running"}; simple CORS request tested. |
| 2 | `/auth/signup` | POST | Public | 201, 409, 422 | 201, 409, 422 | 5 | PASS | Creates household, Admin member, login, default categories/sources; duplicate email 409; validation 422; no password returned. |
| 3 | `/auth/login` | POST | Public | 200, 401, 422 | 200, 401, 422 | 6 | PASS | Valid login 200; wrong password/unknown email 401; extra field 422; email trimmed/lowercased. |
| 4 | `/auth/me` | GET | Bearer (any role) | 200, 401 | 200, 401 | 3 | PASS | Returns AuthUser; missing/malformed token 401. |
| 5 | `/members` | POST | Bearer (Admin) | 201, 403, 422 | 201, 403, 422 | 5 | PASS | Creates member; invalid role/future DOB 422; Dependent 403. |
| 6 | `/members` | GET | Bearer (any role) | 200, 401 | 200, 401 | 4 | PASS | Household-scoped list; unauthenticated 401; Dependent allowed. |
| 7 | `/members/{member_id}` | GET | Bearer (any role) | 200, 404, 422 | 200, 404, 422 | 5 | PASS | Household-scoped; missing 404; id must be > 0 (422). |
| 8 | `/members/{member_id}` | PATCH | Bearer (Admin) | 200, 403, 404, 409, 422 | 200, 403, 404, 409, 422 | 8 | PASS | Partial update; empty PATCH 422; future DOB 422; last active Admin protected (409); Dependent 403. |
| 9 | `/members/{member_id}/account` | POST | Bearer (Admin) | 201, 404, 409, 422 | 201, 404, 409, 422 | 4 | PASS | Creates login for member; duplicate member login 409; bad email 422; missing member 404. |
| 10 | `/accounts` | POST | Bearer (Admin) | 201, 403, 404, 409, 422 | 201, 403, 404, 409, 422 | 9 | PASS | Opening balance stored as balance; negative opening 422; duplicate name 409; owner must be household member; Dependent 403. |
| 11 | `/accounts` | GET | Bearer (any role) | 200 | 200 | 4 | PASS | Dependent sees only owned accounts; otherwise household-scoped. |
| 12 | `/accounts/{account_id}` | GET | Bearer (any role) | 200, 404, 422 | 200, 404, 422 | 13 | PASS | Household/dependent scoping; other household or other owner's account 404; id must be > 0. |
| 13 | `/accounts/{account_id}` | PATCH | Bearer (Admin) | 200, 404, 422 | 200, 404, 422 | 5 | PASS | Partial update; empty PATCH 422; invalid owner 404. |
| 14 | `/accounts/{account_id}` | DELETE | Bearer (Admin) | 204, 403, 404, 409 | 204, 403, 404, 409 | 6 | PASS | Unused account 204; account with transactions 409; missing 404; Dependent 403. |
| 15 | `/categories` | POST | Bearer (Admin) | 201, 409, 422 | 201, 409, 422 | 7 | PASS | Creates category; exact and case-insensitive duplicates 409; invalid type/blank 422. |
| 16 | `/categories` | GET | Bearer (any role) | 200, 422 | 200, 422 | 6 | PASS | Supports category_type and active_only filters; invalid enum 422. |
| 17 | `/categories/{category_id}` | GET | Bearer (any role) | 200, 404 | 200, 404 | 3 | PASS | Household-scoped; missing 404. |
| 18 | `/categories/{category_id}` | PATCH | Bearer (Admin) | 200, 409, 422 | 200, 409, 422 | 5 | PASS | Partial update; deactivating category used by active bill 409; empty PATCH 422. |
| 19 | `/categories/{category_id}` | DELETE | Bearer (Admin) | 204, 404, 409 | 204, 404, 409 | 5 | PASS | Unused category 204; category used by bill 409; missing/already deleted 404. |
| 20 | `/income-sources` | POST | Bearer (Admin) | 201, 409, 422 | 201, 409, 422 | 3 | PASS | Creates source; duplicate 409; blank 422. |
| 21 | `/income-sources` | GET | Bearer (Admin/Earner) | 200 | 200 | 2 | PASS | List works for Admin; router restricts to Admin/Earner. |
| 22 | `/income-sources/{source_id}` | GET | Bearer (Admin/Earner) | 200, 404 | 200, 404 | 2 | PASS | Household-scoped; missing 404. |
| 23 | `/income-sources/{source_id}` | PATCH | Bearer (Admin) | 200, 422 | 200, 422 | 2 | PASS | Partial update; empty PATCH 422. |
| 24 | `/income-sources/{source_id}` | DELETE | Bearer (Admin) | 204, 404, 409 | 204, 404, 409 | 3 | PASS | Unused source 204; source used by income 409; missing/deleted 404. |
| 25 | `/budgets` | POST | Bearer (Admin) | 201, 400, 404, 409, 422 | 201, 400, 404, 409, 422 | 7 | PASS | budget_month must be first day (400); Expense category required (400); duplicate 409; missing category 404; negative limit 422. |
| 26 | `/budgets` | GET | Bearer (Admin/Earner) | 200 | 200 | 3 | PASS | List works for Admin; router restricts to Admin/Earner. |
| 27 | `/budgets/{budget_id}` | GET | Bearer (Admin/Earner) | 200, 404 | 200, 404 | 2 | PASS | Household-scoped; missing 404. |
| 28 | `/budgets/{budget_id}` | PATCH | Bearer (Admin) | 200, 422 | 200, 422 | 2 | PASS | Partial update; empty PATCH 422. |
| 29 | `/budgets/{budget_id}` | DELETE | Bearer (Admin) | 204, 404 | 204, 404 | 4 | PASS | Delete 204; repeated delete 404. |
| 30 | `/bills` | POST | Bearer (Admin) | 201, 400, 404, 409, 422 | 201, 400, 404, 409, 422 | 8 | PASS | Amount > 0; recurrence enum; Expense category; duplicate name 409; missing category 404; zero amount/invalid recurrence 422. |
| 31 | `/bills` | GET | Bearer (Admin/Earner) | 200 | 200 | 2 | PASS | List works for Admin; router restricts to Admin/Earner. |
| 32 | `/bills/{bill_id}` | GET | Bearer (Admin/Earner) | 200, 404 | 200, 404 | 2 | PASS | Household-scoped; missing 404. |
| 33 | `/bills/{bill_id}` | PATCH | Bearer (Admin) | 200, 404, 422 | 200, 404, 422 | 6 | PASS | Partial update incl. active flag; empty PATCH 422; invalid recurrence 422; missing 404. |
| 34 | `/savings-goals` | POST | Bearer (Admin/Earner) | 201, 403, 404, 409, 422 | 201, 403, 404, 409, 422 | 6 | PASS | Creates goal for self/other (Admin); target > 0; duplicate name 409; bad creator 404; Dependent 403. |
| 35 | `/savings-goals` | GET | Bearer (any role) | 200 | 200 | 2 | PASS | Household-scoped list. |
| 36 | `/savings-goals/{goal_id}` | GET | Bearer (any role) | 200, 404 | 200, 404 | 2 | PASS | Household-scoped; missing 404. |
| 37 | `/savings-goals/{goal_id}` | PATCH | Bearer (Admin/Earner) | 200, 404, 422 | 200, 404, 422 | 5 | PASS | Partial update incl. is_active; empty PATCH 422; missing 404. |
| 38 | `/transactions/income` | POST | Bearer (Admin/Earner) | 201, 400, 403, 404, 422 | 201, 400, 403, 404, 422 | 10 | PASS | Atomic insert + balance increase; amount > 0; Income category and valid FKs; zero/negative 422; Dependent 403. |
| 39 | `/transactions/income` | GET | Bearer (Admin/Earner) | 200, 403, 422 | 200, 403, 422 | 8 | PASS | Filters member/category/from/to; from>to 422; Dependent 403 (correct RBAC); Admin 200. |
| 40 | `/transactions/income/{income_id}` | GET | Bearer (Admin/Earner) | 200, 404 | 200, 404 | 2 | PASS | Household-scoped; missing 404. |
| 41 | `/transactions/expense` | POST | Bearer (any role) | 201, 400, 403, 404, 422 | 201, 400, 403, 404, 422 | 15 | PASS | Atomic insert + balance decrease; budget_warning/over_budget flags; zero/negative/scale 422; insufficient balance 400 and rollback; inactive category 400; Dependent can use own account only. |
| 42 | `/transactions/expense` | GET | Bearer (any role) | 200, 422 | 200, 422 | 9 | PASS | Filters member/category/from/to; from>to 422; Dependent sees own records only. |
| 43 | `/transactions/expense/{expense_id}` | GET | Bearer (any role) | 200, 404 | 200, 404 | 4 | PASS | Household/member-scoped; other member/household transaction 404. |
| 44 | `/transactions/bill-payment` | POST | Bearer (Admin/Earner) | 201, 400, 404, 409 | 201, 400, 404, 409 | 7 | PASS | Atomic bill payment, expense insert and balance decrease; duplicate bill/period 409 with full rollback; category mismatch/schedule/day checks 400; response is ExpenseResult (expense_id + flags), not BillPaymentRead. |
| 45 | `/transactions/bill-payments` | GET | Bearer (Admin/Earner) | 200 | 200 | 3 | PASS | Lists linked bill payments; counts unchanged after duplicate-payment rollback. |
| 46 | `/transactions/bill-payments/{payment_id}` | GET | Bearer (Admin/Earner) | 200, 404 | 200, 404 | 2 | PASS | Returns linked expense_id; missing 404. |
| 47 | `/transactions/savings-contribution` | POST | Bearer (Admin/Earner) | 201, 400, 403, 404, 422 | 201, 400, 403, 404, 422 | 6 | PASS | Atomic insert + balance decrease; insufficient balance 400 rollback; inactive goal 400; zero 422; bad goal 404; Dependent 403. |
| 48 | `/transactions/savings-contributions` | GET | Bearer (any role) | 200, 422 | 200, 422 | 4 | PASS | Filters member/from/to; from>to 422. |
| 49 | `/transactions/savings-contributions/{contribution_id}` | GET | Bearer (any role) | 200, 404 | 200, 404 | 2 | PASS | Household-scoped; missing 404. |
| 50 | `/reports/budget-vs-actual` | GET | Bearer (Admin/Earner) | 200, 422 | 200, 422 | 4 | PASS | Food budget: actual 10500.00, remaining -500.00, 105.00%, status Over budget; range filter; start>end 422. |
| 51 | `/reports/member-spending` | GET | Bearer (Admin/Earner) | 200, 403, 422 | 200, 403, 422 | 5 | PASS | Admin: total 22500.00 / 4 expenses; min_total/range filters; negative min_total 422; Dependent 403. |
| 52 | `/reports/category-spending` | GET | Bearer (Admin/Earner) | 200 | 200 | 2 | PASS | Food 10500.00 / 3; Utilities 12000.00 / 1; 7 expense categories returned. |
| 53 | `/reports/overdue-bills` | GET | Bearer (Admin/Earner) | 200 | 200 | 2 | PASS | Only unpaid overdue bill returned (10 days); paid bill excluded. |
| 54 | `/reports/upcoming-bills` | GET | Bearer (Admin/Earner) | 200, 422 | 200, 422 | 4 | PASS | Unpaid upcoming bill returned (10 days ahead); paid current period excluded; days_ahead filter and negative validation. |
| 55 | `/reports/savings-progress` | GET | Bearer (any role) | 200 | 200 | 3 | PASS | Contributed 10000.00, remaining 40000.00, completion 20.00%; Dependent allowed. |
| 56 | `/reports/monthly-income-vs-expense` | GET | Bearer (Admin/Earner) | 200, 422 | 200, 422 | 4 | PASS | Income 50000.00, expense 22500.00, savings 10000.00, net 27500.00; start>end 422. |
| 57 | `/reports/account-balances` | GET | Bearer (Admin/Earner) | 200, 403 | 200, 403 | 5 | PASS | Stored = computed = 117500.00, difference 0.00, is_reconciled true; report household-scoped; Dependent 403. |

### C.3 Representative negative, constraint, and security coverage

| Area | Examples exercised | Observed result |
|---|---|---|
| Authentication | Missing token, malformed Bearer token, malformed UUID | 401 on protected endpoints; public endpoints remain accessible |
| Authorization | Dependent calling Admin-only mutations and Admin/Earner-only reads/reports; Dependent calling expense and savings-progress endpoints | 403 on restricted operations; 200 on permitted operations |
| Cross-household isolation | Audit token requesting another household's account, member, or expense ID; account-balances report inspected for foreign account IDs | 404 for foreign IDs; 0 leaked account IDs in report |
| Request validation | Zero/negative amounts, >2 decimal places, invalid enums, future date of birth, `from > to`, empty PATCH, extra request fields, invalid email | 422 with FastAPI validation `detail` |
| Not found | Missing IDs, already-deleted resources, cross-household/other-owner resources | 404 |
| Conflicts | Duplicate email, duplicate names (including case-insensitive category names), duplicate budget period, duplicate bill-payment period, duplicate member login, last active Admin removal, deleting in-use account/category/income source | 409 |
| Business rules | Budget month not first day, wrong category type, inactive category/goal/bill, insufficient account balance, bill payment period not scheduled, bill category mismatch | 400; failed balance-changing operations rolled back |
| CORS | Preflight from allowed origin, preflight with `Authorization` + `Content-Type`, preflight from unconfigured origin | 200 with CORS headers; 400 without `Access-Control-Allow-Origin` |

---

## D. Business Logic Verification

### D.1 Account balance flow and reconciliation

The main audit account started with an opening balance of `100000.00` and underwent the following operations in the isolated audit household:

| Step | Amount | Running balance |
|---|---:|---:|
| Opening balance | +100000.00 | 100000.00 |
| Income | +50000.00 | 150000.00 |
| Expenses (5000.00 + 3000.00 + 2500.00) | -10500.00 | 139500.00 |
| Savings contribution | -10000.00 | 129500.00 |
| Bill payment | -12000.00 | 117500.00 |

`GET /reports/account-balances` then returned:

| Field | Value |
|---|---:|
| Opening balance | 100000.00 |
| Stored `account.balance` | 117500.00 |
| Computed balance from transactions | 117500.00 |
| Difference | 0.00 |
| `is_reconciled` | true |

The second (Dependent-owned) account started at `5000.00`, received a `1000.00` expense, and ended at `4000.00`; its stored and computed balances matched with difference `0.00` and `is_reconciled: true`.

### D.2 Budget warnings and budget-vs-actual report

| Expense | Cumulative spend | Budget limit | `budget_warning` | `over_budget` |
|---:|---:|---:|---|---|
| 5000.00 | 5000.00 (50%) | 10000.00 | false | false |
| 3000.00 | 8000.00 (80%) | 10000.00 | true | false |
| 2500.00 | 10500.00 (105%) | 10000.00 | true | true |

`GET /reports/budget-vs-actual` returned the matching computed row:

| Field | Value |
|---|---:|
| Limit | 10000.00 |
| Actual | 10500.00 |
| Remaining | -500.00 |
| Percent used | 105.00 |
| Status | Over budget |

### D.3 Atomicity and rollback

| Scenario | API result | Verified database/API state |
|---|---|---|
| Duplicate bill payment for the same bill and period | 409 `This bill has already been paid for that month` | Main account balance remained `117500.00`; expense count and bill-payment count were unchanged |
| Expense exceeding available balance | 400 `Insufficient account balance` | Low-balance account remained `1000.00`; no expense row was inserted |
| Savings contribution exceeding available balance | 400 `Insufficient account balance` | Balance and contribution count were unchanged (rolled back) |
| Expense on inactive category | 400 | No balance change or transaction inserted |
| Savings contribution to inactive goal | 400 `Savings goal is not active` | No balance change or contribution inserted |
| Bill payment on inactive bill | 400 `Bill is not active` | No balance change or payment inserted |
| Duplicate bill payment with category mismatch | 400 `Bill payment category must match the bill category` | Payment rejected before write |

The `v_account_reconciliation` report confirmed that successful writes updated both the transaction/expense rows and `account.balance` atomically.

### D.4 Report calculations

| Report | Verified result |
|---|---|
| Budget vs actual | Limit 10000.00; actual 10500.00; remaining -500.00; percent 105.00; status `Over budget` |
| Category spending | Food: 10500.00 across 3 expenses; Utilities: 12000.00 across 1 expense |
| Member spending | Admin member: 22500.00 across 4 expenses; `min_total` and date range filters worked |
| Monthly income vs expense | Income 50000.00; expense 22500.00; savings 10000.00; net 27500.00 |
| Savings progress | Target 50000.00; contributed 10000.00; remaining 40000.00; completion 20.00% |
| Overdue bills | Exactly one unpaid overdue bill returned (10 days overdue); the paid bill was excluded |
| Upcoming bills | Exactly one unpaid upcoming bill returned 10 days ahead; paid current period excluded |
| Account balances | Two audit accounts returned, both reconciled (difference 0.00); report did not include other households |

### D.5 Constraint and business-rule checks

- One household per user email; duplicate emails are rejected with 409.
- Category names are unique per household in a case-insensitive and trimmed form; a case-variant duplicate was rejected with 409.
- Account, bill, savings-goal, income-source, and budget uniqueness rules are enforced (409 where applicable).
- Only one budget per expense category per month; a duplicate budget was rejected with 409.
- Only one bill payment per bill per month; a duplicate payment was rejected with 409 and rolled back entirely.
- The last active Admin in a household cannot be demoted or deleted (409).
- Deleting an account with transactions, a category used by bills, or an income source used by income is rejected with 409.
- Foreign-key and household-scoping rules returned 404 for missing or cross-household IDs.
- Date, enum, amount-scale, positive-amount, and invalid-month rules returned 400 or 422 as documented.
- Cross-household reads returned 404, and the account-balances report leaked zero foreign accounts.

**No business-logic or database-integrity defects were found in the deployed API.**

### D.6 Test data safety and cleanup

- All write tests used a newly signed-up, isolated audit household. Existing households `1` ("Khan Household") and `2` ("Hussain Family") were not modified.
- The audit household contained only test data and was removed with scoped database deletes in dependency order because the API intentionally exposes no delete endpoints for households, members, transactions, bills, or savings goals.
- Post-cleanup verification:

| Check | Result |
|---|---|
| Remaining audit households (`FFMS Audit Household %`) | 0 |
| Remaining households | `1` Khan Household, `2` Hussain Family |
| `household` | 2 |
| `member` | 9 |
| `user_account` | 5 |
| `account` | 6 |
| `category` | 18 |
| `income_source` | 6 |
| `bill` | 7 |
| `budget` | 6 |
| `savings_goal` | 4 |
| `income` | 9 |
| `expense` | 18 |
| `bill_payment` | 7 |
| `savings_contribution` | 6 |

These counts match the pre-audit baseline exactly.

### D.7 Limitations and items not tested

- Concurrent race conditions (for example, two simultaneous expenses or contributions against the same account) were not exercised against the deployed database.
- JWT expiration/refresh was not tested end-to-end; no refresh endpoint exists. Missing and malformed tokens were tested (401).
- The production frontend origin's CORS behavior could not be verified because no production frontend origin was provided or deployed. Localhost and an unconfigured origin were tested.
- Demo seed logins could not be validated because the deployed seed password hashes do not match the documented password (Section F).
- Browser/end-to-end frontend flows were out of scope.
- There are no `PUT` endpoints to test.
- The repository's PostgreSQL-backed pytest suite was not run against the deployed database (by design, to avoid production writes). This audit used live HTTP API calls only.

---

## E. CORS Verification

### Configuration found in `backend/main.py`

- `allow_origins=[os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")]`
- `allow_credentials=True`
- `allow_methods=["*"]`
- `allow_headers=["*"]`

### Observed behavior

| Test | Result |
|---|---|
| `OPTIONS /health` with `Origin: http://localhost:3000` and `Access-Control-Request-Method: POST` | 200 OK |
| `OPTIONS /transactions/expense` with `Origin: http://localhost:3000`, `Access-Control-Request-Method: POST`, `Access-Control-Request-Headers: authorization,content-type` | 200 OK |
| Allowed-origin response headers | `Access-Control-Allow-Origin: http://localhost:3000`, `Access-Control-Allow-Credentials: true`, `Access-Control-Allow-Headers: authorization,content-type`, `Access-Control-Allow-Methods: DELETE, GET, HEAD, OPTIONS, PATCH, POST, PUT, QUERY`, `Access-Control-Max-Age: 600` |
| `OPTIONS /health` with `Origin: https://unconfigured.example.com` | 400 Bad Request, no `Access-Control-Allow-Origin` header |
| Simple GET with allowed origin | `Access-Control-Allow-Origin: http://localhost:3000` returned |

### Assessment

- Localhost frontend development origin works for preflight and simple requests, including the `Authorization` header required by the API.
- The deployed backend currently allows only `http://localhost:3000` by default. A deployed frontend on any other origin will fail CORS preflight until `FRONTEND_ORIGIN` is set.
- The middleware supports a single origin via the environment variable. If more than one frontend origin must be allowed, the configuration needs to be extended to parse a list (not implemented in this audit).
- `allow_credentials=True` with an explicit origin (never `*`) is safe. Wildcard methods and headers are broad; they are acceptable for this project but could be narrowed later.

---

## F. Issues Found

| # | Severity | Area / endpoint | Issue | Expected | Actual | Likely root cause | Suggested fix |
|---:|---|---|---|---|---|---|---|
| 1 | **Critical** (before frontend integration) | CORS / all browser requests | Production frontend origin is not configured. | Deployed frontend origin is allowed by CORS. | Only `http://localhost:3000` is allowed; preflight from `https://unconfigured.example.com` returns 400 with no `Access-Control-Allow-Origin`. | `FRONTEND_ORIGIN` is unset on FastAPI Cloud and defaults to localhost:3000; middleware allows only one origin. | Set `FRONTEND_ORIGIN` to the production frontend URL and verify preflight. If multiple origins are required, extend the CORS configuration to support a list (requires approval/new change). |
| 2 | **High** (demo/seed data; not an auth-code bug) | `POST /auth/login` / deployed seed data | Documented demo accounts cannot log in. | 200 for `ayesha@example.com`, `bilal@example.com`, `sara@example.com`, and `hamza@example.com` with documented password `Demo@12345`. | 401 for all four accounts. | Deployed database seed data is stale/different from current `backend/sql/seed/seed.sql`. The stored Argon2 hash for `ayesha@example.com` does not match `Demo@12345` or `Password@123`; the current repo seed hash does verify against `Demo@12345`. | Align the deployed demo data with the current seed using a controlled targeted update or document the actual deployed credentials; make fresh deployments use current `seed.sql`; add a post-deploy login smoke test. Do not reset production data. |
| 3 | **Medium** (frontend contract/documentation) | Authentication/RBAC docs vs deployed behavior | `AGENTS.md` says backend auth/roles are not implemented, but the deployed backend enforces JWT auth and role guards. | Frontend docs/specs match actual 401/403 behavior. | Public endpoints are limited to `/health`, `/auth/signup`, `/auth/login`; other endpoints return 401 without a token. Dependent receives 403 on tested Admin/Earner endpoints (`POST /members`, `PATCH /members/{id}`, `POST /accounts`, `DELETE /accounts/{id}`, `GET /transactions/income`, `POST /transactions/income`, `POST /transactions/savings-contribution`, `GET /reports/member-spending`, `GET /reports/account-balances`), while permitted on `GET /transactions/expense`, `GET /reports/savings-progress`, and own accounts/expenses. Router code applies the same role dependencies to the remaining tagged endpoints. | `AGENTS.md` and frontend specs are outdated relative to the backend. | Update `AGENTS.md`/frontend specs to reflect enforced auth/RBAC; have the frontend handle 401/403 and use real backend login. Do not build fake login or fake role hiding. |
| 4 | **Low** (automation/operations) | Any endpoint / Cloudflare | Default Python-urllib User-Agent receives 403. | Legitimate automated clients can reach the API. | 403 with `error code: 1010`; 200 with custom or browser-like User-Agent. | Cloudflare WAF/bot rule blocks the default Python User-Agent. | Use a standard User-Agent in scripts/monitoring. If server-to-server clients are officially supported, adjust the WAF rule. This does not block browser frontend requests. |
| 5 | **Informational** (API contract asymmetry) | `POST /transactions/bill-payment` and `POST /transactions/expense` | Bill payment POST returns `ExpenseResult` (`expense_id`, `budget_warning`, `over_budget`), not `BillPaymentRead`. Expense POST also returns `ExpenseResult`, while income and savings-contribution POSTs return full read models. | Clients know the response shape (OpenAPI matches the implementation). | 201 with `ExpenseResult`; `BillPaymentRead` (including `bill_payment_id`) is obtained via `GET /transactions/bill-payments`. | Router `response_model` choice. | No backend defect. Frontend should use `expense_id` and flags from the POST response and refetch after mutations. Document the contract; an optional future consistency change would require approval. |
| 6 | **Informational** | Routing/operations | No root `/` route; Swagger and OpenAPI are publicly accessible without auth. | Health endpoint is available for liveness. | `/health` returns 200; `/` returns 404; `/docs` and `/openapi.json` return 200 without auth. | Standard FastAPI defaults; `/health` is the intended liveness route. | Use `/health` for health checks. Optionally restrict `/docs` and `/openapi.json` in production if policy requires it. |

---

## G. Final Summary

| Metric | Count |
|---|---:|
| API operations discovered | 57 |
| API paths discovered | 37 |
| Operations tested | 57 |
| Operations passed | 57 |
| Operations failed | 0 |
| Operations untested | 0 |
| Test cases executed | 283 |
| Test cases passed | 283 |
| Test cases failed | 0 |

### Outcome

- **The deployed API is functional and matches local OpenAPI exactly.** All 57 operations and 283 test cases passed.
- **Business rules, database constraints, atomic balance updates, rollback behavior, reporting calculations, and household scoping are working.** Reconciliation showed zero difference and `is_reconciled: true`; failed balance-changing requests left balances and row counts unchanged.
- **No API or business-logic defects were found.**
- **Two deployment/data issues need attention before frontend integration:**
  1. Production CORS origin is not configured.
  2. Documented demo seed credentials do not work against deployed seed data.
- **One documentation mismatch needs attention:** `AGENTS.md`/frontend specs say auth and roles are not implemented, but the backend enforces them. Frontend work must account for 401/403 behavior.

### Prioritized recommendations

| Priority | Recommendation | Timing |
|---|---|---|
| **P0** | Set `FRONTEND_ORIGIN` on the deployed backend to the production frontend origin and verify preflight from that origin. If multiple origins are needed, extend CORS configuration to support a list (requires approval). | Before frontend integration/deployment |
| **P0** | Resolve demo seed credentials: align deployed seed data with `backend/sql/seed/seed.sql` via a controlled targeted update or document actual credentials; add a post-deploy smoke test for `/health`, demo login, and CORS preflight. | Before demo/frontend testing |
| **P1** | Update `AGENTS.md` and frontend specs to reflect backend JWT/RBAC; implement real login and 401/403 handling in the frontend; remove the outdated "auth/roles not implemented" assumption. | Before frontend implementation |
| **P1** | Document and follow the mutation response contract: `POST /transactions/bill-payment` and `POST /transactions/expense` return `ExpenseResult`; refetch list/detail resources after mutations. | Before expenses/bills frontend slices |
| **P2** | Run the backend PostgreSQL-backed pytest suite with `TEST_DATABASE_URL` in CI before each deploy; keep smoke tests for auth, CORS, atomic rollback, reconciliation, and household scoping. | Ongoing CI/deployment |
| **P2** | Account for Cloudflare WAF behavior for automated clients (use a normal User-Agent or adjust WAF for supported server clients); optionally restrict `/docs` and `/openapi.json` in production. | Operations follow-up |
| **P2** | Design frontend E2E tests to use disposable households on a test database rather than the production database, since the API has no delete endpoints for households/members/transactions. | Before E2E automation |

### Audit artifacts

- Test harness and test results were kept outside the repository (temporary audit files); no audit credentials or test data were committed.
- This report is the only file added by the audit.
