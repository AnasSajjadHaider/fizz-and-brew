# Separate Next.js `website/` Workspace Calling Express `backend/`

Status: accepted

We are building the customer-facing Fizz & Brew website as a separate `website/` workspace using Next.js (App Router), communicating exclusively with the existing Express `backend/` API rather than accessing PostgreSQL directly or adding public routes inside `pos-frontend/`. This keeps the Electron/POS bundle isolated from customer traffic while supporting SSR/SEO and direct mapping from the project's Framer/Figma Next.js template.

