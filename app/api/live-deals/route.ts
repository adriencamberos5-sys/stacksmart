import { discoverLiveDeals } from "@/lib/rss";
import type { Deal } from "@/lib/deals";

// 15-minute in-memory cache + in-flight deduplication so concurrent requests don't hammer RSS feeds
const CACHE_TTL = 15 * 60_000;
type CacheEntry = { at: number; deals: Deal[]; feedsOk: number };
let cached: CacheEntry | null = null;
let inflight: Promise<CacheEntry> | null = null;

async function refresh(): Promise<CacheEntry> {
  const { deals, feedsOk } = await discoverLiveDeals({
    maxPosts: 60,
    maxAgeDays: 14,
    useAi: false,
    aiDelayMs: 0,
    timeoutMs: 8_000,
  });
  const entry = { at: Date.now(), deals, feedsOk };
  cached = entry;
  return entry;
}

export async function GET() {
  const now = Date.now();
  if (cached && now - cached.at < CACHE_TTL) {
    return Response.json({ deals: cached.deals, feedsOk: cached.feedsOk, cached: true, updatedAt: new Date(cached.at).toISOString() });
  }

  try {
    inflight ??= refresh().finally(() => {
      inflight = null;
    });
    const entry = await inflight;
    return Response.json({ deals: entry.deals, feedsOk: entry.feedsOk, cached: false, updatedAt: new Date(entry.at).toISOString() });
  } catch (e) {
    console.error("live-deals fetch failed:", e);
    return Response.json({ deals: cached?.deals ?? [], feedsOk: 0, error: "fetch_failed" }, { status: 502 });
  }
}
