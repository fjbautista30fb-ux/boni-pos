# Boni POS: POS & Inventory for Small Stores

A multi-store point-of-sale, inventory and cash-tracking app for small stores. Built solo with Next.js and Supabase. Originally built for my own store.

## Features
**Seller**
- POS with SKU search, USB scanner, or camera scan; Cash / Online / Credit payments; sale returns
- Products, categories, bulk actions, photos; restock list; stock-in; stock adjustments with history
- Customers with utang (credit) balances and payment collection
- Cash drawer and vault, shifts with opening/closing counts, cash count (short/over)
- Expenses, profit report (sales, cost, gross/net profit), daily summary (copy as text, print)
- Multi-store: users can belong to several stores and switch between them

**Admin**
- Manage users and stores; read-only view of money data by design

**Public**
- Read-only store catalog by QR code

## How it handles money and stock
- One **append-only cash ledger**; mistakes are fixed with reversing entries, never edits.
- Sales, returns, and cash moves run as **Postgres functions** in a single transaction with row locks, so concurrent sales can't oversell stock or overdraw the drawer or vault.
- **Row Level Security** on every table, scoped to the user's stores.
- Per-product cost and selling price give profit per sale.

## Tech stack
Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui · Supabase (Auth, PostgreSQL, RLS) · Zod · TanStack Query · deployed on Vercel

## Run locally
```bash
npm install
npm run dev
```
Create `.env.local` with your own Supabase values (see `docs/setup-and-operations.md`). Never commit it.

## Status and limitations
- Not in active development. No billing or subscription features. Signup requires admin approval and was intended for known users only; the app was never sold.
- No automated tests yet.
- No history of who changed what; the cash ledger and stock movements keep a record of what changed.
- Camera barcode scanning has not been verified on a real device.

## Docs
`docs/features.md` · `docs/database.md` · `docs/money-rules.md` · `docs/setup-and-operations.md`
