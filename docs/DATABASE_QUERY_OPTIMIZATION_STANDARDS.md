# Database Query Optimization & Performance Standards
**Project:** Fizz & Brew (Coffee Shop POS & Management System)  
**Database Stack:** Neon Serverless PostgreSQL (AWS us-east-2) + Prisma ORM 5.x + Node.js/Express

---

## 1. Executive Summary & Geographic Latency Reality

### The "Geography Penalty" Rule
Fizz & Brew operates with client terminals in Pakistan while utilizing Neon Serverless PostgreSQL hosted in AWS `us-east-2` (Ohio). 
- **1 Network Roundtrip (RTT):** ~220ms – 320ms.
- **Sequential Anti-Pattern:** Executing 4 queries serially (`await q1; await q2; await q3; await q4;`) causes an unavoidable **1.0 – 1.3 second delay**, even if Postgres executes each query in under 2ms.
- **The Golden Architecture Law:**  
  > **Minimizing Network Roundtrips (RTT) is 10x more impactful than shaving microseconds off internal CPU sorting.**  
  > Every database interaction must be designed to execute in **1 single RTT** whenever possible.

---

## 2. The 10 Industry Standards & Optimization Laws

### Law 1: Parallelize Independent Queries with `Promise.all()`
Never execute independent reads serially. Firing them concurrently collapses multiple network roundtrips into a single roundtrip.

```typescript
// ❌ ANTI-PATTERN: Serial execution (3 Roundtrips = ~900ms delay)
const todayOrders = await prisma.order.findMany({ where: { createdAt: { gte: startOfDay } } });
const ingredients = await prisma.ingredient.findMany({ where: { isActive: true } });
const activeShifts = await prisma.shift.count({ where: { status: 'OPEN' } });

// ✅ INDUSTRY STANDARD: Concurrent execution (1 Roundtrip = ~280ms total)
const [todayOrders, ingredients, activeShifts] = await Promise.all([
  prisma.order.findMany({
    where: { status: 'PAID', createdAt: { gte: startOfDay } },
    select: { grandTotal: true, amountPaidCash: true, amountPaidCard: true },
  }),
  prisma.ingredient.findMany({
    where: { isActive: true },
    select: { id: true, currentStock: true, lowStockThreshold: true },
  }),
  prisma.shift.count({
    where: { status: 'OPEN' },
  }),
]);
```

---

### Law 2: Strict Projection (Banning `SELECT *` & Unbounded Relations)
Never query unneeded columns or unconstrained nested relations over the WAN.
- Text, blobs, hashed passwords, audit JSON, and timestamps unnecessarily inflate wire transfer payloads and prevent Postgres from performing **Index-Only Scans**.
- Always specify explicit `select: { ... }` blocks.

```typescript
// ❌ ANTI-PATTERN: Over-fetching entire user and relation tree
const users = await prisma.user.findMany(); // Fetches passwordHash, updatedAt, full blobs

// ✅ INDUSTRY STANDARD: Lean projection
const users = await prisma.user.findMany({
  select: {
    id: true,
    name: true,
    username: true,
    role: true,
    isActive: true,
  },
  orderBy: { createdAt: 'asc' },
});
```

---

### Law 3: Zero N+1 Queries (Batching & Dataloader Pattern)
Never fetch related records inside a `map()`, `forEach()`, or loop.

```typescript
// ❌ ANTI-PATTERN: N+1 queries (1 query + N queries for items)
const orders = await prisma.order.findMany({ take: 20 });
for (const order of orders) {
  const items = await prisma.orderItem.findMany({ where: { orderId: order.id } }); // N roundtrips!
}

// ✅ INDUSTRY STANDARD: Single joined or batched query
const orders = await prisma.order.findMany({
  take: 20,
  include: {
    items: {
      select: { id: true, quantity: true, unitPrice: true, variant: { select: { name: true } } },
    },
  },
});
```

---

### Law 4: Ultra-Lean Atomic Transactions
Database locks in PostgreSQL block concurrent writes. A transaction must execute exclusively pure SQL statements and finish in under 20ms.
- **Rule:** Never execute HTTP calls, bcrypt hashing, image uploads, or complex calculations **inside** a `prisma.$transaction()`.
- Prepare all data in Node.js memory *before* entering the transaction.

```typescript
// ❌ ANTI-PATTERN: Long-running transaction with external work
await prisma.$transaction(async (tx) => {
  const hash = await bcrypt.hash(password, 10); // Heavy CPU inside DB transaction!
  await notifyWebhook(orderId);                 // Network I/O holds DB lock open!
  await tx.order.create(...);
});

// ✅ INDUSTRY STANDARD: Compute first, execute atomic writes in microseconds
const hash = await bcrypt.hash(password, 10);
await prisma.$transaction([
  prisma.order.update({ where: { id: orderId }, data: { status: 'PAID' } }),
  prisma.ingredient.update({ where: { id: milkId }, data: { currentStock: { decrement: 250 } } }),
]);
```

---

### Law 5: Equality-Range-Sort (ESR) Indexing Rule
When indexing composite keys in PostgreSQL, follow the **Equality -> Sort -> Range** convention:
1. **Equality columns:** Filtered with `=` (e.g. `status`, `userId`, `storeId`).
2. **Range columns:** Filtered with `<`, `>`, `BETWEEN`, `gte` (e.g. `createdAt`).
3. **Sort columns:** Matching the `ORDER BY` clause.

**Example for Orders Table:**
```sql
-- Optimal index for: WHERE status = 'PAID' AND createdAt >= '2026-11-19' ORDER BY createdAt DESC
CREATE INDEX idx_orders_status_created ON "Order" (status, "createdAt" DESC);
```

---

### Law 6: Partial / Filtered Indexes for Hot State
95% of queries on the counter POS target active/open state (e.g. `status = 'OPEN'` shifts, `status = 'PUNCHED'` active kitchen orders). Indexing millions of historic closed records wastes memory.

```sql
-- Partial index: Only indexes unpaid active orders (extremely small, fits entirely in RAM)
CREATE INDEX idx_active_kitchen_orders ON "Order" ("tableNumber", "createdAt") 
WHERE status = 'PUNCHED';

-- Partial index for active shifts
CREATE INDEX idx_open_shifts ON "Shift" ("userId") 
WHERE status = 'OPEN';
```

---

### Law 7: Cursor-Based Pagination (Banning `OFFSET` on Large Tables)
`OFFSET 10000` forces PostgreSQL to scan 10,000 rows, discard them, and return the next 50 rows. Performance degrades linearly ($O(N)$).
- **Rule:** Use Keyset / Cursor Pagination with indexed IDs or timestamps ($O(1)$).

```typescript
// ❌ ANTI-PATTERN: High offset pagination
const page50 = await prisma.order.findMany({ skip: 5000, take: 50 });

// ✅ INDUSTRY STANDARD: Keyset / Cursor pagination
const nextPage = await prisma.order.findMany({
  take: 50,
  skip: 1, // Skip cursor itself
  cursor: { id: lastSeenOrderId },
  orderBy: { id: 'desc' },
});
```

---

### Law 8: Multi-Tier Caching (SWR + In-Memory RAM Telemetry)
For frequently requested read-heavy endpoints that rarely change second-by-second (e.g., Catalog Menu, Daily Analytics, Shift Totals):
1. **Frontend SWR (Stale-While-Revalidate):** Initialize state from `sessionStorage` in **0ms**; re-fetch silently in background.
2. **Backend Short-TTL Memory Cache:** Cache query output in Node.js memory for 5–10 seconds. Return in **1ms** for rapid refreshes.
3. **Event-Driven Cache Invalidation:** When a mutation occurs (e.g. `adjustInventory`, `payOrder`), immediately invalidate the corresponding memory cache key.

---

### Law 9: Connection Pooling Discipline (Neon + PgBouncer)
Neon provides two distinct connection strings:
- **Pooled URL (`DATABASE_URL` with `-pooler` suffix):** Mandatory for all Express API requests. Connects through PgBouncer connection multiplexer to avoid serverless connection exhaustion.
- **Unpooled Direct URL (`DATABASE_URL_UNPOOLED`):** Used strictly for migrations (`prisma migrate`, `prisma db push`) and advisory lock commands.

---

### Law 10: Atomic Single-Statement Stock Updates (`increment`/`decrement`)
Never read a balance into JavaScript, calculate in memory, and write it back. This causes race conditions and lost updates under concurrent peak orders.

```typescript
// ❌ ANTI-PATTERN: Read-Modify-Write Race Condition
const ing = await prisma.ingredient.findUnique({ where: { id } });
const newStock = Number(ing.currentStock) - 250;
await prisma.ingredient.update({ where: { id }, data: { currentStock: newStock } });

// ✅ INDUSTRY STANDARD: Atomic Database-Level Decrement
await prisma.ingredient.update({
  where: { id },
  data: {
    currentStock: {
      decrement: 250, // Executed atomically in PostgreSQL engine: currentStock = currentStock - 250
    },
  },
});
```

---

## 3. Fizz & Brew Mandatory Pre-Query Verification Checklist

Before writing or approving any database code in Fizz & Brew, verify that every item below is satisfied:

| Check | Requirement | Verified? |
|---|---|---|
| **1. Roundtrip Minimization** | Are all independent reads grouped inside `Promise.all()`? | [ ] |
| **2. Lean Projection** | Is explicit `select: { ... }` used instead of unbounded fetching? | [ ] |
| **3. Zero N+1 Loops** | Are all child relations retrieved in single batched or relational calls? | [ ] |
| **4. Atomic Stock Updates** | Are stock deductions using `{ increment / decrement }` inside a clean transaction? | [ ] |
| **5. Network-Free Tx** | Are all hashes, external calls, and heavy computations kept OUTSIDE `$transaction`? | [ ] |
| **6. Index Alignment** | Does the query filter on indexed fields (e.g., `status`, `userId`, `sku`, `createdAt`)? | [ ] |
| **7. SWR Frontend Cache** | Does the frontend view render from local cache instantly on page refresh? | [ ] |

---

## 4. Maintenance & Continuous Monitoring
- Run `EXPLAIN (ANALYZE, BUFFERS)` on any query exceeding 50ms execution time on the Neon database dashboard.
- Keep the Graphify knowledge graph synchronized after updating database schema or services:
  ```bash
  python -m graphify . --code-only --no-viz
  ```

