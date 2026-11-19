# Module 02: Auth, RBAC & Shift Management

## 1. Authentication, Staff Management & Security

- **JWT Based Stateless Auth:**
  - Token payload: `{ userId, username, role, activeShiftId }`.
  - Roles: `SUPER_ADMIN`, `COUNTER`, `WAITER`, `BARISTA`.
- **Super Admin Staff Management Screen:**
  - Accessible ONLY by `SUPER_ADMIN`.
  - CRUD operations on Users:
    - Add New Staff: Name, unique Username, Role, and initial Password.
    - Reset Password: Admin can reset any cashier's or waiter's password anytime.
    - Deactivate Staff: 1-click toggle `is_active: false` when an employee leaves.
    - Security: All passwords hashed with salted `bcrypt` (12 rounds).
- **Admin Password Authorization Modal:**
  - Replaces numeric PIN with Super Admin Password.
  - Used for rapid in-session managerial approvals (voiding orders, applying custom manual discounts, drawer adjustments).
  - A clean password dialog appears directly over the cashier's active screen.
  - Super Admin types their password.
  - Endpoint: `POST /api/auth/verify-admin-password` verifies against Super Admin's bcrypt hash without logging the cashier out.
  - Action executes immediately and creates an immutable audit trail (`admin_authorized_by_id`).

## 2. Shift Management Workflow
1. **Shift Start (Opening the Register):**
   - Cashier enters their credentials.
   - Screen prompts for "Starting Float / Opening Cash" in drawer (e.g. 5,000 PKR).
   - If a previous shift is still marked `OPEN` on the counter, system warns and prompts closure or admin intervention.
   - Database creates `Shift` with `status: OPEN`.
2. **In-Shift Cash In / Cash Out (Petty Cash Tracking):**
   - Whenever money is taken out of drawer (for lunch, milk, vendor payment) or put into drawer (adding small change):
   - Cashier or Staff selects `Cash Out` / `Cash In`.
   - Mandatory Fields: Amount + Reason (Category + Description) + Employee Name.
   - Audit entry saved in `CashMovement`.
3. **Shift Closing & Reconciliation:**
   - At end of shift, Cashier clicks "End Shift".
   - Cashier is prompted to count physical cash in drawer and enter **Counted Cash**.
   - System calculates:
     `Expected Cash = Opening Float + Sum(Cash Sales) + Sum(Cash In) - Sum(Cash Out)`.
     `Variance = Counted Cash - Expected Cash`.
   - If `Variance != 0`, system highlights **OVER** or **SHORT** in red/orange and prompts for an explanatory note.
### 4. Multi-Shift Lifecycle & Daily Master Rollup
- **Individual Cashier Shifts:**
  - Cashier A opens Morning Shift (e.g., 8:00 AM - 4:00 PM) with their opening float (e.g., 5,000 PKR).
  - Cashier A closes shift with counted cash; system computes personal variance (Over/Short) and prints Shift Slip (X-Report).
  - Cashier B takes over for Evening Shift (e.g., 4:00 PM - 12:00 AM), verifies/enters their new opening float, and operates independently.
- **Daily Master Rollup (Z-Report):**
  - Super Admin dashboard provides a 1-click consolidated Daily Master Summary aggregating all shifts for that calendar day:
    $$\text{Total Daily Sales} = \sum \text{Shift Net Sales}$$
    $$\text{Total Cash Movement} = \sum \text{Cash In} - \sum \text{Cash Out}$$
    $$\text{Total Daily Variance} = \sum \text{Shift Variances}$$

