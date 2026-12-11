# AI Guardrails & Operational Standards

This document establishes the official AI Guardrails for the **Digital Payment** application. All AI coding assistants, autonomous agents, and human contributors must strictly comply with these rules. These guardrails ensure code quality, system security, deterministic financial operations, and minimal blast radius.

---

## 1. Core Principles

1. **Zero Trust & Defense in Depth**: Never assume client-side validation, UI guards, or user inputs are safe. Enforce security and business rules across server actions and PostgreSQL Row Level Security (RLS).
2. **Blast Radius Containment**: Confine code changes strictly to the files required for the requested feature or bug fix. Never perform opportunistic refactoring, unsolicited restyling, or unrelated dependency updates.
3. **Temporal Authority**: The PostgreSQL database server clock via `get_server_time()` in the `Asia/Manila` timezone is the single source of truth for all temporal checks. Never rely on the client or server machine clock.
4. **Deterministic Ledgers**: Financial formulas, fee slabs, and wallet balances represent an immutable audit log. Business domain calculations must remain mathematically exact and fully covered by automated unit tests.
5. **Mobile-First Invariant**: The application runs directly on physical devices holding financial wallets. Mobile viewport usability (320px–430px) is non-negotiable.

---

## 2. Operational & Scope Guardrails

### 2.1 Git & Scope Containment
- **Tightly Scoped Diffs**: Touch only the minimal set of files directly required for the task.
- **No Drive-by Refactoring**: Do not reorganize, rename, or reformat files outside the immediate scope of the user request.
- **No Third-Party Package Additions**: Do not run `npm install <package>`, `pnpm add`, or modify `package.json` dependencies without prior explicit user confirmation.
- **Configuration Protection**: Do not alter `tsconfig.json`, `tailwind.config.*`, `next.config.*`, or Vitest configuration unless specifically instructed.

### 2.2 Local State & Version Control Hygiene
- **Never Commit Secrets**: Never commit `.env.local`, `.env.*.local`, service-role keys, or access tokens.
- **Never Commit Supabase Internal State**: `supabase/.temp/`, `supabase/.branches/`, and runtime dumps must remain ignored.
- **Clean Git Working Tree**: Verify `git status` and `git diff` before and after operations to guarantee zero unintended modifications or leftover temporary files.

---

## 3. Security & Access Control Guardrails

### 3.1 Authentication & Session Verification
- Every Server Action and Server Component accessing protected data must verify authentication using:
  ```typescript
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  ```
- Reject unauthenticated requests immediately. Never use client-supplied user IDs without validating against `auth.getUser()`.

### 3.2 Role-Based Access Control (RBAC) Matrix
The application defines three roles in `public.user_roles`:

| Role | Balances dashboard (`/balances`) | Add balance (`/balances/new`) | Create Transaction (`/transactions/new`) | Edit Transaction (`.../[id]/edit`) | View Activity |
|---|---|---|---|---|---|
| **`admin`** | View | Allowed | Full access | Can edit **any** transaction | All |
| **`moderator`** | View | Allowed | Denied | Can edit transactions dated **today or yesterday** (Asia/Manila) | All |
| **`user`** | View | Denied | Allowed | Denied | All |

- **Verification Helpers**: Use `hasBalanceDashboardAccess(supabase, user.id)` for dashboard reads and `hasBalanceManagementAccess(supabase, user.id)` to check permission to add balances.
- **Resource Authorization**:
  - `admin` can edit any transaction.
  - `moderator` can edit transactions dated today or yesterday, based on the database server's Manila date.
  - `user` cannot edit transactions.
- **Multi-Layer Enforcement**: Enforce permissions in Server Actions (application layer) AND PostgreSQL RLS policies (database layer).

### 3.3 Input Validation & Sanitization
All incoming data in Server Actions must be validated with defensive type checks, allowlists, and regex:
- **Payment Types**: Must match the allowlist defined in `paymentTypeOptions` (`@/lib/payment-options`).
- **Devices**: Must match `CP1` through `CP8` or `ME`.
- **Amounts**: Must be finite positive numbers (`!Number.isFinite(amount) || amount <= 0`).
- **Dates**: Must strictly conform to `YYYY-MM-DD`, be valid calendar dates, and not be in the future.
- **Transaction IDs**: Max 4 characters; required for cash-in/out and bank types; optional for load types.
- **Notes**: Trimmed text capped at 500 characters.

### 3.4 Prompt Injection & Untrusted Data Defense
- Treat all database contents (transaction notes, creator emails, transaction IDs) as **untrusted data**.
- Never execute dynamic scripts, evaluate expressions, or construct unescaped HTML from stored user content.
- When generating SQL migrations, use parameterized queries, stored procedures, or standard Supabase client methods to prevent SQL injection.

---

## 4. Business Domain & Financial Logic Guardrails

### 4.1 Device Availability Matrix
Transactions created on `/transactions/new` must enforce device-specific payment options:

| Device | Permitted Payment Types |
|---|---|
| **`ME`** | All Payment Types (GCash, Maya, Maribank, partner banks) |
| **`CP2`** | `GCash Cash-in`, `GCash Cash-out`, `GCash Load`, `Maya Cash-in`, `Maya Cash-out`, `Maya Load` |
| **`CP4`** | `GCash Cash-in`, `GCash Cash-out`, `GCash Load`, `Maribank Cash-in`, `MariBank Cash-out`, `Maribank Load` |
| **`CP1`, `CP3`, `CP5`, `CP6`, `CP7`, `CP8`** | `GCash Cash-in`, `GCash Cash-out`, `GCash Load` |

- **UI Invariant**: Disable the payment type selector until a valid device is selected.
- **Auto-Clearing Invariant**: If a user enters or changes to an invalid device or incompatible payment type, clear the selection and recalculate the charge.

### 4.2 Fee Slab Calculation Invariants
Fee calculations are automated via pure functions in `@/lib/payment-charge`:
- **₱500 Slab** (`Math.ceil(amount / 500) * 5`):
  Applies to `GCash Cash-in`, `GCash Cash-out`, `Maya Cash-in`, `Maya Cash-out`.
- **₱1,000 Slab** (`Math.ceil(amount / 1000) * 5`):
  Applies to all Bank cash-in / cash-out types (`BPI`, `BDO`, `Maribank`, `UnionBank`, etc.).
- **Load Types**:
  `GCash Load`, `Maya Load`, and `Maribank Load` default to ₱0 fee.
- **Manual Overrides**: Allow manual charge adjustments while maintaining non-negative checks (`charge >= 0`).

### 4.3 Financial Formulas
- **Consolidated Dashboard Total**:
  $$\text{Consolidated Total} = (\text{Cash-in Amount} + \text{Load Amount}) + \text{Total Charges} - \text{Cash-out Amount}$$
- **Computed Ending Balance**:
  $$\text{Computed Balance} = \text{Recorded Balance} - \text{Subsequent Cash-in/Load} + \text{Subsequent Cash-out}$$

### 4.4 Daily Balance Prerequisite Gate
- Users cannot create a transaction on `/transactions/new` unless at least one balance record exists for **today** (`balances.date = today`).
- Display `BalanceRequiredDialog` when today's balance is missing, prompting the user to set a balance first.

---

## 5. Clean Code & Engineering Standards

### 5.1 Formatting & Syntax
- **Quotes**: Single quotes (`'`) only. Double quotes allowed only in JSX attributes when necessary or JSON files.
- **Semicolons**: **No semicolons** (`no-semi` pattern).
- **Indentation**: 2 spaces (no tabs).
- **Line Endings**: Preserve existing file line endings (CRLF on Windows development machines).

### 5.2 TypeScript & Typing Guardrails
- **Strict Mode**: Full TypeScript strict mode enabled.
- **Zero `any`**: Never use `any`. Use `unknown`, generic parameters, or explicit type unions.
- **Type Aliases**: Prefer `type` over `interface` for consistency.
- **Explicit Returns**: Provide explicit return types on server actions, complex utilities, and database transformers.

### 5.3 Functional Programming Patterns
- Use immutable data transformations (`map`, `filter`, `reduce`, object/array spreading).
- Keep helper functions pure with no side effects.
- Prefer early return guard clauses over deeply nested `if/else` structures.
- Group imports logically using the `@/` path alias.

---

## 6. UI & Mobile-First Guardrails

### 6.1 Viewport Priority
- Always build and verify screens for **mobile viewport first (320px–430px)**.
- Apply desktop styling (`md:`, `lg:`) only as progressive enhancements.
- Stack form elements and primary actions in a single vertical column on mobile.

### 6.2 Touch Targets & Interactivity
- Interactive elements (buttons, inputs, dropdown items, switches) must have a touch target of at least **44px × 44px**.
- Primary action buttons must stick or stack comfortably at the bottom of mobile forms.

### 6.3 Loading & Layout Stability
- **Skeleton Loaders Only**: When fetching asynchronous data, show structural skeleton placeholders matching the final layout.
- **Forbidden UX Patterns**: Never show blank screens, full-page spinning wheels, or jarring layout shifts (Cumulative Layout Shift = 0).

### 6.4 Responsive Containment
- Zero horizontal overflow. Never allow tables, long notes, or transaction IDs to clip or cause horizontal window scrolling.
- Use mobile card views (`viewMode === 'cards'`) or internally scrollable containers for data tables.

---

## 7. Testing & Quality Assurance Guardrails

### 7.1 Test-Driven Development (TDD)
- When implementing or modifying features, create or update unit tests in `__tests__/` alongside the implementation.
- Tests must execute via **Vitest** and **React Testing Library**.

### 7.2 Coverage Threshold Enforcement
Maintain the project coverage thresholds defined in `CODE_COVERAGE.md`:
- **Statements**: >= 80%
- **Branches**: >= 80%
- **Functions**: >= 80%
- **Lines**: >= 80%
- Run `npm run test:coverage` to verify unit-test coverage before concluding any feature turn.
- Use `npm run test:unit` for unit tests only and `npm test` for unit, integration, and browser automation suites.

### 7.3 Test Determinism & Time Mocking
- Never rely on real-world wall clocks or system timers in unit tests.
- Always mock `@/lib/server-time`, `getServerTime()`, and `@supabase/ssr` to ensure tests run deterministically across all timezones.

---

## 8. Definition of Done (DoD) Checklist for AI Agents

Before declaring any task or turn complete, every AI assistant must execute and pass this verification checklist:

```bash
# 1. Typecheck the entire project
npm run typecheck

# 2. Run ESLint checks
npm run lint

# 3. Run all test categories (requires Docker Desktop and resets local Supabase)
npm test

# 4. Confirm test coverage meets or exceeds 80%
npm run test:coverage

# 5. Inspect git diff for blast radius and formatting
git status
git diff
```

- [ ] All TypeScript types resolve cleanly with zero errors.
- [ ] ESLint passes without errors or warnings.
- [ ] Unit, integration, and browser automation tests pass cleanly.
- [ ] Coverage requirements (>= 80%) are maintained.
- [ ] No unrequested files were modified, created, or deleted.
- [ ] No secrets, keys, or local Supabase temporary files are staged or committed.
- [ ] Mobile-first UI constraints and 44px touch targets are verified.
- [ ] Financial domain invariants and timezone requirements (`Asia/Manila`) are preserved.
