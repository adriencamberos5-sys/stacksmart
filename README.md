# StackSmart

Bilingual (English/Spanish) coupon stacker and live register-math shopping list built for the store aisle.  
Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Installable PWA.

## How It Works

1. **Deals tab:** Browse curated + live RSS deals across **CVS, Dollar General, Family Dollar, Dollar Tree, Walgreens, H-E-B, Target, and Walmart**.
   - Search by product, brand, store, or rebate app (e.g., `Tide`, `Ibotta`, `coffee`).
   - Tap **Find live deals** to pull fresh coupon deals on demand across 7 live couponing feeds.
   - Tap any store pill to get a one-tap link directly to that store's official digital coupons page.
   - Tap **+** in the top right to paste any Facebook/TikTok coupon caption — StackSmart reads the prices, coupons, rebates, and expiration date automatically.
2. **Coupons (Wallet) tab:** Save store-wide coupons you already hold (`$5 off $25`, `$10 off $50`, ExtraBucks, Walgreens Cash, or "Spend $30 → Get $10 back" promos).
3. **Trip tab:** Tracks your live **Retail → Pay at register → Rewards back → True net** math in real time, supports **Aisle Mode** (large print + screen wake lock), and lets you share your shopping list.

## Run Locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. Everything works with **no API key** using the built-in coupon parser (handles `$X off`, `2 for $X`, BOGO Free/50% off, cents, % off, Ibotta/Fetch/Aisle/ExtraBucks/Walgreens Cash/Walmart Cash, and expiration dates).

### Optional: Add Gemini AI Parsing

For messy multi-deal blog posts and automatic Spanish translations:

```bash
cp .env.example .env
# Add your free key from https://aistudio.google.com/apikey to GEMINI_API_KEY
```

### Tests & Production Build

```bash
npm test
npm run build && npm start
```

## Automatic Deal Updates

`npm run fetch-deals` pulls 7 couponing RSS feeds, filters out noise and non-supported stores, balances results across feeds, and updates `public/deals.json`. Works **both with and without `GEMINI_API_KEY`** (uses Gemini when set, falls back to the built-in rule engine otherwise).

In GitHub Actions (`.github/workflows/update-deals.yml`), deals automatically refresh every 4 hours. Add `GEMINI_API_KEY` under **GitHub → Settings → Secrets and variables → Actions** if you want AI extraction + Spanish translations on scheduled runs.

## Deploy Free on GitHub + Vercel

1. Create a new repository on https://github.com/new (e.g. `stacksmart`).
2. Push this folder:
   ```bash
   git remote add origin https://github.com/<your-username>/stacksmart.git
   git push -u origin main
   ```
3. Import the repo at https://vercel.com/new (no custom build settings needed).
4. *(Optional)* Add `GEMINI_API_KEY` in Vercel → **Settings → Environment Variables**.

## Project Structure

```text
app/
  layout.tsx              Viewport, icons, dark-mode boot
  page.tsx                Entry page rendering <App />
  manifest.ts             Installable PWA manifest
  api/parse-deal/         Paste-a-deal API (Gemini if keyed, rule parser fallback, rate limited)
  api/live-deals/         Live on-demand multi-feed RSS coupon finder (15-min cache)
components/
  App.tsx                 Search, store pills + coupon links, live refresh, filters, bottom nav
  DealCard.tsx            Shelf-tag price card, badges, steps, custom delete
  TripView.tsx            Trip list, Aisle Mode (wake lock), coupon progress, live register math
  WalletView.tsx          Saved store coupons + quick-add presets
  AddDealModal.tsx        Paste/manual deal builder with live net preview
  InstallTip.tsx          PWA install banner (iOS & Android/Chrome)
lib/
  deals.ts                Types, stores, coupon portal URLs, register/trip math
  parse.ts                Offline coupon caption & blog parser + HTML cleaner + date extractor
  rss.ts                  Multi-feed RSS scorer, store filter, balanced selector, live discovery
  gemini.ts               Gemini REST integration + schema validation
  i18n.ts                 English / Spanish dictionary
  useLocal.ts             localStorage React state hook
scripts/
  fetch-deals.ts          CLI & GitHub Actions deal updater
public/
  deals.json              Seed + fetched deals
  sw.js                   Offline PWA service worker
```

## License

MIT — see [LICENSE](./LICENSE).
