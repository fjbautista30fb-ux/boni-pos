# Features

Sellers can belong to **one or more stores** and work in one at a time (store switcher
in the header). Everything below is scoped to the seller's **active store**.

## Seller

| Screen | Path | What it does |
|---|---|---|
| Dashboard | `/seller/dashboard` | Today's sales, profit, transactions, cash collected; 7-day chart; stock alerts; utang (receivables); today's expenses; top products. Owners of several stores can switch to an "all stores" view with a comparison card. |
| POS | `/seller/pos` | Search or scan a SKU (typing, USB scanner, or camera **Scan** button) to build a cart; pick payment (Cash / Online / Credit), optional customer; checkout. The **Sales** tab lists sales with View / **Return** / Delete and a report generator. |
| Products | `/seller/products` | Product list, create/edit, categories, bulk create/restock/deactivate/delete, optional product photos. |
| Restock List | `/seller/restock` | Every out-of-stock or low-stock product with how many short of the threshold, last unit cost and estimated cost to refill. Link to Stock In. |
| Stock In | `/seller/stock-in` | Record purchases of stock (supports camera scan). Updates stock and cost, and records a cash-out. |
| Stock Adjustment | `/seller/stock-adjustment` | Correct stock counts with a reason; keeps a movement history. |
| Customers | `/seller/customers` | Utang balances, search, filters (All / With utang / 30+ days), sort (Name / Highest utang / Oldest debt), "oldest debt" age (red from 30 days), summary cards. Profile page per customer to collect payments and undo a payment. |
| Cash Drawer | `/seller/cash-drawer` | Balances (total, drawer, total deposited), **today's drawer activity** by source, **shift** card, **cash count** card, Cash In / Cash Out, full transaction table with date filters. |
| Vault | `/seller/vault` | Vault balance and the transfers between drawer and vault (view only; moves are made from the Cash Drawer). |
| Expenses | `/seller/expenses` | Record and delete expenses (each posts to the cash ledger). |
| Profit Report | `/seller/reports` | Date range (Today / Last 7 days / This month / Last month / custom): sales, cost of goods, gross profit and margin, expenses, net profit, by-day table, top products. |
| Daily Summary | `/seller/summary` | One day's sales and profit, drawer cash, counts and shifts, returns, utang and stock. **Copy as text** (for Messenger/Viber/SMS) and **Print**. |

### Cash features in detail
- **Cash In / Out:** owner deposit or withdrawal, or move cash between drawer and vault.
  Checked in the database so the drawer and vault can't be overdrawn.
- **Cash count:** the seller counts the drawer; the app stores what the ledger expected
  and the difference (short / over). The expected amount can't be typed in.
- **Shifts:** open with a count, close with a count; one open shift per store; the card
  shows activity so far and the last closed shifts with short/over.
- **Returns:** items from a sale can be returned (see [money-rules.md](money-rules.md)).

## Admin

| Screen | Path | What it does |
|---|---|---|
| Dashboard | `/admin/dashboard` | Platform overview. |
| Users | `/admin/user` | Create sellers/admins, edit, activate/deactivate, assign stores. |
| Stores | `/admin/store` | Create/edit stores, toggle active. |
| Products | `/admin/products` | Product catalog and stock support. Admin picks a store first (store chooser). |

Admins are **read-only on money data** by design (see [database.md](database.md)).

## Public

- `/s/<storeId>` — a store's read-only product catalog for customers. Sellers get a QR
  code for it.
