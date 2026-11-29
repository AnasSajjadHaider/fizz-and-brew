# Fizz & Brew POS — Release & Revision Runbook

This guide documents how to build, update, and ship new revisions of the **All-in-One Offline Windows Desktop App** (`Fizz & Brew POS Setup X.Y.Z.exe`).

## Architecture Overview
- **Frontend:** `pos-frontend/` (React + Vite + Electron)
- **Backend:** `backend/` bundled via `esbuild` into `backend/bundle/server.cjs`
- **Local Database:** Portable PostgreSQL 16 (`pos-frontend/pgsql/`), initialized at `%APPDATA%\Fizz & Brew POS\pgdata` on port `5433` (`fizzbrew` DB).
- **Client Data Safety:** Client data lives in `%APPDATA%\Fizz & Brew POS\pgdata`, completely separate from the install directory. Installing a newer `.exe` preserves all existing client data.

---

## Standard Revision Build Steps (UI / Backend Logic Changes)

1. **Make & verify code changes** in `backend/` and/or `pos-frontend/`:
   ```powershell
   cd backend; npm run build
   cd ../pos-frontend; npm run build
   ```
2. **Bump version** in `pos-frontend/package.json` (e.g. `"1.0.0"` -> `"1.0.1"`).
3. **Re-bundle backend** into `backend/bundle/server.cjs`:
   ```powershell
   node node_modules/esbuild/bin/esbuild backend/dist/server.js --bundle --platform=node --target=node20 --format=cjs --external:@prisma/client --outfile=backend/bundle/server.cjs
   ```
4. **Build the Windows `.exe` installer**:
   ```powershell
   Remove-Item -Recurse -Force pos-frontend/release -ErrorAction SilentlyContinue
   cd pos-frontend
   npm run electron:build
   ```
5. **Deliver** `pos-frontend/release/Fizz & Brew POS Setup X.Y.Z.exe` to the client (Next -> Next -> Install).

---

## If `backend/prisma/schema.prisma` Changed (New Tables / Columns)

1. Regenerate Prisma client & `schema.sql`:
   ```powershell
   cd backend; node ../node_modules/prisma/build/index.js generate
   cd ..; node node_modules/prisma/build/index.js migrate diff --from-empty --to-schema-datamodel backend/prisma/schema.prisma --script > backend/bundle/schema.sql
   ```
2. **Important for existing clients:** `pos-frontend/electron/main.cjs` only runs `schema.sql` when `fizzbrew` DB is created for the first time. For existing client DBs, add an idempotent SQL migration step (`ALTER TABLE ... ADD COLUMN IF NOT EXISTS ...` / `CREATE TABLE IF NOT EXISTS ...`) in `main.cjs` on startup after `pg_isready` succeeds.
3. Re-bundle `seed.cjs` / `seed-menu.cjs` if seed data changed:
   ```powershell
   node node_modules/esbuild/bin/esbuild backend/prisma/seed.ts --bundle --platform=node --target=node20 --format=cjs --external:@prisma/client --outfile=backend/bundle/seed.cjs
   node node_modules/esbuild/bin/esbuild backend/src/scripts/seedNewMenu.ts --bundle --platform=node --target=node20 --format=cjs --external:@prisma/client --outfile=backend/bundle/seed-menu.cjs
   ```
4. Build the `.exe` installer as above.

---

## Security Note Before Sharing `.exe` Externally
- `main.cjs` overrides `DATABASE_URL` with `postgresql://postgres@127.0.0.1:5433/fizzbrew` at runtime, so shops never share a database.
- Before distributing to external shops, ensure `backend/.env` does not contain any private cloud `DATABASE_URL` credentials (only `JWT_SECRET` is needed).

