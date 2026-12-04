# JSON Database Backup Restore Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a secure, atomic, 1-click JSON snapshot restore feature to the Admin Backup panel so Super Admins can restore a previously exported Fizz & Brew backup JSON file with password confirmation and full rollback safety.

**Architecture:** Extend `backup.service.ts` with a strict Zod-validated snapshot parser and an atomic `restoreDatabaseSnapshot()` routine that wipes and re-inserts all 31 domain tables in foreign-key-safe order inside a single `prisma.$transaction`, then invalidates all in-memory caches. Expose `POST /api/admin/backup/restore` behind `SUPER_ADMIN` RBAC, `authRateLimiter`, `bcrypt` admin password verification, and a `4mb` JSON body limit, and add a preview-and-confirm Restore card to `BackupSettingsPanel.tsx`.

**Tech Stack:** TypeScript, Express, Zod, Prisma (`prisma.$transaction`), bcryptjs, Vitest + Supertest, React + Lucide Icons.

**Spec:** User request (2026-12-01): Restore JSON backup produced by `exportDatabaseSnapshot()` in `backend/src/services/backup.service.ts` safely across both local/Electron and Vercel + Neon deployments.

## Global Constraints

- Strict Zod validation on snapshot payload (`meta.app === 'Fizz & Brew POS'`, `meta.version === 1`, and all 31 `data.*` arrays).
- Super Admin RBAC (`UserRole.SUPER_ADMIN`) + `bcrypt.compare` verification of `adminPassword` against the authenticated admin's active password hash before any database mutation.
- Atomic `prisma.$transaction(..., { timeout: 60000, maxWait: 10000 })` so any constraint or data error rolls back the entire database with zero partial state.
- Concurrency guard (`isBackupOrRestoreRunning`) preventing overlapping backup/restore executions.
- Sanitized HTTP error responses (no stack traces or internal Prisma SQL leaked to client).
- Body size cap (`4mb`) compatible with Vercel Serverless 4.5 MB payload limit; invalidate all `analyticsCache` entries on success.
- Preserve existing `BackupConfig` and `BackupLog` history across restore so audit trail is never erased.

## Review Focus

- **Corrupt / wrong-app / wrong-version JSON file:** Uploading an arbitrary JSON file or non-POS export must return `400` from Zod validation before any `deleteMany` runs.
- **Self-referencing `Unit.baseUnitId` FK order:** Units with `baseUnitId` (e.g., `L -> ml`, `kg -> g`) must not fail on delete or insert; clear `baseUnitId` before deleting units, and insert base units (`baseUnitId === null`) before derived units.
- **Invalid admin password:** Submitting a wrong `adminPassword` must return `401` and leave the live database completely untouched.
- **Empty `users` array in snapshot:** Reject any snapshot where `data.users.length === 0` (`400`) so an admin cannot lock everyone out of the POS.
- **Oversized JSON body (>4MB) or concurrent restore:** Oversized payloads must fail cleanly with `413` JSON error, and concurrent restore calls must return `409` without mutating data.

---

## File Structure

- Modify: `backend/src/services/backup.service.ts` — Export `BackupSnapshotSchema`, `BackupSnapshot`, `isBackupOrRestoreInProgress()`, and `restoreDatabaseSnapshot(snapshot: BackupSnapshot)`.
- Modify: `backend/src/controllers/backup.controller.ts` — Add `restoreBackup(req, res)` handler with Zod request validation, `bcrypt` password verification, and sanitized error handling.
- Modify: `backend/src/routes/api.ts` — Register `POST /admin/backup/restore` with `express.json({ limit: '4mb' })`, `authRateLimiter`, `requireAuth`, and `requireRole([UserRole.SUPER_ADMIN])`.
- Create: `backend/tests/backupRestore.test.ts` — Unit + Supertest integration tests covering validation, auth/password check, FK-safe roundtrip restore, self-referencing `Unit`, and rollback on failure.
- Modify: `pos-frontend/src/components/admin/BackupSettingsPanel.tsx` — Add "Restore from JSON Snapshot" card with file picker, client-side metadata/counts preview, admin password modal/input, and reload-on-success feedback.

---

### Task 1: Snapshot Schema Validation & Atomic Restore Service

**Files:**
- Modify: `backend/src/services/backup.service.ts:1-60` and append restore helpers at end of file
- Test: `backend/tests/backupRestore.test.ts`

**Interfaces:**
- Consumes: `prisma` (`backend/src/db/prisma`), `analyticsCache` invalidators (`menuCache`, `tablesCache`, `invalidatePromotionsCache`, `taxConfigCache`, `loyaltyConfigCache`, `invalidateAnalyticsCache` from `backend/src/services/analyticsCache`)
- Produces:
  - `export const BackupSnapshotSchema: z.ZodObject<...>`
  - `export type BackupSnapshot = z.infer<typeof BackupSnapshotSchema>`
  - `export function isBackupOrRestoreInProgress(): boolean`
  - `export async function restoreDatabaseSnapshot(rawSnapshot: unknown): Promise<{ restoredAt: string; counts: { users: number; categories: number; products: number; orders: number; shifts: number } }>`

- [ ] **Step 1: Write failing unit/integration tests for `BackupSnapshotSchema` and `restoreDatabaseSnapshot`**

Create `backend/tests/backupRestore.test.ts` with tests:
1. `rejects invalid snapshot structure or wrong meta.app` — calls `restoreDatabaseSnapshot({ meta: { app: 'Other', version: 1 }, data: {} })` and asserts rejection with validation error.
2. `rejects snapshot with empty users array` — passes valid shape with `data.users: []` and asserts rejection (`users` must not be empty).
3. `roundtrips exportDatabaseSnapshot() -> restoreDatabaseSnapshot() atomically including self-referencing Units` — snapshots current DB via `exportDatabaseSnapshot()`, mutates/creates a temporary category, calls `restoreDatabaseSnapshot(JSON.parse(json))`, and asserts the temporary category is gone and original counts match.

- [ ] **Step 2: Run test to verify it fails**

Run: `node node_modules/vitest/vitest.mjs run backend/tests/backupRestore.test.ts`
Expected: FAIL with `restoreDatabaseSnapshot is not exported` / `Cannot find module`.

- [ ] **Step 3: Implement `BackupSnapshotSchema` and `restoreDatabaseSnapshot` in `backend/src/services/backup.service.ts`**

- Add `zod` import and cache invalidators from `../services/analyticsCache`.
- Define `BackupSnapshotSchema` checking `meta.app === 'Fizz & Brew POS'`, `meta.version === 1`, `meta.exportedAt` string, and `data` containing all 31 table arrays (`z.array(z.record(z.any()))`), with `data.users.min(1)`.
- Share lock flag `isBackupRunning` (also expose `isBackupOrRestoreInProgress()`) so backup and restore are mutually exclusive.
- Inside `prisma.$transaction(async (tx) => { ... }, { timeout: 60000, maxWait: 10000 })`:
  1. Clear `Unit.baseUnitId` (`tx.unit.updateMany({ data: { baseUnitId: null } })`) before deleting.
  2. Delete all 31 tables in strict child-to-parent FK order (`orderItemModifier`, `orderAuditLog`, `orderItem`, `order`, `cashMovement`, `stockLog`, `vendorLedgerEntry`, `vendorReturnItem`, `vendorReturn`, `vendorPayment`, `purchaseInvoiceItem`, `purchaseInvoice`, `shift`, `productModifierGroup`, `recipeItem`, `recipe`, `modifier`, `productVariant`, `product`, `modifierGroup`, `category`, `ingredient`, `supplier`, `customer`, `promotion`, `diningTable`, `unit`, `loyaltyConfig`, `taxConfig`, `systemCounter`, `user`).
  3. Insert all 31 tables in strict parent-to-child FK order using `createMany({ data })` (skipping empty arrays). For `unit`, insert base units (`!u.baseUnitId`) first, then derived units (`Boolean(u.baseUnitId)`).
- After transaction commits, invalidate `menuCache`, `tablesCache`, `invalidatePromotionsCache()`, `taxConfigCache`, `loyaltyConfigCache`, `invalidateAnalyticsCache()`, and return `{ restoredAt, counts }`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node node_modules/vitest/vitest.mjs run backend/tests/backupRestore.test.ts`
Expected: PASS (all 3 tests green).

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/backup.service.ts backend/tests/backupRestore.test.ts
git commit -m "feat(backup): add validated atomic restoreDatabaseSnapshot service"
```

---

### Task 2: Restore API Controller & Route (`POST /api/admin/backup/restore`)

**Files:**
- Modify: `backend/src/controllers/backup.controller.ts:1-114`
- Modify: `backend/src/routes/api.ts:181-221`
- Test: `backend/tests/backupRestore.test.ts`

**Interfaces:**
- Consumes: `BackupSnapshotSchema`, `restoreDatabaseSnapshot`, `isBackupOrRestoreInProgress` (`backend/src/services/backup.service`), `bcrypt` (`bcryptjs`), `prisma.user` (`backend/src/db/prisma`)
- Produces:
  - `export async function restoreBackup(req: Request, res: Response): Promise<void>`
  - Route: `POST /api/admin/backup/restore` accepting `{ adminPassword: string, snapshot: BackupSnapshot }` and returning `{ success: true, restoredAt, counts }`

- [ ] **Step 1: Add failing Supertest API tests to `backend/tests/backupRestore.test.ts`**

Add `describe('POST /api/admin/backup/restore', ...)` tests:
1. `blocks unauthenticated (401) and non-admin COUNTER (403) callers`.
2. `rejects wrong adminPassword with 401 without mutating DB`.
3. `rejects malformed snapshot JSON with 400`.
4. `restores valid snapshot with valid adminPassword and returns 200 with counts`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node node_modules/vitest/vitest.mjs run backend/tests/backupRestore.test.ts`
Expected: FAIL with `404` on `/api/admin/backup/restore`.

- [ ] **Step 3: Implement `restoreBackup` in `backend/src/controllers/backup.controller.ts` and wire route in `backend/src/routes/api.ts`**

- In `backup.controller.ts`:
  - Validate body with `z.object({ adminPassword: z.string().min(1), snapshot: BackupSnapshotSchema })`. Return `400` on invalid input.
  - Check `isBackupOrRestoreInProgress()` → return `409` if busy.
  - Look up `req.user?.userId` in `prisma.user`; verify `user?.isActive` and `await bcrypt.compare(adminPassword, user.passwordHash)` → return `401` if invalid.
  - Call `await restoreDatabaseSnapshot(snapshot)` and return `200 { success: true, ...result }`. Catch errors and return sanitized `500 { error: 'Failed to restore backup' }` without internal stack leakage.
- In `backend/src/routes/api.ts`:
  - Import `express` and `restoreBackup`.
  - Register `router.post('/admin/backup/restore', authRateLimiter, requireAuth, requireRole([UserRole.SUPER_ADMIN]), express.json({ limit: '4mb' }), restoreBackup)`.
  - Ensure `backend/src/app.ts` `express.json()` runs globally, or mount `/admin/backup/restore` with `express.json({ limit: '4mb' })` *before* global `express.json()` in `app.ts` (note: in Express, if global `app.use(express.json())` runs first with default 100kb limit, it will reject >100kb before reaching the router — so update `app.use(express.json({ limit: '4mb' }))` or add a route-specific middleware in `app.ts`!). Handle `PayloadTooLargeError` cleanly in `app.ts` global error handler (`413`).

- [ ] **Step 4: Run test to verify it passes**

Run: `node node_modules/vitest/vitest.mjs run backend/tests/backupRestore.test.ts`
Expected: PASS (all 7 tests green).

- [ ] **Step 5: Commit**

```bash
git add backend/src/controllers/backup.controller.ts backend/src/routes/api.ts backend/src/app.ts backend/tests/backupRestore.test.ts
git commit -m "feat(backup): add RBAC-protected POST /api/admin/backup/restore endpoint"
```

---

### Task 3: Frontend Restore UI in `BackupSettingsPanel.tsx`

**Files:**
- Modify: `pos-frontend/src/components/admin/BackupSettingsPanel.tsx:1-420`

**Interfaces:**
- Consumes: `POST /api/admin/backup/restore` (`{ adminPassword: string, snapshot: unknown }`)
- Produces: UI card `"Restore from JSON Snapshot"` inside `BackupSettingsPanel`

- [ ] **Step 1: Add snapshot file parser & preview state to `BackupSettingsPanel.tsx`**

- Add state: `restoreFileName`, `parsedSnapshot`, `restorePreview` (`{ exportedAt, products, orders, shifts } | null`), `adminPassword`, `restoring`, and `showConfirmRestore`.
- Add `<input type="file" accept=".json,application/json" />` handler that reads the selected file via `FileReader` / `file.text()`, parses JSON, validates `meta?.app === 'Fizz & Brew POS'` and `data` presence client-side, rejects files > 4 MB with a clear inline error, and displays snapshot timestamp + summary counts (`products`, `orders`, `shifts`, `users`).

- [ ] **Step 2: Add admin password confirmation & restore submit handler**

- Display a clear warning banner: *"Restoring will replace all current menu, orders, shifts, and inventory data with this snapshot."*
- Require entering the Super Admin password before enabling the **Confirm & Restore Database** button.
- Call `POST ${API_BASE}/admin/backup/restore` with `{ adminPassword, snapshot: parsedSnapshot }` and `getAuthHeaders()`.
- On success: clear form state, show success alert with restored counts, refresh backup config/history via `loadData()`, and prompt/trigger page reload so POS/menu state refreshes cleanly.

- [ ] **Step 3: Verify TypeScript & Vite production build**

Run: `npm run build --workspace=backend && npm run build --workspace=pos-frontend`
Expected: Both builds exit with code `0` and zero TypeScript errors.

- [ ] **Step 4: Commit**

```bash
git add pos-frontend/src/components/admin/BackupSettingsPanel.tsx
git commit -m "feat(pos-frontend): add JSON snapshot restore UI with password confirmation"
```

---

## Self-Review Checklist (Completed)

- **Spec coverage:** Validates JSON snapshot, verifies Super Admin + password, runs atomic Prisma transaction with FK order, invalidates caches, works on Vercel (4MB limit, no disk writes), adds Admin UI.
- **Step scan:** Every step specifies exact files, signatures, constraints, commands, and expected outputs.
- **Type consistency:** `BackupSnapshotSchema`, `BackupSnapshot`, `isBackupOrRestoreInProgress`, `restoreDatabaseSnapshot`, `restoreBackup` match across all 3 tasks.
- **Review Focus coverage:** Wrong `meta.app`, empty `users`, self-referencing `Unit`, invalid password, and >4MB / concurrent restore all have explicit assertions/handling.

