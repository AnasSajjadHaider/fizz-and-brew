# Production Engineering Standards (Mandatory)

This document establishes the non-negotiable production readiness, reliability, and security standards for Fizz & Brew.

## 1. Code Leanliness (Zero Unnecessary Code)
- Do **not** write speculative, bloated, or dead code.
- Write clean, single-responsibility, highly readable code.
- No dummy workarounds or fragile hacks; implement proper root-cause solutions.

## 2. Concurrency & Race Condition Prevention
- **Atomic Operations:** Always use atomic `{ increment: ... }` and `{ decrement: ... }` for stock counts and financial balances so concurrent orders during peak cafe rush cannot cause race condition oversells or negative balance anomalies.
- **Atomic Transactions:** Multi-entity state transitions (e.g. Order PAID + Inventory stock deduction + Audit logging) must always be wrapped in atomic `prisma.$transaction`.
- **Idempotency:** Prevent duplicate payment collections or duplicate order punches on double-clicks or network retries (use state machine guards: an order in `PAID` status must reject subsequent payment attempts).
- **Shift Locking:** Strict shift lifecycle enforcement (`NO_ACTIVE_SHIFT`). Orders, refunds, and cash in/out operations are strictly blocked without an open register shift.

## 3. Security & Validation
- **Strict Boundary Validation:** Every incoming API payload must be parsed and validated with Zod schemas (`safeParse`) on the backend before any business logic executes. Never trust client payloads.
- **Admin Elevation & RBAC:** Sensitive operations (discounts, order cancellations, stock adjustments, wastage logging) require Super Admin password verification via `bcrypt.compare`.
- **Sanitized Errors:** Never leak stack traces, SQL internals, or database connection strings to client responses. Return clean, structured error codes.
- **Auth & JWT Expiry:** Secure token storage with automatic 401 handling and proactive token expiration detection.

## 4. Resilience & Crash Prevention
- **Defensive Null/Undefined Guards:** Always handle missing relationships, null phone numbers, empty modifiers, and optional fields defensively.
- **Async Error Handling:** Every async route and handler must be protected with try/catch or express error-handling middleware so unhandled rejections never bring down the Node process.
- **Frontend Error Boundaries:** React component tree must be insulated with error boundaries so component crashes in one pane never break the entire POS screen.
- **Network Retries & Fallbacks:** High-latency cross-continent calls to Neon DB must have sensible timeouts and graceful retry/reconnect semantics.

## 5. Thermal Printing & Hardware Geometry
- Receipts and KOTs must strictly observe physical column bounds (80mm = 42 columns, 58mm = 32 columns).
- Never allow currency amounts, numbers, or totals to wrap or split across lines.
- Wrap text cleanly at word boundaries and clamp line lengths.

