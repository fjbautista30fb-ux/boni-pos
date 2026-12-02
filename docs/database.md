# Database

Supabase Postgres. Every table has **Row Level Security** enabled. The browser/app talks
to it as the signed-in user, so RLS decides what each person can touch.

## Tables (schema `public`)

| Area | Tables |
|---|---|
| Accounts & stores | `user` (profile: role `admin`/`seller`, `is_active`, name; id = `auth.users.id`), `store`, `user_store` (which stores a user belongs to) |
| Catalog | `product` (sku, cost, price, `stock_qty`, `threshold`, `is_active`, `image_url`), `category` |
| Sales | `transaction` (total, total cost, amount paid, payment mode/status, customer), `transaction_item` |
| Customers & utang | `customer`, `payments`, `payment_allocation` (which sale each payment paid) |
| Money | `cash_transaction` (the ledger), `expense`, `cash_count`, `cash_shift` |
| Inventory history | `stock_in`, `stock_adjustment`, `stock_movement` (types: initial, restock, sale, sale_void, sale_return, adjustment) |
| Returns | `sale_return`, `sale_return_item` |

Product photos live in the Supabase Storage bucket `product-images` (folder per store id).

Ledger/record tables (`cash_transaction`, `cash_count`, `sale_return*`) are **append-only**:
no UPDATE/DELETE policies. `cash_shift` can only be updated while it is open (that is how
it is closed).

## Who can see what (RLS)

- **Sellers** read/write only rows of stores they belong to, through
  `private.is_store_member(store_id)` (active seller + a `user_store` link).
- **Admins** manage accounts, stores, products/categories and stock support, but
  **cannot read or write** sales, customers/utang, payments, expenses, the cash ledger,
  cash counts, shifts, returns or stock-in (purchase cost). See `sql/admin-privacy.sql`.
- **Public** (not signed in) can read active stores and the product catalog fields needed
  for the public store page (`sql/public-catalog-read.sql`).

Helper functions in schema `private` (not exposed through the API): `is_admin`,
`is_seller`, `user_store_ids`, `is_store_member`, `can_access_store`, `drawer_expected`.

## Database functions

Business rules that must be all-or-nothing live in Postgres functions called with
`supabase.rpc(...)`. They run as the signed-in user (RLS still applies) and execute in
one transaction. Only `authenticated` may call them.

| Function | Purpose |
|---|---|
| `create_sale` | Validate cart, **check stock**, create sale + items, reduce stock, log stock movement, post cash for cash sales |
| `delete_sale` | Restore stock, post `sale_void` cash (net of refunds), remove the sale |
| `create_sale_return` | Take items back: stock, sale totals, refund/utang, return record |
| `collect_payment` / `void_payment` | Apply a customer payment to oldest open sales / undo it |
| `create_expense` / `delete_expense` | Expense + its cash entry / void it |
| `create_stock_in` | Stock-in lines, stock + cost update, cash-out entry |
| `create_stock_adjustment` | Adjust stock to a counted quantity with a reason |
| `record_cash_movement` | Manual Cash In/Out with balance checks (locked per store) |
| `record_cash_count` | Save a drawer count with the server-computed expected cash |
| `open_cash_shift` / `close_cash_shift` | Shift open/close with counts |

## SQL files (`sql/`)

The files are the **history** of how the schema was built, run by hand in the Supabase SQL
editor / via migrations. Some older files are out of date. Use these as the truth:

1. **`live-functions.sql`** — snapshot (2026-11-06) of every function in the live database.
   Its `delete_sale` is superseded by `sale-returns.sql`.
2. **Newer, accurate feature scripts:** `sale-returns.sql`, `record-cash-movement.sql`,
   `cash-count.sql`, `cash-shift.sql`, `cash-transaction.sql` (rewritten to match live).
3. Older history: `product.sql`, `transaction.sql`, `multi-store.sql` (stores per user,
   `private` helpers, policies), `atomic-writes.sql` (**outdated** in places),
   `data-integrity*.sql`, `security-hardening.sql`, `admin-privacy.sql`,
   `admin-readonly-inventory.sql`, `public-catalog-read.sql`, and small column scripts.

For a fresh project: create tables and RLS (older scripts), apply `live-functions.sql`,
then `sale-returns.sql`, `record-cash-movement.sql`, `cash-count.sql`, `cash-shift.sql`.

> **Gap:** `live-functions.sql` covers functions only. Tables, policies, indexes and
> triggers are not in a single up-to-date dump. Generating one with the Supabase CLI
> (`supabase db dump`) would close it. Supabase's own migration list contains only some of
> the changes; the rest were applied by hand.

## Indexes and advisors (last check)

- Security advisor: leaked-password protection is **off** (dashboard setting).
- Performance advisor: `store` has two permissive SELECT policies for signed-in users
  ("Members read own stores" and "Public read active stores"); several unused-index notes
  that don't matter at current data size.
