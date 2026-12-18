# StackSmart

**Live Demo:** https://stacksmart-six.vercel.app

A bilingual (English / Spanish) progressive web application for coupon stacking, automated deal discovery, and real-time register math across major US retail chains.

![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)
![React](https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6?style=flat-square&logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?style=flat-square&logo=tailwindcss)
![License: MIT](https://img.shields.io/badge/License-MIT-0b8052?style=flat-square)

---

## Overview

StackSmart helps shoppers calculate exact out-of-pocket costs and post-reward net prices before reaching checkout. It combines an automated multi-feed RSS ingestion pipeline, optional Google Gemini structured extraction, and an offline-capable mobile interface built for in-store use.

**Supported Retailers:** CVS · Walgreens · Dollar General · Family Dollar · Dollar Tree · H-E-B · Target · Walmart

## Key Features

- **Automated Multi-Feed Deal Discovery:** Aggregates and scores deals from 18+ live RSS feeds with balanced feed selection, duplicate removal, and expiration pruning—both on demand (`/api/live-deals`) and on a 4-hour GitHub Actions schedule.
- **Hybrid AI + Rule-Based Deal Parser:** Paste any deal text to extract retail price, instant coupons, store rewards/rebates, expiration dates, and step-by-step instructions. Runs offline with a deterministic parser or uses Gemini REST structured output when `GEMINI_API_KEY` is configured.
- **Live Register-Math Calculator:** Tracks pre-coupon retail subtotal, register out-of-pocket total, store-wide threshold coupons (`$5 off $25`, `$10 off $50`, spend-and-get promos), rewards cash, and true net cost—with automatic filler suggestions to unlock thresholds.
- **Aisle Mode & Receipt Logging:** Large-print checklist with Screen Wake Lock support, quantity and out-of-stock controls, optional AI receipt photo scanning (`/api/read-receipt`), automatic reward carryover to the coupon wallet, and monthly/annual savings history.
- **Bilingual (EN / ES) & Offline-First PWA:** Instant English/Spanish switching, light/dark themes, custom SVG store marks, one-tap deal sharing, and a service worker cache for low-signal store aisles.

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **Styling:** Tailwind CSS 4 with custom CSS animations and `prefers-reduced-motion` support
- **AI Integration:** Google Gemini REST API (`gemini-flash-latest`) with strict runtime schema validation and deterministic fallback
- **Data Pipeline:** `rss-parser`, Node.js built-in test runner (`node --test`), GitHub Actions cron workflow
- **Hosting:** Vercel (zero-config deployment + dynamic Open Graph image generation)

## Security & Privacy

- **Zero Tracking:** No analytics, cookies, or user accounts—trips, wallet coupons, and savings history stay locally in the browser (`localStorage`).
- **Server-Only Secrets:** `GEMINI_API_KEY` is never exposed to the client and all `.env*` files are git-ignored.
- **Hardened Boundaries:** Strict Content Security Policy & security headers (`next.config.ts`), `http(s)`-only URL validation, per-IP rate limiting on AI routes, input length limits, and prompt-injection fencing for external feed text.

## Local Development

```bash
npm install
npm run dev
```

Open http://localhost:3000. The app runs fully without any API key using the built-in pattern parser.

### Optional Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

- `GEMINI_API_KEY` — Enables AI paste-a-deal extraction, Spanish translation on scheduled fetches, and AI receipt photo scanning.
- `NEXT_PUBLIC_REF_*` — Optional referral URLs for supported rebate apps (Ibotta, Fetch, Aisle, Shopkick, Rakuten, Swagbucks).

### Scripts

```bash
npm test             # Run unit tests (register math, parser, RSS scoring, URL validation)
npm run build        # Type-check and create production build
npm run fetch-deals  # Refresh public/deals.json from live RSS feeds
```

## Project Structure

```text
app/
  api/live-deals/         On-demand multi-feed RSS discovery (15-min cache)
  api/parse-deal/         Hybrid AI / rule-based deal parser (rate limited)
  api/read-receipt/       Gemini vision receipt photo reader (rate limited)
  opengraph-image.tsx     Dynamic 1200x630 social preview card
  manifest.ts             PWA web app manifest
components/
  App.tsx                 Search, store pills, filters, live refresh, navigation
  BrandLogo.tsx           Custom StackSmart emblem and store SVG marks
  DealCard.tsx            Deal card with collapsible steps, badges, and sharing
  TripView.tsx            Trip checklist, Aisle Mode, gap fillers, register math
  WalletView.tsx          Saved store coupons, presets, and savings summary
  AddDealModal.tsx        Paste/manual deal builder with live net preview
  FinishTrip.tsx          Post-checkout reconciliation and receipt scanner
lib/
  deals.ts                Core types, store portals, register math, and gap-fill logic
  parse.ts                Offline deal parser, HTML cleaner, and date extractor
  rss.ts                  Multi-feed scorer, date normalizer, and balanced selector
  gemini.ts               Gemini REST client with output validation
  referrals.ts            Configurable rebate app link helper
  i18n.ts                 English / Spanish localization dictionary
scripts/
  fetch-deals.ts          Scheduled deal updater for CLI & GitHub Actions
```

## License

MIT — see [LICENSE](./LICENSE).
