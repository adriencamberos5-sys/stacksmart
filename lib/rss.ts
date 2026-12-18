// Shared multi-feed coupon discovery engine used by scripts/fetch-deals.ts and /api/live-deals.
import Parser from "rss-parser";
import { isExpired, round2, type Deal } from "./deals.ts";
import { STORE_RULES, cleanHtml, draftToDeal, parseDealText, titleDeal, type Draft } from "./parse.ts";
import { aiParseMany } from "./gemini.ts";

export const COUPON_FEEDS = [
  "https://livingrichwithcoupons.com/feed/",
  "https://southernsavers.com/feed/",
  "https://hip2save.com/feed/",
  "https://www.freestufffinder.com/feed/",
  "https://passionatepennypincher.com/feed/",
  "https://www.totallytarget.com/feed/",
  "https://www.iheartcvs.com/feeds/posts/default?alt=rss",
  // Southern Savers per-store feeds: mostly single in-store deals with the price in the title
  "https://www.southernsavers.com/cvs/feed/",
  "https://www.southernsavers.com/walgreens/feed/",
  "https://www.southernsavers.com/dollar-general/feed/",
  "https://www.southernsavers.com/target/feed/",
  "https://www.southernsavers.com/walmart/feed/",
  // weekly Walgreens flyer posts: dozens of deals each, read only when the AI is on
  "https://www.iheartwags.com/feeds/posts/default?alt=rss",
  // Additional coupon & retail deal feeds
  "https://passionforsavings.com/feed/",
  // Slickdeals community finds (per-store searches + rebate stacks + frontpage/popular)
  "https://slickdeals.net/newsearch.php?searchin=first&rss=1&q=cvs",
  "https://slickdeals.net/newsearch.php?searchin=first&rss=1&q=walgreens",
  "https://slickdeals.net/newsearch.php?searchin=first&rss=1&q=walmart",
  "https://slickdeals.net/newsearch.php?searchin=first&rss=1&q=target",
  "https://slickdeals.net/newsearch.php?searchin=first&rss=1&q=dollar+general",
  "https://slickdeals.net/newsearch.php?searchin=first&rss=1&q=family+dollar",
  "https://slickdeals.net/newsearch.php?searchin=first&rss=1&q=dollar+tree",
  "https://slickdeals.net/newsearch.php?searchin=first&rss=1&q=heb",
  "https://slickdeals.net/newsearch.php?searchin=first&rss=1&q=ibotta",
  "https://slickdeals.net/newsearch.php?mode=frontpage&searcharea=deals&searchin=first&rss=1",
  "https://slickdeals.net/newsearch.php?mode=popdeals&searcharea=deals&searchin=first&rss=1",
] as const;

const COUPON_SIGNAL_RE =
  /\b(coupon|digital|extra\s?bucks|ecb|walgreens\s+cash|register\s+rewards?|ibotta|fetch|aisle|shopkick|swagbucks|target\s+circle|smart\s+coupon|walmart\s+cash|bogo|b1g1|rebate|moneymaker|freebie|free\b|clip|stack)\b/gi;

// Whole-week ad posts list many deals: too much for the pattern reader, ideal for the AI.
const WEEKLY_AD_RE = /\b(weekly\s+ad|ad\s*(?:&|and)\s*coupons|flyer|match-?ups?)\b/i;
const NOISE_TITLE_RE =
  /\b(recipe|giveaway|sweepstakes|gift\s+guide|clothing\s+sales|roundup|preview\s+deals|weekly\s+ad|ad\s*(?:&|and)\s*coupons|shopping\s+trip|flyer|match-?ups?|top\s+\d+\b|best\s+.*\bdeals\b|virtual\s+makeup|clearance\s+finds|christmas\s+break|stocking\s+stuffer|advent\s+calendar|popcorn\s+bucket|frames\s+at|wristlet|e?gift\s+card\s+only|photo\s+print|photo\s+codes?|marker\s+gift\s+sets?)\b/i;

const OTHER_STORE_TITLE_RE =
  /\b(?:at|on|from)\s+(?:publix|kroger|stop\s*&\s*shop|safeway|albertsons|costco|sam'?s\s+club|aldi|meijer|amazon(?:\.com)?|macy'?s|kohl'?s|best\s+buy|lowe'?s|home\s+depot|ulta|sephora|old\s+navy|loft|adidas|nike|bath\s*&\s*body|starbucks|taco\s+bell|mcdonald'?s|wendy'?s|burger\s+king|chick-?fil-?a|chipotle|dunkin|shoprite|giant|food\s+lion|winn-?dixie|wegmans|bj'?s)\b/i;

export type CandidatePost = {
  feedIndex: number;
  title: string;
  link: string;
  dateMs: number;
  body: string;
  score: number;
};

export const dealKey = (d: Deal) => d.store + ":" + d.title.en.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Parses RSS dates and fixes 2-digit years (e.g. "18 Dec 26" from Slickdeals -> "18 Dec 2026"). */
export function parseFeedDate(isoDate?: string, pubDate?: string): number {
  const raw = (isoDate || pubDate || "").trim();
  if (!raw) return NaN;
  const normalized = raw.replace(/\b(\d{1,2}\s+[A-Za-z]{3,9}\s+)(\d{2})(\s+\d{2}:\d{2})/, "$120$2$3");
  const ms = new Date(normalized).getTime();
  if (Number.isFinite(ms)) return ms;
  return new Date(raw).getTime();
}

export function cleanPostTitle(rawTitle: string): string {
  return cleanHtml(rawTitle)
    .replace(/^(?:easy\s+cheapie|hot\s+deal|hurry|run|new|score|grab|get)\s*[!:–\-]?\s*/i, "")
    .replace(/\{[^}]*\}/g, "")
    .replace(/\bjust\s+use\s+your\s+phone\b/gi, "")
    .replace(/\(\s*(?:reg(?:ularly)?\.?\s*)?\$\s?\d+(?:\.\d{1,2})?(?:\s*each)?\s*\)/gi, "")
    .replace(/\b(?:for\s+)?(?:only|just)\s+\$\s?\d+(?:\.\d{1,2})?(?:\s*each)?\b/gi, "")
    .replace(/\b\d+\s*¢\b/g, "")
    .replace(/\(\s*(?:each)?\s*\)/g, "")
    .replace(/\s*[!|]+\s*$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 84);
}

export function scoreCouponPost(title: string, body: string, opts: { weeklyAds?: boolean } = {}): number {
  const titleStore = STORE_RULES.find(([, re]) => re.test(title))?.[0];
  if (opts.weeklyAds && titleStore && WEEKLY_AD_RE.test(title)) return 50; // read these first
  if (NOISE_TITLE_RE.test(title)) return -1;
  // Reject posts clearly about another retailer (Publix, Kroger, Amazon, etc.) unless one of our 8 stores is in the title
  if (OTHER_STORE_TITLE_RE.test(title) && !titleStore) return -1;

  const combined = `${title}\n${body}`;
  const anyStore = titleStore ?? STORE_RULES.find(([, re]) => re.test(combined))?.[0];
  if (!anyStore) return -1;
  if (!/\$\s?\d|\d+\s*(?:¢|cents?)\b/i.test(combined)) return -1;

  const signals = new Set((combined.match(COUPON_SIGNAL_RE) ?? []).map((s) => s.toLowerCase()));
  if (signals.size === 0) return -1;

  let score = signals.size * 3;
  if (titleStore) score += 6;
  if (/\b(free|moneymaker|cheapie|bogo|b1g1|ibotta|extrabucks|walgreens\s+cash|register\s+rewards?|walmart\s+cash|coupon|rebate|digital)\b/i.test(title)) {
    score += 4;
  }
  if (/\breg(?:ularly)?\.?\s*\$\s?\d/i.test(combined)) score += 3;
  // Penalize posts where our store isn't in the title at all (likely a general roundup or sidebar mention)
  if (!titleStore) score -= 4;
  return score;
}

export function isQualityParsedDeal(draft: Draft): boolean {
  if (!draft.store) return false;
  if (!draft.title || draft.title.length < 6 || NOISE_TITLE_RE.test(draft.title)) return false;
  if (draft.retail_price < 0.5 || draft.retail_price > 80) return false;
  const totalSavings = draft.coupons_total + draft.rewards_back;
  if (totalSavings < 0.25) return false;
  // Guard against wildly misparsed totals (e.g. summing unrelated numbers in a roundup post)
  if (totalSavings > draft.retail_price * 2) return false;
  const net = draft.retail_price - draft.coupons_total - draft.rewards_back;
  if (net < -5) return false;
  return true;
}

/** Round-robin interleave highest-scoring posts across feeds so one busy blog doesn't crowd out others. */
export function selectBalancedPosts(candidates: CandidatePost[], maxPosts: number): CandidatePost[] {
  const byFeed = new Map<number, CandidatePost[]>();
  for (const c of candidates) {
    const arr = byFeed.get(c.feedIndex) ?? [];
    arr.push(c);
    byFeed.set(c.feedIndex, arr);
  }
  for (const arr of byFeed.values()) {
    arr.sort((a, b) => b.score - a.score || b.dateMs - a.dateMs);
  }

  const out: CandidatePost[] = [];
  const queues = [...byFeed.values()];
  while (out.length < maxPosts && queues.some((q) => q.length > 0)) {
    for (const q of queues) {
      const next = q.shift();
      if (next) {
        out.push(next);
        if (out.length >= maxPosts) break;
      }
    }
  }
  return out;
}

export type DiscoverOptions = {
  seenUrls?: Set<string>;
  maxPosts?: number;
  maxAgeDays?: number;
  useAi?: boolean;
  aiDelayMs?: number;
  timeoutMs?: number;
};

export async function discoverLiveDeals(opts: DiscoverOptions = {}): Promise<{ deals: Deal[]; scanned: number; feedsOk: number }> {
  const {
    seenUrls = new Set<string>(),
    maxPosts = 25,
    maxAgeDays = 7,
    useAi = false,
    aiDelayMs = 4000,
    timeoutMs = 12_000,
  } = opts;

  const parser = new Parser({
    timeout: timeoutMs,
    headers: { "User-Agent": "Mozilla/5.0 (compatible; StackSmart/1.0; +https://github.com/stacksmart)" },
  });

  let canUseAi = useAi && !!process.env.GEMINI_API_KEY;
  const aiWanted = canUseAi;
  const feeds = await Promise.allSettled(COUPON_FEEDS.map((u) => parser.parseURL(u)));
  let feedsOk = 0;
  const cutoff = Date.now() - maxAgeDays * 86_400_000;
  const candidates: CandidatePost[] = [];

  feeds.forEach((f, feedIndex) => {
    if (f.status === "rejected") {
      console.warn(`Feed failed: ${COUPON_FEEDS[feedIndex]}: ${f.reason}`);
      return;
    }
    feedsOk += 1;
    for (const item of f.value.items ?? []) {
      const link = item.link?.trim();
      if (!link || seenUrls.has(link)) continue;
      const dateMs = parseFeedDate(item.isoDate, item.pubDate);
      if (!Number.isFinite(dateMs) || dateMs < cutoff) continue;

      const title = cleanHtml(item.title ?? "");
      const rawBody = (item as { "content:encoded"?: string })["content:encoded"] || item.content || item.contentSnippet || "";
      const body = cleanHtml(rawBody).slice(0, 12000);
      const score = scoreCouponPost(title, body, { weeklyAds: canUseAi });
      if (score < 6) continue;

      candidates.push({ feedIndex, title, link, dateMs, body, score });
    }
  });

  const selected = selectBalancedPosts(candidates, maxPosts);
  const fresh: Deal[] = [];

  for (const post of selected) {
    const combined = `${post.title}\n\n${post.body}`;
    let addedFromAi = false;
    let aiFailed = false;

    if (canUseAi) {
      try {
        for (const ai of await aiParseMany(combined)) {
          const deal = draftToDeal(ai.draft, ai.es);
          fresh.push({
            ...deal,
            id: dealKey(deal).replace(/[^a-z0-9]+/g, "-"),
            custom: undefined,
            needs_review: true,
            requires_app: ai.requires_app,
            source_url: post.link,
          });
          addedFromAi = true;
        }
      } catch (e) {
        aiFailed = true;
        console.warn(`AI parse failed for ${post.link}, falling back to rules: ${String(e).slice(0, 120)}`);
        // daily quota used up: stop calling the AI for the rest of this run
        if (/Gemini 429/.test(String(e)) && /PerDay/.test(String(e))) canUseAi = false;
      }
      if (aiDelayMs > 0) await new Promise((r) => setTimeout(r, aiDelayMs));
    }

    // AI ran fine and found nothing = the post has no deal; AI off or failed = use the pattern reader
    if (!addedFromAi && (!aiWanted || aiFailed || !canUseAi)) {
      // Only rule-parse posts where one of our 8 stores is clearly named in the title
      const titleStore = STORE_RULES.find(([, re]) => re.test(post.title))?.[0];
      if (!titleStore) continue;

      const draft = parseDealText(combined);
      const title = cleanPostTitle(post.title);
      const finalDraft: Draft = {
        ...draft,
        store: titleStore,
        title: title.length >= 6 ? title : draft.title,
        steps:
          draft.steps.length > 0
            ? draft.steps.slice(0, 4)
            : [`Check "${title}" in store and clip matching digital coupons or rebates.`],
      };
      // When the title states final and shelf price, trust those over pattern-matched numbers from the prose
      const td = titleDeal(post.title, post.body);
      if (td) {
        // no shelf price in the post: fall back to the prose reader's, or skip rather than guess
        if (!td.retail) td.retail = finalDraft.retail_price > td.final ? finalDraft.retail_price : 0;
        if (!td.retail) continue;
        const saved = round2(td.retail - td.final);
        const rewards = Math.min(finalDraft.rewards_back, saved);
        Object.assign(finalDraft, { retail_price: td.retail, rewards_back: rewards, coupons_total: round2(saved - rewards) });
      }
      if (!isQualityParsedDeal(finalDraft)) continue;

      const deal = draftToDeal(finalDraft);
      if (!isExpired(deal)) {
        fresh.push({
          ...deal,
          id: dealKey(deal).replace(/[^a-z0-9]+/g, "-"),
          custom: undefined,
          needs_review: true,
          source_url: post.link,
        });
      }
    }
  }

  // Deduplicate by store + normalized title
  const byKey = new Map<string, Deal>();
  for (const d of fresh) byKey.set(dealKey(d), d);
  return { deals: [...byKey.values()], scanned: selected.length, feedsOk };
}
