# Module 07: Reports, Analytics & Audit Trail

## 1. Core Reports Required by Client

### A. Staff Sales & Shift Performance
- Total revenue generated per staff member (Cashier vs Waiter).
- Shift duration, start time, end time, and cash variance (Over/Short) history per cashier.
- Orders served per employee.

### B. Product & Category Velocity (Top-Selling Items)
- Ranked list of best-selling products by quantity and revenue.
- Slow-moving items analysis (dead stock identification).
- Peak hour heatmap (which hours of the day generate maximum coffee orders).

### C. Inventory Depletion & Low Stock Alerts
- Real-time stock status of all base ingredients (Milk, Beans, Syrups, Cups).
- Visual warning banners when stock drops below `low_stock_threshold`.
- Ingredients with highest spoilage/wastage cost.

### D. Financial P&L Estimate (Scope 1)
- Gross Sales - Discounts = Net Revenue.
- Net Revenue - Recipe COGS = Gross Margin.
- Gross Margin - Cash-Out Petty Expenses (Lunch, minor maintenance) = Net Operational Cashflow.

## 2. Immutable Audit Trail
- Every critical action logged with:
  `{ timestamp, userId, role, action, targetEntity, oldValues, newValues, adminPinAuthorizedBy, ipAddress }`
- Prevents post-order tampering, unrecorded cash withdrawals, and inventory leakage.

