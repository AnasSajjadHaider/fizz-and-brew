# Fizz & Brew - Agent Guidelines & Production Directives

## Core Mission
Deliver a production-ready, bulletproof Point of Sale (POS) & Cafe Management System for Fizz & Brew. The system must operate reliably in a live cafe environment under heavy peak rush, with zero crashes, zero data inconsistencies, and high security.

## Non-Negotiable Directives
1. **No Bloat / Unnecessary Code:** Write only clean, purposeful, production-grade code. Avoid speculative features or dead code.
2. **Concurrency & Race Conditions:**
   - Atomic database transactions (`prisma.$transaction`) for order lifecycle and recipe deductions.
   - Atomic counter increments/decrements (`{ increment: ... }`, `{ decrement: ... }`) to prevent stock/cash drift.
   - Idempotency guards on order punches and payment collections.
3. **Rock-Solid Security:**
   - Strict Zod schema validation on all inputs.
   - Role-Based Access Control (RBAC) and bcrypt verification for critical admin actions (cancellations, discounts, wastage).
   - Sanitized error responses without internal leakages.
4. **Crash Prevention & Resilience:**
   - Complete try/catch coverage and Express error handling middleware.
   - Safe null/undefined checks throughout frontend and backend.
   - React error boundaries to insulate POS panes.
5. **Hardware & Thermal Slip Reliability:**
   - Receipts and KOTs must strictly fit within 80mm (42 columns) and 58mm (32 columns) boundaries.
   - Numbers and prices must NEVER split or wrap across lines.
6. **Git Discipline:**
   - Never push to GitHub without explicit user instruction.

