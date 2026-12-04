# Fizz & Brew

Point of Sale, inventory, shift accounting, and customer online ordering system for the Fizz & Brew cafe.

## Language

**Order**:
A customer request for menu items, categorized as `DINE_IN`, `TAKEAWAY`, or `ONLINE`.
_Avoid_: Ticket, purchase, transaction

**Online Order**:
An `Order` placed by a `Customer` through the public website for either `Pickup` or `Delivery`.
_Avoid_: Web ticket, e-commerce order

**Fulfillment Type**:
How an `Online Order` is handed to the `Customer` — either `Pickup` (collected at the counter) or `Delivery` (sent to a delivery address).
_Avoid_: Shipping method, order mode

**Customer**:
A cafe guest who places orders, identified by phone number for loyalty tracking without requiring a login account.
_Avoid_: User, client, buyer, member

**User**:
A cafe staff member (`SUPER_ADMIN`, `COUNTER`, `WAITER`, or `BARISTA`) who authenticates into the POS.
_Avoid_: Customer, account, operator

**Shift**:
An active register session opened by counter staff; also determines whether online ordering is currently open.
_Avoid_: Session, workday, drawer

**Catalog Visibility**:
A per-product setting controlling whether an active POS menu item is shown on the public website.
_Avoid_: Published flag, web status

**Pending Approval**:
The initial `DRAFT` state of an `Online Order` waiting for `COUNTER` staff to accept or reject it before kitchen printing and stock deduction.
_Avoid_: Unconfirmed, queued

**Out for Delivery**:
The state of a delivery `Online Order` after preparation is complete and a rider has been dispatched, prior to `PAID` settlement.
_Avoid_: Shipped, in transit

