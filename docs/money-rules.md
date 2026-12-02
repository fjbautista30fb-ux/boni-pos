# Money rules

All cash movements live in one **append-only ledger**: `cash_transaction`. Rows are never
edited or deleted; mistakes are fixed with reversing rows (`*_void`, `sale_return`).
Amounts are always positive; `direction` is `IN` or `OUT`.

## Drawer and vault balances

```
drawer = Σ (IN − OUT) over every row EXCEPT vault_deposit / vault_withdrawal
vault  = transfer_to_vault + vault_deposit − transfer_from_vault − vault_withdrawal
total  = drawer + vault
```

The same rule is implemented in the app (`lib/cash/compute-cash-balances.ts`) and in the
database (`private.drawer_expected`, `record_cash_movement`, `record_cash_count`).

## Ledger entry types

| Type | Direction | Created by |
|---|---|---|
| `sale` | IN | A **Cash** sale that was paid (full or partial amount paid) |
| `credit_payment` | IN | Collecting a customer's utang payment |
| `expense` | OUT | Recording an expense |
| `stock_in` | OUT | Recording stock-in (total cost of the batch) |
| `opening_cash` | IN / OUT | Owner **Deposit / Withdrawal** from the Cash Drawer |
| `transfer_to_vault` | OUT | Cash Out → *To vault* |
| `transfer_from_vault` | IN | Cash In → *From vault* |
| `vault_deposit` / `vault_withdrawal` | IN / OUT | Owner cash directly to/from the vault (does not touch the drawer) |
| `sale_void` | OUT | Deleting a sale: takes back the cash it put in (net of any cash already refunded) |
| `expense_void` | IN | Deleting an expense |
| `credit_payment_void` | OUT | Undoing a customer payment |
| `sale_return` | OUT | Cash refunded for a return |

Online and Credit sales do not touch the cash ledger.

## Guards (enforced in the database)

- **Manual Cash In/Out** (`record_cash_movement`): serialised per store, so two requests
  can't both pass the balance check.
  - Vault → drawer or vault withdrawal cannot exceed the vault balance.
  - Drawer withdrawal or drawer → vault cannot exceed the drawer balance.
  - Only the manual types above are allowed; a request can't forge a `sale` or `expense`.
- **Sales** (`create_sale`): refuses a sale that needs more stock than is available (summed
  across cart lines).
- Sales, expenses, stock-in and voids can still push the drawer below zero; only manual
  Cash Out is blocked. This is deliberate so the shop is never stuck mid-sale.

## Sales and profit

- A sale stores `total_amount`, `total_cost` (cost of the items at the time) and
  `amount_paid`. Profit = `total_amount − total_cost`.
- Reports count a sale **when it is made**, including utang sales; the unpaid part is shown
  separately and later utang payments are not counted again.
- Day boundaries are **Philippine calendar days** (`Asia/Manila`) everywhere: reports,
  forms, summaries and the database functions.

## Utang (customer credit)

- Owed on a sale = `total_amount − amount_paid`. A customer's utang is the sum over their sales.
- A payment is applied to the customer's **oldest open sales first** and recorded per sale
  (`payment_allocation`), which is what makes "undo payment" possible.
- Aging = days since the customer's oldest sale that still has a balance; 30+ days is
  flagged overdue.

## Returns (`create_sale_return`)

For the items returned, at the price they were sold for (`value`):
1. Stock goes back (movement type `sale_return`).
2. The sale shrinks: items removed or reduced, `total_amount −= value`, `total_cost` reduced
   in proportion (a sale stores only a total cost, not a cost per line).
3. Money:
   - If the customer had paid **more than the new total**: the excess is refunded.
     **Cash sale** → a `sale_return` OUT cash entry. **Online sale** → `amount_paid` is
     reduced and the app says to refund outside the app.
   - Otherwise the customer's **utang goes down** by the value; no cash moves.
4. A `sale_return` record (+ items) is written once, with the final figures.

Deleting a partly-returned sale only takes back the cash that is still in the drawer
(original cash in − cash already refunded).

Note: a return lowers the profit of the day the **original sale** was made. The return
itself shows on the day it happened (Daily Summary → Returns).

## Cash counts and shifts

- **Cash count:** counted vs expected drawer cash at that moment → difference
  (`counted − expected`; negative = short).
- **Shift:** opening and closing each store the counted cash and the ledger's expected cash.
  Only one shift can be open per store; a closed shift cannot be edited.
- Both compute "expected" inside the database, so the seller can't type it in.
