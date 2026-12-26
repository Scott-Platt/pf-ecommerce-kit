# Cloudflare Workers Sandbox & Live Store Deployment Guide

This guide walks through publishing **`pf-ecommerce-kit`** as a live Cloudflare Workers sandbox in ~2 minutes (automatic deploys on every GitHub push), and later connecting a live Google Sheet for any client store.

---

## 1. Publish Your Live Sandbox on Cloudflare Workers (Zero Build Step)

Because `wrangler.jsonc` points strictly to `./public`, only the static storefront is served publicly—`google-sheet/` is never exposed.

1. Sign in to the [Cloudflare Dashboard](https://dash.cloudflare.com/).
2. Go to **Workers & Pages** → **Create** → **Import a repository** (GitHub).
3. Select **`Scott-Platt/pf-ecommerce-kit`**.
4. Configure build & deploy settings:
   - **Project / Worker name:** `pf-ecommerce-kit` *(must match `"name"` in `wrangler.jsonc`)*
   - **Production branch:** `main`
   - **Build command:** *(leave blank — pure static assets, no build step needed)*
   - **Deploy command:** `npx wrangler deploy`
5. Click **Save and Deploy**.

Cloudflare gives you a live sandbox URL (`https://pf-ecommerce-kit.<your-subdomain>.workers.dev`) immediately. Every push to `main` redeploys automatically!

### Running Your Sandbox Through Its Paces
Once live, try these tests right from the **Interactive Sandbox Bar** at the top of the site:
- **Switch Stores & Themes:** Jump between *Gila Valley Boutique*, *Reef & Ridge Dive Co.*, *Copper Canyon Vintage*, and *Studio North Goods* across all 4 themes.
- **Test Filters & Search:** Filter by Size, Color, Condition, and Price; refresh the browser to confirm filters & search persist in the URL.
- **Test Promo Codes & Minimums:** Try `WELCOME10` (10% off) vs. `SAVE5` (\$5 off orders \$40+ — try adding < \$40 to see the live *"Add \$X.XX more"* prompt!).
- **Test Full Checkout & Live Stock Deduction:** Place an order for an item with only 1 unit left (e.g., *Saddle Leather Flap Satchel* or *Stacked-Heel Leather Ankle Boots*), inspect the Venmo one-tap payment link, `.ics` calendar export, and Print Receipt—then browse back to see that item marked **Sold out**! Click **Reset demo** anytime to restore stock.

---

## 2. Connect a Live Client Store (Google Sheets + Apps Script v4)

1. Upload [`google-sheet/Store Template (blank).xlsx`](./google-sheet/Store%20Template%20(blank).xlsx) to Google Drive, open with Google Sheets, and choose **File → Save as Google Sheets**.
2. Open **Extensions → Apps Script**, replace any default code with the full contents of [`google-sheet/Store script.txt`](./google-sheet/Store%20script.txt), and click **Save**.
3. Reload the Sheet, fill in **Settings**, **Categories**, **Products**, and **Stock**, then run **Store → Set up photo folder** and **Store → Check for problems**.
4. In Apps Script, choose **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
5. Copy the generated Web App URL (ends in `/exec`), paste it into [`public/config.js`](./public/config.js):
   ```js
   const STORE_CONNECTION = 'https://script.google.com/macros/s/.../exec';
   ```
6. Commit and push to GitHub. Cloudflare redeploys automatically and switches out of Sandbox Mode into the live client store!

### Optional: Enable Online Card Payments (Stripe / Square)
Add two rows to the **Settings** tab of a store's Google Sheet:
- `Accept card online?` → `Yes`
- `Card payment link` → your `https://buy.stripe.com/...` or Square checkout link
