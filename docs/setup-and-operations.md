# Setup and operations

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint
npx tsc --noEmit   # type-check
```

### Environment (`.env.local`, never committed)

| Variable | Used for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser and server clients |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Server-side session handling |
| `SUPABASE_SERVICE_ROLE_KEY` | Admin-only server code (creating users). **Keep secret; server only.** |

The dev server talks to the **live Supabase project**, so anything done locally (sales,
cash, accounts) writes real rows. There is no separate dev database yet.

## Roles and sign-in

- Accounts are created by an admin (Users page), not self-registered. A seller must be
  assigned to at least one store to use the app.
- Seller pages require an active seller with a store, and admin pages require an active
  admin; anyone else is sent to the login page.
- A test seller exists for checking the seller screens (store *Aling Test Store*). Ask the
  project owner for the credentials; they are not stored in the repo.

## Barcode scanning

- **USB / Bluetooth scanners** type the code and press Enter: works in the POS search box.
- **Camera scan** (Scan button on POS and Stock In) needs a camera, camera permission, and
  **https or localhost**. Codes are matched to a product's **SKU**.
- Camera decoding has **not been verified** on a real device yet.

## Quality checks done on this snapshot

- `tsc --noEmit` passes.
- ESLint: no errors in the cash, reports, customers, returns, barcode and shift code.
  Known pre-existing errors: 3× "setState in effect" in `components/pos/checkout-modal.tsx`,
  and misplaced `eslint-disable` comments in `lib/queries/customers.ts`.
- Database functions were tested in rolled-back transactions as a seller (balance guards,
  stock check, returns, shifts, counts); the seller screens were exercised in the browser.

## Known limitations and open items

- Leaked-password protection is off in Supabase Auth (dashboard setting).
- Stock-in overwrites `product.cost` with the latest unit cost (no average cost).
- Sales, expenses, stock-in and voids can take the drawer below zero; only manual Cash Out
  is blocked.
- Several pages load all rows of a table (ledger, sales, customers) with no pagination.
- Two permissive SELECT policies on `store` (performance advisory).
- `sql/` has no complete, current dump of tables/policies (see database.md).
- No automated tests.
- The admin cannot see cash, sales or utang — intentional; any admin money view needs a
  decision to reverse that privacy rule.

## Ideas not built yet

Offline POS, multi-store owner comparison for cash, audit log of price/stock/void changes,
supplier records and payables, product variants/bundles/promos, emailed daily summary
(needs an email service and a scheduled job).
