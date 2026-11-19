# Module 08: UI Design System & Keyboard Navigation Architecture

## 1. Core Visual Directives

### A. Color Palette (Strict 3-Color Constraint)
- **Primary Background:** Warm Off-White / Light Cream (`#FAF7F2` / `#F8F6F0`).
- **Primary Text & Structure:** Deep Charcoal / Black (`#111111` / `#1F2937`).
- **Secondary Neutral & Borders:** Soft Cafe Slate Grey (`#71717A` text, `#E4E0D7` borders).
- **Rule:** **Zero rainbow/colorful buttons.** Monochromatic, ultra-clean, high-contrast, professional cafe aesthetic.

### B. Ultra-Minimal Text Rule
- **No explanations. No long sentences. No paragraphs.**
- **Button Labels:** 1 to 2 words maximum (e.g. `Pay`, `Void`, `Hold`, `Print`, `Save`, `Add`, `Cash`, `Card`).
- **Language:** **English ONLY.** Zero Roman Urdu, zero Urdu in any UI screen, button, or dialog.

---

## 2. Interaction & Keyboard-First Navigation (No Mouse Needed)

Every cashier and waiter action is 100% executable using keyboard alone (Enter, Arrow keys, Esc, Numbers), while maintaining large touch targets (minimum 48px height) for touchscreens.

### Keyboard Shortcuts Map:
| Key | Action |
| :--- | :--- |
| `↑` / `↓` / `←` / `→` | Navigate product grid & order list |
| `Enter` | Select item / Confirm action / Advance to next step |
| `Tab` / `Shift+Tab` | Switch focus between Menu Grid, Cart, and Tender Panel |
| `Esc` | Close modal / Cancel active action |
| `F1` | Search / Filter products |
| `F2` | Select Dine-In / Table |
| `F3` | Select Takeaway |
| `F4` | Attach Customer Phone |
| `F8` | Hold / Save Draft |
| `F9` | Punch KOT (Print Kitchen Slip) |
| `F12` or `Space` | Checkout / Open Pay Modal |
| `1` / `2` / `3` | Quick select Cash / Card / Digital in Tender Modal |

---

## 3. Fast "Enter-Enter" Checkout Flow
1. Cashier types product code/search or uses Arrow keys + `Enter` to add item.
2. Press `Enter` on variant (Regular / Large). Item hits cart.
3. Press `F12` (or `Space`). Pay modal pops up with focus on Cash Tendered field.
4. Cashier types cash amount (or presses `Enter` to accept exact amount).
5. Press `Enter`. Bill is finalized, receipt prints silently, drawer records cash, screen resets for next order.
*(Entire checkout completes in under 3 seconds without touching a mouse).*

