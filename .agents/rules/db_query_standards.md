## Database Query Optimization & Performance Standards

This project uses Neon Serverless PostgreSQL hosted in AWS us-east-2 (Ohio), queried from client terminals with high cross-continent network latency (~250-300ms RTT).

Mandatory Rules for All Database Code:
1. **Never Execute Serial Independent Queries:** Always group independent Prisma reads into `Promise.all([ ... ])` to collapse multiple network roundtrips into a single roundtrip.
2. **Strict Projection:** Always specify `select: { ... }` blocks with only the required fields. Never use unbounded fetches or unconstrained `include: { ... }`.
3. **Zero N+1 Queries:** Never query related models inside `map()`, `forEach()`, or loops. Fetch in a single joined or batched query.
4. **Lean Atomic Transactions:** Database transactions (`prisma.$transaction`) must contain pure SQL operations only. Never execute password hashing (`bcrypt`), external network calls, or heavy memory operations inside `$transaction`.
5. **Atomic Field Updates:** Always use `{ increment: ... }` and `{ decrement: ... }` for stock and numeric balances to prevent race conditions during peak rush.
6. **Multi-Tier Caching:**
   - Frontend reads must use SWR (Stale-While-Revalidate) with `sessionStorage` for 0ms instant renders on refresh.
   - High-frequency backend telemetry reads must use short-TTL memory caching with event-driven invalidation.
7. **Detailed Standards:** Always consult `docs/DATABASE_QUERY_OPTIMIZATION_STANDARDS.md` before adding or modifying any database queries.

