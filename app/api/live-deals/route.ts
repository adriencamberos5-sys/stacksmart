import { discoverLiveDeals } from "@/lib/rss";
import type { Deal } from "@/lib/deals";

// 15-minute in-memory cache so repeated refreshes don't hammer RSS feeds
const CACHE_TTL = 15 * 60_000;
let cached: { at: number; deals: Deal[]; feedsOk: number } | null = null;

export async function GET() {
  const now = Date.now();
  if (cached && now - cached.at < CACHE_TTL) {
    return Response.json({ deals: cached.deals, feedsOk: cached.feedsOk, cached: true, updatedAt: new Date(cached.at).toISOString() });
  }

  try {
    // Use fast rule-based extraction on interactive requests so the button responds in a few seconds
    const { deals, feedsOk } = await discoverLiveDeals({
      maxPosts: 60,
      maxAgeDays: 14,
      useAi: false,
      aiDelayMs: 0,
      timeoutMs: 8_000,
    });
    cached = { at: now, deals, feedsOk };
    return Response.json({ deals, feedsOk, cached: false, updatedAt: new Date(now).toISOString() });
  } catch (e) {
    console.error("live-deals fetch failed:", e);
    return Response.json({ deals: cached?.deals ?? [], feedsOk: 0, error: "fetch_failed" }, { status: 502 });
  }
}
