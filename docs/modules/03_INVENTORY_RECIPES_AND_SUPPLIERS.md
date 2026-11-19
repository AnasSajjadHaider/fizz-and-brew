# Module 03: Inventory, Recipes, Unit Conversion & Suppliers

## 1. Unit Conversion Engine
- **Base Units:**
  - Volume: `ml` (milliliter)
  - Mass: `g` (gram)
  - Count: `pcs` (pieces)
- **Purchase Units & Multipliers:**
  - 1 Liter = 1,000 ml (Multiplier: 1000)
  - 1 Kilogram = 1,000 g (Multiplier: 1000)
  - 1 Milk Carton (12 x 1L) = 12,000 ml (Multiplier: 12000)
  - 1 Pack of Cups = 100 pcs (Multiplier: 100)
- **Purchase Order Flow:**
  - When supplier brings 10 Cartons of Milk @ 3,500 PKR/carton:
    - Stock added = `10 * 12,000 = 120,000 ml`.
    - Cost per ml = `3,500 / 12,000 = 0.2917 PKR/ml`.
    - Moving average cost or latest purchase cost updated for accurate COGS.

## 2. Dynamic Recipe Engine
- Every sellable Product can be linked to a `Recipe`.
- Example: **Frappe (Regular)**
  - Milk: 35 ml
  - Ice: 110 g
  - Frappe Powder: 30 g
  - Ice cream: 90 ml
  - Plastic Cup: 1 pcs
  - Straw: 1 pcs
- **Modifiers Deduction:**
  - Extra Espresso Shot: +18 g Coffee Beans.
  - Almond Milk Substitute: -35 ml Dairy Milk, +35 ml Almond Milk.

## 3. Stock Consumption Trigger & Out-of-Stock Policy
- **When is stock deducted?**
  - Executed atomically when order is paid / finalized.
- **Out-of-Stock / Negative Stock Policy:**
  - **Soft Warning & Negative Stock Allowed:** If an ingredient balance is insufficient in the database (e.g. physical milk delivered but invoice entry was delayed during a busy rush), the system shows a soft warning to cashier/waiter but allows the order to proceed. Stock transitions to negative balance (highlighted in prominent RED alert on the Admin Inventory Dashboard) and automatically re-balances when the purchase order is received. Operational sales are never blocked.

## 4. Manual Out-of-Stock Toggle & Low Stock Alert Engine

### A. 1-Click Manual Out-of-Stock Toggle (Client Requirement)
- In addition to automated recipe deduction, the Admin (and Cashier if granted) has a 1-click **Availability Toggle** (`is_available: true/false`) on every Product and Variant.
- If a machine is down, or staff runs out of packaging:
  - Toggling it OFF immediately greys it out on the Counter POS and Waiter tablet with an "Unavailable" badge.
  - Automatically disables ordering for that item on the customer-facing Website.

### B. Automated Low Stock Threshold Warnings
- Every ingredient has a configurable `low_stock_threshold` (e.g., Milk threshold = 5,000 ml; Coffee Beans = 1,000 g; Large Cups = 50 pcs).
- When physical stock drops below the threshold:
  - Generates a persistent **Low Stock Alert badge** on the Admin Header.
  - Highlights the item in amber/orange in the Inventory monitor.
  - Suggests re-ordering from the linked Supplier with 1 click.

## 5. Wastage & Spoilage Logging
- For dropped cups, curdled milk, test brewing, or machine flushing:
  - Staff logs: Ingredient, Quantity (in base or purchase unit), Reason, Date/Time.
  - Decrements physical stock and logs to Cost of Wastage.

