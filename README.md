# P & F Store Kit — Local E-Commerce Storefront & Google Sheets POS

A zero-monthly-fee local pickup e-commerce storefront powered by **Google Sheets + Apps Script** and deployed via **Cloudflare Workers Static Assets** (`wrangler.jsonc`).

When `STORE_CONNECTION` in [`public/config.js`](./public/config.js) is left blank, the site launches in **Interactive Sandbox Mode** with 4 complete demo stores (`Boutique Apparel`, `Coastal Dive Gear`, `Vintage & Thrift`, and `Minimal Studio`), live theme switching, promo code testing, and real in-session inventory deduction.

## What Was Enhanced & Fixed (v4)

### Storefront (`public/`)
- **Slide-out Cart Drawer & Quick-Add** on product cards for effortless browsing.
- **Interactive Sandbox Bar** (only shown when no live sheet is linked): switch between 4 store presets and 4 themes (`Boutique`, `Coastal`, `Thrift`, `Minimal`) or reset session stock in one click.
- **Integer-cent money math** matching the Apps Script backend so floating-point rounding never blocks checkout.
- **Zero header/footer flicker** on clicks, variant swaps, or filter changes.
- **URL-synced search & filters** (`#search?q=...`, `#all?size=M&color=White&max=50`) with natural size sorting (`XS` → `3X`, numeric sizes sorted numerically), color & price filters, active filter pills, and item counts.
- **Smart product page UX**: auto-selects the sole available size, full-screen photo lightbox zoom, hover image swap, sticky mobile Add-to-Cart bar, explicit stock-limit notices, and Recently Viewed items.
- **Upgraded Checkout & Order Confirmation**: one-tap **Open Venmo** payment link with pre-filled amount & Order ID, one-click Copy buttons, optional **Card Online** (Stripe/Square Payment Link), **Add Pickup to Calendar (`.ics`)**, and **Print Receipt** styles.
- **SEO & Performance**: SVG favicon, dynamic single-theme Google Font loading, Open Graph metadata, and Cloudflare security `_headers`.

### Google Sheets Backend (`google-sheet/Store script.txt` v4)
- **Batched `setValues()` writes** (~10× faster under `LockService`) preserving all grey calculated columns.
- **Orders-first atomic write** with rollback guard so `Order Items` are never orphaned.
- **Safe formula-injection prefixing** (`'` prefix for `=`, `+`, `-`, `@`) preserving `@venmo` handles and `+1` phone numbers.
- **String + Date discount parsing** so manually typed start/end dates always enforce expiration.
- **Rate-limited promo checks**, store-timezone `today` sync, and optional `Accept card online?` / `Card payment link` settings.

## Project Structure

- [`public/`](./public) — Static storefront served publicly by Cloudflare Workers (the **only** folder deployed to the web).
- [`google-sheet/`](./google-sheet) — Blank 14-tab retail workbook template (`Store Template (blank).xlsx`) and v4 Apps Script (`Store script.txt`). **Never commit filled-in client sheets with customer/order data.**
- [`wrangler.jsonc`](./wrangler.jsonc) — Cloudflare Workers Static Assets configuration pointing strictly to `./public`.
- [`DEPLOYMENT.md`](./DEPLOYMENT.md) — Step-by-step Cloudflare Workers sandbox publishing & live Google Sheet connection guide.
