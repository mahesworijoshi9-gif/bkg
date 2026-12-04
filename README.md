# Baje Khaja Ghar — Order Management System

Next.js 16 (App Router) · PostgreSQL (Drizzle ORM) · Tailwind CSS v4 · ready for Vercel.

Staff workspace for a Nepali khaja house: tables with QR codes, menu, order taking,
a live kitchen board, and billing through to final settlement and a printed receipt.

## What each module does

| Module | Route | What works |
| --- | --- | --- |
| **Sign in** | `/login` | Username + password from `.env`. Signed, HTTP-only session cookie (12 h). Every staff page, API route and server action checks it. |
| **Overview** | `/dashboard` | Today’s sales, open orders, kitchen load, tables occupied, payments by method, top dishes. Auto-refreshes. |
| **Tables** | `/tables` | Add / edit / deactivate / delete tables. **A QR code is generated the moment a table is added** — view it, download PNG/SVG, regenerate it (old prints stop working), or print every table card at `/print/tables`. Shows free/occupied and the running bill. |
| **Menu** | `/menu` | Category CRUD, item CRUD (price, description, veg flag, display order), one-tap “available today” switch. |
| **Orders** | `/orders`, `/orders/new`, `/orders/[id]` | Dine-in or takeaway. Tap dishes to build a round, add kitchen notes, send to kitchen; add more rounds any time. Change quantity before cooking starts, void items, edit guest details, move to another table, cancel with a reason. Search and filter by status / today. |
| **Kitchen** | `/kitchen` | Live board (refreshes every 5 s): New → Cooking → Ready → Served, per ticket or per dish; tickets over 20 min turn red. |
| **Settlement** | Settle bill on an order | Discount (Rs or %), service charge and VAT (toggle per bill), payment method (Cash, Card, Fonepay, eSewa, Khalti, Bank), cash received and change. Totals are recomputed on the server; the table is freed. Pre-bill and final receipt print at 80 mm (`/print/receipt/[id]`). |
| **Guest QR page** | `/t/[code]` (public) | What a guest sees after scanning: the menu, a basket, and “Place order”, which goes straight onto that table’s ticket in the kitchen. Shows the table’s current items and their status. Can be switched off in Settings. |
| **Settings** | `/settings` | Restaurant name, address, phone, PAN, VAT %, service charge %, receipt footer, QR ordering on/off. |

Money is stored as integer paisa, so totals never drift. Bills follow the usual Nepal order:
discount → service charge on the discounted amount → VAT on (discounted amount + service charge).

## Run it locally

Requirements: Node 20.9+ and a PostgreSQL database (local, Docker, or a free Neon project).

```bash
npm install
cp .env.example .env        # then edit the values
npm run db:migrate          # creates the tables
npm run db:seed             # optional: 5 sample dishes + 5 tables
npm run dev                 # http://localhost:3000
```

Sign in with `ADMIN_USERNAME` / `ADMIN_PASSWORD` from your `.env`.

### Environment variables

| Name | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection string (pooled URL is fine). |
| `DATABASE_URL_UNPOOLED` | no | Direct URL used only for migrations; Neon sets it for you. |
| `ADMIN_USERNAME` | yes | Staff login name. |
| `ADMIN_PASSWORD` | yes | Staff password — use a strong one. |
| `AUTH_SECRET` | yes | ≥ 32 random characters. `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `APP_URL` | recommended | Your public domain, e.g. `https://bajekhajaghar.com`. This is the address printed inside the QR codes. If unset on Vercel, the production domain is used. |
| `NEXT_PUBLIC_TIME_ZONE` | no | Defaults to `Asia/Kathmandu` (used for “today” and receipt times). |

Changing `ADMIN_PASSWORD` does not sign out existing sessions; changing `AUTH_SECRET` does.

## Deploy to Vercel

1. Push this folder to a GitHub repository and **Import** it in Vercel (framework is detected as Next.js).
2. In the project, open **Storage → Create Database → Neon (Postgres)** and connect it. This adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED`. (Any other Postgres — Supabase, Railway — works too; just set `DATABASE_URL` yourself.)
3. Under **Settings → Environment Variables**, add `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `AUTH_SECRET` and `APP_URL`.
4. Deploy. The `vercel-build` script runs the database migrations first, then `next build`, so the schema is always up to date.
5. Optional starter data: run `npm run db:seed` once from your computer with `DATABASE_URL` pointing at the production database.
6. Add your tables, then print the QR cards from **Tables → Print all QR codes**.

> Set `APP_URL` before you print QR codes. If the domain ever changes, the codes still contain the old address — reprint them, or redirect the old domain.

## Project layout

```
src/
  app/
    login/                 sign-in page + server actions
    (staff)/               protected workspace (dashboard, orders, kitchen, tables, menu, settings)
    print/                 receipt and QR sheets (protected, no app chrome)
    t/[token]/             public guest page opened from a table QR code
    api/tables/[id]/qr     PNG/SVG download of a table QR code
  lib/
    actions/               server actions — each checks the session and validates input with zod
    db/schema.ts           Drizzle schema (single source of truth)
    queries.ts             read queries used by pages
    money.ts               paisa helpers and the bill calculation
  proxy.ts                 route guard (Next 16’s replacement for middleware.ts)
drizzle/                   SQL migrations (generated)
scripts/migrate.mjs        applies migrations (runs on every Vercel build)
scripts/seed.mjs           optional starter menu and tables
```

Changing the schema: edit `src/lib/db/schema.ts`, run `npm run db:generate`, commit the new file in `drizzle/`, deploy.

## Notes and limits

- One staff login, as requested. Everyone signed in has full access; the kitchen screen works well on a tablet left signed in.
- Screens stay live by polling every 5–10 seconds — no websocket service needed on Vercel.
- The guest QR page is public by design. It can only add items to the open order of its own table; it cannot see other tables, change prices or settle bills. Turn it off in **Settings** if you prefer staff-only ordering.
- Electronic payments (Fonepay/eSewa/Khalti) are recorded as the method used; there is no payment-gateway integration.
