# Module 05: POS Accounting, Petty Cash & Shift Reconciliation (Scope 1)

## 1. Cash Drawer Math & Formulae

Every shift maintains strict financial accounting:

1. **Total Cash Collected from Sales:**
   $$\text{Cash Sales} = \sum (\text{amount\_paid\_cash from all PAID orders in current shift})$$
   *(Accounts for both pure Cash transactions and the Cash portion of Split-Payment orders).*

2. **Total Card / Digital Sales:**
   $$\text{Card Sales} = \sum (\text{amount\_paid\_card in current shift})$$
   $$\text{Digital Sales} = \sum (\text{amount\_paid\_digital in current shift})$$

3. **Petty Cash Out:**
   $$\text{Total Cash Out} = \sum \text{CashMovement where type = CASH\_OUT and shift\_id = current}$$
   *(e.g., Staff Lunch = 600 PKR, Emergency Milk = 350 PKR)*

4. **Petty Cash In:**
   $$\text{Total Cash In} = \sum \text{CashMovement where type = CASH\_IN and shift\_id = current}$$
   *(e.g., Cashier adding change notes = 1,000 PKR)*

5. **Expected Physical Cash in Drawer:**
   $$\text{Expected Cash} = \text{Opening Float} + \text{Cash Sales} + \text{Total Cash In} - \text{Total Cash Out}$$

6. **Shift Cash Variance:**
   $$\text{Variance} = \text{Counted Cash} - \text{Expected Cash}$$
   - If $\text{Variance} > 0$: **Cash Over** (Excess cash found in drawer).
   - If $\text{Variance} < 0$: **Cash Short** (Cash missing / shortage in drawer).
   - If $\text{Variance} = 0$: **Balanced**.

## 2. Cost of Goods Sold (COGS) Calculation
For every item sold:
$$\text{Item COGS} = \sum_{\text{ingredients}} (\text{Quantity Used} \times \text{Ingredient Unit Cost}) + \sum_{\text{modifiers}} (\text{Modifier Quantity} \times \text{Unit Cost})$$

- **Gross Profit per Product:**
  $$\text{Gross Profit} = \text{Selling Price} - \text{Item COGS}$$
- **Shift Gross Margin:**
  $$\text{Shift Gross Profit} = \text{Total Net Sales} - \text{Total COGS}$$

## 3. Daily Shift Summary Slip (Z-Report Printout)
Thermal slip printed upon shift closure showing:
- Shift Start Time, End Time, Cashier Name.
- Opening Float.
- Total Sales (Cash vs Card vs Split).
- Cash In entries list (amounts + reasons).
- Cash Out entries list (amounts + reasons).
- Expected Cash vs Counted Cash.
- Final Variance (Over/Short).
- Cashier Signature Line & Manager Signature Line.

