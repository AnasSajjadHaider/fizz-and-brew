# Module 04: POS, Order Lifecycle & CRUD State Machine

## 1. Order State Machine

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Cashier/Waiter adds items
    DRAFT --> DRAFT: Add/Remove/Update items (freely allowed)
    DRAFT --> PUNCHED: Punch Order / Send to Barista
    PUNCHED --> PUNCHED: Modify item (Only before preparation, logged in audit)
    PUNCHED --> PAID: Cashier collects payment & prints customer receipt
    PUNCHED --> CANCELLED: Customer left / Cancel (Requires Admin PIN + Reason)
    PAID --> REFUNDED_VOID: Post-payment void/refund (Strictly requires Admin PIN + Reason)
    PAID --> [*]
    CANCELLED --> [*]
    REFUNDED_VOID --> [*]
```

## 2. Order Actions & Permissions Matrix

| Action | Allowed Role | Admin PIN Required? | Notes |
| :--- | :--- | :--- | :--- |
| Create Draft Order | Cashier, Waiter, Admin | No | Saved in local state / draft session |
| Modify / Remove Draft Item | Cashier, Waiter, Admin | No | Normal cart editing |
| Punch Order (Print KOT) | Cashier, Waiter, Admin | No | Auto-triggers KOT print on counter |
| Modify Punched Order | Cashier, Admin | Yes (if KOT already printed) | Reprints revised KOT indicating delta |
| Cancel Punched Order | Cashier, Admin | Yes (Always) | Requires reason (e.g. "Customer changed mind") |
| Collect Payment & Finalize | Cashier, Admin | No | Final receipt printed, drawer cash updated |
| Apply Pre-configured Deal/Coupon | Cashier, Waiter, Admin | No | Evaluates validity rules (e.g. STUDENT10) |
| Apply Custom Manual Discount (%) | Cashier | Yes | Prevents unauthorized price cuts |
| Void / Refund Paid Bill | Cashier, Admin | Yes (Strict) | Reverses stock deduction & drawer balance |

## 3. Real-Time Customer Display Synchronization
- As Cashier adds/modifies items in POS cart:
  - Updates are broadcast locally via `BroadcastChannel("fizz_brew_display")` and WebSocket.
  - Customer facing screen (`/customer-display`) renders:
    - Items list with quantities and unit prices.
    - Active modifiers (e.g. "+ Extra Shot").
    - Subtotal, Discounts, Total Payable.
    - Thank-you message and order token number.

## 4. Customer Identification & Walk-in Handling (Both Name & Phone Optional)
- **Default State:** Every order defaults to **"Walk-in Customer"** (anonymous). Cashier does not have to ask questions or type anything during heavy rush.
- **Optional Customer Info Toggle (`F4` or 1-Click):**
  - Allows entering **Customer Phone** (e.g. `03001234567`) and/or **Customer Name** (e.g. `Hamza`).
  - **Both fields are 100% optional.**
  - If phone exists in database, auto-populates/links customer profile; if new, transparently registers customer without interrupting the fast checkout flow.
  - If provided, customer name is printed on the Customer Receipt (`Customer: Hamza`).

