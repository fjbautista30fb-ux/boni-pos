# Changelog

Newest first. Commit hashes are on `master`.

## 2026-11-06

**`55d99ec` — Returns, camera scan, shifts, daily summary**
- Sale returns (`create_sale_return`) with a Return dialog in POS → Sales; `delete_sale`
  updated to net out refunded cash; new ledger/stock type `sale_return`.
- Camera barcode scanning on POS and Stock In (`@zxing/browser`).
- Cash shifts (`cash_shift`, `open_cash_shift`, `close_cash_shift`) with a shift card on
  the Cash Drawer page.
- Daily Summary page with copy-as-text and print.

**`b31717b`, `0542e87` — Tooling and theme**
- Applied shadcn preset `b7kBsBkh7b` (theme, fonts, `cn` from the `cn` package).
- Added agent skills, Supabase MCP config and skills lock; ignored
  `.claude/settings.local.json`.

**`c3ebfd4` — Reports, restock, utang aging**
- Profit Report page with date ranges (net profit after expenses).
- Restock List page; dashboard stock-alert card links to it.
- Customers: utang summary cards, oldest-debt age, filters and sorting.

**`e5792e1` — Safety and consistency**
- `create_sale` refuses sales that exceed stock.
- `sql/live-functions.sql` snapshot; `atomic-writes.sql` marked outdated.
- Cash/expense forms and today's summary use Philippine dates.
- Index on `cash_count.created_by`.

**`c32aedb` — Cash module**
- `record_cash_movement`: atomic, locked balance checks for manual Cash In/Out.
- Today's drawer activity summary; end-of-day cash count (`cash_count`,
  `record_cash_count`).
- `sql/cash-transaction.sql` rewritten to match the live schema.

**Data**
- Database cleared to a single admin account; *Aling Test Store* and a test seller created
  for checking. Test sales, customers, returns, shifts and counts were left in the
  database on request.

## Before 2026-11-06

Multi-store owners, admin platform tools and atomic money writes
(`513ceff`, merged in `88f32f7`); optional product photo uploads (`3118a7c`);
net owner deposits on the Cash Drawer and over-vault transfer block (`27c61e6`);
vault view page and drawer deposit/withdraw with vault transfers (`c8bfaec`).
