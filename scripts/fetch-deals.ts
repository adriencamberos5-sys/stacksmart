// Pulls couponing RSS feeds, extracts deal math (Gemini if keyed, rule parser otherwise), and rewrites public/deals.json.
// Run: npm run fetch-deals   (or: GEMINI_API_KEY=... npm run fetch-deals)
import { readFileSync, writeFileSync } from "node:fs";
import { isExpired, type Deal } from "../lib/deals.ts";
import { dealKey, discoverLiveDeals } from "../lib/rss.ts";

const FILE = new URL("../public/deals.json", import.meta.url);

async function main() {
  const existing: Deal[] = JSON.parse(readFileSync(FILE, "utf8"));
  const kept = existing.filter((d) => !isExpired(d));
  const seenUrls = new Set(kept.map((d) => d.source_url).filter((u): u is string => !!u));

  const useAi = !!process.env.GEMINI_API_KEY;
  if (!useAi) {
    console.log("GEMINI_API_KEY not set: using built-in rule-based coupon extractor across live RSS feeds.");
  }

  const { deals: fresh, scanned, feedsOk } = await discoverLiveDeals({
    seenUrls,
    maxPosts: 60,
    maxAgeDays: 14,
    useAi,
    aiDelayMs: 4000,
    timeoutMs: 20_000,
  });

  console.log(`Scanned ${scanned} coupon posts across ${feedsOk} feeds -> ${fresh.length} new deals.`);

  // Newest wins on duplicates; keep curated seed deals ahead of unverified duplicates unless expired
  const byKey = new Map<string, Deal>();
  for (const d of [...kept, ...fresh].filter((d) => !isExpired(d))) {
    const k = dealKey(d);
    const prev = byKey.get(k);
    if (prev && !prev.needs_review && d.needs_review) continue;
    byKey.set(k, d);
  }
  const out = [...byKey.values()];

  const json = JSON.stringify(out, null, 2) + "\n";
  if (json === JSON.stringify(existing, null, 2) + "\n") {
    console.log("No changes.");
    process.exit(0);
  }
  writeFileSync(FILE, json);
  console.log(`Wrote ${out.length} deals (${fresh.length} new, ${existing.length - kept.length} expired removed).`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
