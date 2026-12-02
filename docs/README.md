# My Own POS — Documentation

A multi-store point-of-sale and cash-management app for small shops (sari-sari style),
built with Next.js and Supabase. Snapshot written **2026-11-06**.

## What it is

- **Sellers (store owners/staff)** run the shop: sell at the POS, manage stock, track
  customers' utang, record expenses, and manage the cash drawer and vault.
- **Admins** run the platform: create accounts and stores, manage the product catalog,
  and fix stock. Admins **cannot see** sales, customers/utang, payments, expenses or the
  cash ledger — those belong to the store's owners (see [database.md](database.md)).
- **Public visitors** can open a store's read-only catalog page (`/s/<storeId>`).

## Documents

| File | What's inside |
|---|---|
| [features.md](features.md) | Every screen and what it does, by role |
| [money-rules.md](money-rules.md) | How cash, vault, sales, returns, voids, counts and shifts add up |
| [database.md](database.md) | Tables, database functions, access rules (RLS), SQL files |
| [setup-and-operations.md](setup-and-operations.md) | Running it, environment, test account, checks, known issues |
| [changelog.md](changelog.md) | What was built, in order |

## Tech stack

- **Next.js 16** (App Router, server actions) and **React 19**, TypeScript
- **Supabase**: Postgres, Auth, Storage (product photos), Row Level Security
- **UI:** shadcn (base-ui) with Tailwind CSS 4, lucide/remix icons, Recharts, Sonner toasts
- **Forms/validation:** react-hook-form + zod
- **Data fetching:** server components, plus TanStack Query on the POS
- **Camera barcode scanning:** `@zxing/browser`

> Heads-up for developers: this Next.js version has breaking changes from older
> releases. `AGENTS.md` says to read the guides in `node_modules/next/dist/docs/`
> before writing Next-specific code.

## Project layout

```
app/
  (admin)/admin/…        admin pages: dashboard, user, store, products
  (owner)/seller/…       seller pages (see features.md)
  s/[storeId]/           public store catalog
  login/                 sign-in
components/              UI, grouped by area (pos, cash-drawer, customers, reports, …)
lib/                     pure logic and queries (cash, reports, restock, returns, utang, …)
server/                  server actions (one folder per area)
sql/                     database scripts (see database.md for the order)
types/                   shared TypeScript types
utils/supabase/          Supabase clients (browser, server, admin, session proxy)
proxy.ts                 refreshes the Supabase session on every request
```
