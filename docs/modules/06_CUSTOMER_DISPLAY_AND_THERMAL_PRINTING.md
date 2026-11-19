# Module 06: Hardware Integration (Thermal Printing & Customer Facing Display)

## 1. Customer Facing Display Architecture
- **Hardware Connection:** Secondary monitor plugged into Cashier PC via HDMI/DP (Extended Desktop mode).
- **Frontend Route:** `/customer-display` opened in the secondary monitor (in full-screen or borderless window).
- **Communication Bridge:**
  - Uses modern browser `BroadcastChannel("fizz_brew_channel")` API.
  - Zero network overhead, works completely offline without web sockets or server trips.
  - Falls back to server WebSocket if multi-device display (e.g. tablet on customer counter) is configured.
- **Display States:**
  1. **Idle State:** Fizz & Brew coffee shop logo, aesthetic welcome graphic, current promotions/combos carousel.
  2. **Active Order State:**
     - Left side: List of items added in real-time with quantity, price, and modifier chips.
     - Right side: Subtotal, Discounts applied, Grand Total, Order Token #.
  3. **Payment Completed State:**
     - Big green success checkmark with "Thank you for visiting Fizz & Brew!", change due amount (if cash), and bill summary. Returns to Idle after 8 seconds.

---

## 2. ESC/POS Thermal Printing Architecture

### Slip Templates (80mm / 58mm Thermal standard)

#### A. Kitchen Order Token (KOT) - For Barista
```
================================
         FIZZ & BREW
         * KITCHEN *
================================
Token #: #042       Table: T-04
Date: 19-Nov-2026   Time: 14:23
Server: Ahmed (Waiter)
--------------------------------
QTY  ITEM
[2]  Iced Spanish Latte
     * Extra Espresso Shot
     * Less Sugar
[1]  Caramel Frappe
     * Whipped Cream
--------------------------------
Notes: Serve together
================================
```

#### B. Customer Receipt
```
================================
         FIZZ & BREW
     Specialty Coffee & Bakes
      F-11 Markaz, Islamabad
        Tel: +92 300 1234567
================================
Receipt #: INV-2026-0042
Token #: #042
Date: 19-Nov-2026   Time: 14:25
Cashier: Bilal (Shift #12)
Customer: Walk-in (0321-xxxxxxx)
--------------------------------
QTY  ITEM                  PRICE
 2   Iced Spanish Latte    1,400
     + Extra Shot            150
 1   Caramel Frappe          850
--------------------------------
Subtotal:                  2,400
Discount (STUDENT10 10%):   -240
--------------------------------
TOTAL PAYABLE:         PKR 2,160
Payment Method:             CASH
Cash Tendered:         PKR 3,000
Change Returned:         PKR 840
--------------------------------
     Thank you for your visit!
      Follow us @fizzandbrew
================================
```

### Printing Implementation Strategy
- **Layer 1 (Local Bridge / Electron Silent Print):**
  - Node.js native ESC/POS thermal command generator using standard ESC/POS protocol (`\x1b\x40`, `\x1b\x61\x01`, etc.).
  - Sends directly to USB printer port or Windows Printer Spooler silently without any dialog popup.
- **Layer 2 (Browser Fallback):**
  - Clean HTML print stylesheet `@media print` with 80mm roll width formatting for fallback browser printing.

