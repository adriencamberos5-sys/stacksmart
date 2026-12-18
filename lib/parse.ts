// Rule-based reader for coupon captions and blog posts. Works offline with no API key.
import { round2, type Category, type Deal, type Store } from "./deals.ts";

export type Draft = {
  title: string;
  store: Store | "";
  category: Category;
  size: string;
  retail_price: number;
  coupons_total: number;
  rewards_back: number;
  rewards_type: string;
  steps: string[];
  is_digital_only: boolean;
  expires_at: string;
};

const NUM = String.raw`\$\s?(\d+(?:\.\d{1,2})?)`;
const CENTS = String.raw`\b(\d{1,2})\s*(?:¢|cents?\b)`;

export const STORE_RULES: [Store, RegExp][] = [
  ["family-dollar", /family\s*dollar|smart\s+coupons?/i],
  ["dollar-general", /dollar\s*general|\bdg\b(?:\s+(?:digital|app|deal|coupon|store))?|\bdg\b/i],
  ["dollar-tree", /dollar\s*tree/i],
  ["cvs", /\bcvs\b|extra\s?bucks|\becb\b/i],
  ["walgreens", /walgreens|\bwags\b|walgreens\s+cash|register\s+rewards?/i],
  ["heb", /\bh-?e-?b\b|combo\s+loco|hill\s+country\s+fare/i],
  ["target", /\btarget\b|target\s+circle/i],
  ["walmart", /walmart|walmart\s+cash/i],
];

const CATEGORY_RULES: [Category, RegExp][] = [
  ["laundry", /tide|gain|detergent|laundry|downy|bounce|all\s+free|persil|oxiclean|arm\s*&\s*hammer|snuggle|scent\s+beads|dryer\s+sheets/i],
  ["baby", /diaper|wipes|pampers|huggies|luvs|baby|formula|pull-?ups|gerber|enfamil|similac/i],
  [
    "personal",
    /toothpaste|colgate|crest|oral-?b|shampoo|conditioner|body\s+wash|dove|deodorant|razor|gillette|venus|bic|advil|tylenol|aleve|vitamin|lotion|toothbrush|listerine|scope|pantene|head\s*&\s*shoulders|garnier|secret|old\s+spice|degree|axe|nivea|eucerin|cetaphil|cerave|neutrogena|makeup|mascara|covergirl|maybelline|revlon|tresemme|suave|halls|cough\s+drops|band-?aid/i,
  ],
  [
    "food",
    /cereal|coffee|chips|snack|soda|bread|cheese|pasta|candy|cheerios|lay'?s|mac\b|broth|soup|cracker|oreo|doritos|pepsi|coca-?cola|coke|gatorade|folgers|starbucks|yogurt|chobani|pizza|kellogg|quaker|kraft|nabisco|milk|butter|granola|oatmeal|juice|tea|chocolate/i,
  ],
];

const REWARD_RE = new RegExp(
  NUM +
    String.raw`\s*(?:in\s+)?(extra\s?bucks|ecb\b|eb\b|walgreens\s+cash|w\s?cash|register\s+rewards?|rr\b|walmart\s+cash|ibotta|fetch|aisle|shopkick|swagbucks|checkout\s*51|cash\s?back|gift\s?card|rebate|back\b)`,
  "gi",
);

const CENTS_REWARD_RE = new RegExp(
  CENTS + String.raw`\s*(?:in\s+)?(ibotta|fetch|aisle|shopkick|swagbucks|checkout\s*51|cash\s?back|rebate|back\b)`,
  "gi",
);

// Supports "$2 off", "$1.50/1", "$2 digital", "-$2", "Clip $1.50 Colgate digital coupon", "Save $2 on Tide"
// Excludes "$5 off $25" store-wide basket threshold coupons.
const COUPON_RE = new RegExp(
  String.raw`(?:-\s?` +
    NUM +
    String.raw`)|(?:` +
    NUM +
    String.raw`\s*(?:off(?!\s*\$)|\/\s?\d|digital|coupon|dc\b|mq\b|q\b|mfr|manufacturer|circle|smart\s+coupon))|(?:(?:clip|use|save|load)\s+(?:the\s+|a\s+)?` +
    NUM +
    String.raw`(?:\s+off(?!\s*\$))?(?:\s+[a-z0-9&'’\-]+){0,3}\s*(?:digital|coupon|circle|offer|app|promo|code|savings?))`,
  "gi",
);

const CENTS_COUPON_RE = new RegExp(
  CENTS + String.raw`\s*(?:off(?!\s*\$)|\/\s?\d|digital|coupon|dc\b|mq\b|q\b|circle|smart\s+coupon)`,
  "gi",
);

const PCT_COUPON_RE = /\b([1-6]?\d)\s*%\s*off\b(?:\s+(?:target\s+circle|circle|digital|coupon|app|in-?store|sale))?/gi;

const RETAIL_RE = new RegExp(
  String.raw`(?:reg(?:ular(?:ly)?)?\.?|retail|shelf|priced?(?:\s+at)?|on\s+sale\s+(?:for|at)|sale(?:\s+price)?)\s*:?\s*` + NUM,
  "i",
);

const MULTIBUY_FOR_RE = new RegExp(String.raw`\b([2-6])\s*(?:for|\/)\s*` + NUM, "i");
const MULTIBUY_EACH_RE = new RegExp(
  String.raw`\bbuy\s*\(?([2-6])\)?\b[^.\n$]{0,60}?(?:at|@|for|priced\s+at)?\s*` + NUM + String.raw`(?:\s*(?:each|ea\.?|apiece))?`,
  "i",
);
const BOGO_FREE_RE = /\b(?:bogo|b1g1|buy\s+(?:one|1)\s*,?\s*get\s+(?:one|1))\s+free\b/i;
const BOGO_HALF_RE = /\b(?:bogo|b1g1|buy\s+(?:one|1)\s*,?\s*get\s+(?:one|1))\s+(?:50%|half)\s*off\b/i;
const ANY_PRICE_RE = new RegExp(NUM, "g");

const REWARD_NAMES: [RegExp, string][] = [
  [/extra|ecb|^eb$/i, "ExtraBucks"],
  [/walgreens|w\s?cash/i, "Walgreens Cash"],
  [/register|^rr$/i, "Register Rewards"],
  [/walmart\s+cash/i, "Walmart Cash"],
  [/ibotta/i, "Ibotta"],
  [/fetch/i, "Fetch"],
  [/aisle/i, "Aisle"],
  [/shopkick/i, "Shopkick"],
  [/swagbucks/i, "Swagbucks"],
  [/checkout/i, "Checkout 51"],
  [/gift/i, "Gift card"],
];

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  ndash: "–", mdash: "—", lsquo: "'", rsquo: "'", ldquo: '"', rdquo: '"',
  hellip: "…", cent: "¢",
};

/** Decodes HTML entities and strips script/style blocks and tags cleanly. */
export function cleanHtml(raw = ""): string {
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<(?:br|\/p|\/div|\/li|\/h[1-6]|\/tr)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : " ";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : " ";
    })
    .replace(/&([a-z]+);/gi, (_, name) => NAMED_ENTITIES[name.toLowerCase()] ?? " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/** Extracts an expiration date like "ends 12/26", "thru Dec 24", or "12/13 - 12/19" as YYYY-MM-DD. */
export function parseExpiryDate(text: string, now = Date.now()): string {
  const ref = new Date(now);
  const pad = (n: number) => String(n).padStart(2, "0");

  const toIso = (m: number, d: number, y?: number) => {
    if (m < 1 || m > 12 || d < 1 || d > 31) return "";
    let year = y ? (y < 100 ? 2000 + y : y) : ref.getUTCFullYear();
    if (!y) {
      const candidate = Date.UTC(year, m - 1, d, 23, 59, 59);
      // If a month/day without year is >60 days in the past, assume next year (e.g. Dec -> Jan)
      if (candidate < now - 60 * 86_400_000) year += 1;
    }
    return `${year}-${pad(m)}-${pad(d)}`;
  };

  // Explicit numeric: ends 12/26, thru 12/24/26, exp 1/2/2027, 12/13 - 12/19
  const numMatch =
    text.match(/\b(?:ends?|thru|through|valid\s+(?:thru|through|until)|exp(?:ires?)?\.?)\s*:?\s*(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/i) ??
    text.match(/\b\d{1,2}[\/\-]\d{1,2}\s*(?:-|–|to|thru)\s*(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/i);
  if (numMatch) return toIso(+numMatch[1], +numMatch[2], numMatch[3] ? +numMatch[3] : undefined);

  // Month name: ends Dec 26, through January 3
  const wordMatch = text.match(
    /\b(?:ends?|thru|through|valid\s+(?:thru|through|until)|exp(?:ires?)?\.?)\s*:?\s*(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:,?\s*(\d{4}))?\b/i,
  );
  if (wordMatch) {
    const mon = MONTHS[wordMatch[1].toLowerCase()];
    if (mon) return toIso(mon, +wordMatch[2], wordMatch[3] ? +wordMatch[3] : undefined);
  }

  return "";
}

function isResultPriceContext(text: string, index: number): boolean {
  const before = text.slice(Math.max(0, index - 28), index).toLowerCase();
  const after = text.slice(index, index + 22).toLowerCase();
  return /\b(?:final|pay|oop|out\s+of\s+pocket|net|just|only|as\s+low\s+as|=)\s*:?\s*$/.test(before) || /^\$\s?\d+(?:\.\d{1,2})?\s*(?:each\s+after|after\s+(?:coupon|rebate|reward)|final|net)\b/.test(after);
}

const PRICE = String.raw`\$\s?(\d+(?:\.\d{1,2})?)`;
const TITLE_LEAD_RE = new RegExp("^" + PRICE + String.raw`\s+(?!off\b)`, "i");
const TITLE_TAIL_RE = new RegExp(String.raw`\b(?:for|just|only)\s+` + PRICE + String.raw`\b`, "i");
const TITLE_REG_RE = new RegExp(String.raw`\(\s*(?:reg\.?|regularly|retail)\s*` + PRICE, "i");
// Southern Savers-style matchup line: "L'Oreal Elvive Shampoo 12.6 Oz, $5.49"
const SIZE_PRICE_RE = new RegExp(String.raw`\b(?:oz|ct|count|pk|pack|rolls?|loads|lbs?)\b\.?\s*,?\s*` + PRICE, "i");

/**
 * Many deal-blog titles state the result outright: "$3.58 Secret Deodorant at CVS (reg. $8.39)",
 * "Score Head & Shoulders for $2.49". Returns the final price, and the shelf price when the post gives one (else 0).
 */
export function titleDeal(title: string, body = ""): { final: number; retail: number } | null {
  const m = title.match(TITLE_LEAD_RE) ?? title.match(TITLE_TAIL_RE);
  if (!m) return null;
  const final = +m[1];
  const reg = +(title.match(TITLE_REG_RE)?.[1] ?? body.match(TITLE_REG_RE)?.[1] ?? body.match(SIZE_PRICE_RE)?.[1] ?? 0);
  return { final, retail: reg > final ? reg : 0 }; // retail 0 = the post didn't give a shelf price
}

export function parseDealText(raw: string, now = Date.now()): Draft {
  const text = cleanHtml(raw).slice(0, 5000);
  const lines = text
    .split(/\n+/)
    .map((l) => l.replace(/^[\s•*\-–·✅👉➡️▶️🔥\d.)]+/u, "").trim())
    .filter(Boolean);
  const used = new Set<number>(); // char offsets of prices already counted

  let rewards = 0;
  let rewardsType = "";
  for (const m of text.matchAll(REWARD_RE)) {
    rewards += +m[1];
    used.add(m.index!);
    rewardsType ||= REWARD_NAMES.find(([re]) => re.test(m[2]))?.[1] ?? "";
  }
  for (const m of text.matchAll(CENTS_REWARD_RE)) {
    rewards += +m[1] / 100;
    rewardsType ||= REWARD_NAMES.find(([re]) => re.test(m[2]))?.[1] ?? "";
  }

  let coupons = 0;
  for (const m of text.matchAll(COUPON_RE)) {
    const val = +(m[1] ?? m[2] ?? m[3]);
    if (!Number.isFinite(val) || val <= 0) continue;
    const dollarOffset = m[0].indexOf("$");
    const at = m.index! + (dollarOffset >= 0 ? dollarOffset : 0);
    if (used.has(at)) continue;
    coupons += val;
    used.add(at);
  }
  for (const m of text.matchAll(CENTS_COUPON_RE)) {
    coupons += +m[1] / 100;
  }

  // Detect shelf/retail price (supporting multi-buy, regular price, and avoiding Final/Pay/Net lines)
  let retail = 0;
  let unitPrice = 0;
  const multiFor = text.match(MULTIBUY_FOR_RE);
  const multiEach = text.match(MULTIBUY_EACH_RE);
  const retailMatch = text.match(RETAIL_RE);

  if (multiFor) {
    retail = +multiFor[2];
    unitPrice = round2(retail / +multiFor[1]);
  } else if (multiEach) {
    const qty = +multiEach[1];
    unitPrice = +multiEach[2];
    const isTotal = /\bfor\s+\$\s?\d/i.test(multiEach[0]) && !/\b(?:each|ea\.?|apiece)\b/i.test(multiEach[0]);
    retail = isTotal ? unitPrice : round2(qty * unitPrice);
  } else if (retailMatch) {
    retail = +retailMatch[1];
    unitPrice = retail;
  }

  if (!retail) {
    const candidates = [...text.matchAll(ANY_PRICE_RE)].filter((m) => !used.has(m.index!) && !isResultPriceContext(text, m.index!));
    const fallback = candidates[0] ?? [...text.matchAll(ANY_PRICE_RE)].find((m) => !used.has(m.index!));
    if (fallback) {
      retail = +fallback[1];
      unitPrice = retail;
    } else {
      const centPrice = text.match(new RegExp(CENTS, "i"));
      if (centPrice) {
        retail = round2(+centPrice[1] / 100);
        unitPrice = retail;
      }
    }
  }

  // Handle BOGO Free / BOGO 50% off when a single unit price is stated
  if (unitPrice > 0 && !multiFor && !multiEach) {
    if (BOGO_FREE_RE.test(text)) {
      retail = round2(unitPrice * 2);
      const isRebateBogo = /bogo\s+free\s+(?:aisle|ibotta|fetch|rebate)/i.test(text) || /(?:aisle|ibotta|fetch)\s+bogo\s+free/i.test(text);
      if (isRebateBogo) {
        rewards = round2(rewards + unitPrice);
        rewardsType ||= REWARD_NAMES.find(([re]) => re.test(text))?.[1] ?? "Rebate";
      } else {
        coupons = round2(coupons + unitPrice);
      }
    } else if (BOGO_HALF_RE.test(text)) {
      retail = round2(unitPrice * 2);
      coupons = round2(coupons + unitPrice * 0.5);
    }
  }

  // Handle percentage coupons (e.g. "20% off Target Circle") if not already a BOGO 50% off match
  if (retail > 0 && !BOGO_HALF_RE.test(text)) {
    const pctMatch = [...text.matchAll(PCT_COUPON_RE)].find((m) => {
      const idx = m.index ?? 0;
      const before = text.slice(Math.max(0, idx - 20), idx).toLowerCase();
      return !/up\s+to\s*$/.test(before) && !/save\s+up\s+to\s*$/.test(before);
    });
    if (pctMatch && coupons === 0) {
      const pct = +pctMatch[1];
      if (pct >= 5 && pct <= 65) coupons = round2((retail * pct) / 100);
    }
  }

  // The item is usually the line with its shelf price, not the hype header above it
  const itemLine =
    lines.find((l) => /\$\s?\d/.test(l) && !/off|coupon|reward|bucks|ibotta|fetch|aisle|back|final|=|\bnet\b/i.test(l)) ??
    lines[0] ??
    "";
  const title = itemLine
    .replace(/(?:reg(?:ular(?:ly)?)?\.?|retail|priced?(?:\s+at)?|on\s+sale\s+for|sale)?\s*:?\s*\$\s?\d+(?:\.\d{1,2})?/gi, "")
    .replace(/[#@]\S+/g, "")
    .replace(/[\s\-–:]+$/, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);

  const actionLines = lines
    .filter((l) => l !== itemLine)
    .filter((l) => /\b(buy|clip|use|get|pay|scan|load|unlock|submit|earn|redeem|grab|pick\s+up)\b/i.test(l))
    .slice(0, 6);

  const hasDigitalSignal = /digital|clip|app\b|ibotta|fetch|aisle|circle|smart\s+coupon|walmart\s+cash|rebate/i.test(text);
  const hasPaperSignal = /paper|insert|\bmq\b|printable|\bss\b|sunday\s+paper/i.test(text);

  return {
    title,
    store: STORE_RULES.find(([, re]) => re.test(lines[0] ?? ""))?.[0] ?? STORE_RULES.find(([, re]) => re.test(text))?.[0] ?? "",
    category: CATEGORY_RULES.find(([, re]) => re.test(text))?.[0] ?? "household",
    size: text.match(/\b\d+(?:\.\d+)?(?:\s*[–\-]\s*\d+(?:\.\d+)?)?\s?(?:fl\.?\s?oz|oz|ct|count|pk|pack|gal|lb|rolls?|loads)\b/i)?.[0] ?? "",
    retail_price: round2(retail),
    coupons_total: round2(Math.min(coupons, retail || coupons)),
    rewards_back: round2(rewards),
    rewards_type: rewardsType,
    steps: actionLines.length ? actionLines : lines.slice(1, 5),
    is_digital_only: hasDigitalSignal && !hasPaperSignal,
    expires_at: parseExpiryDate(text, now),
  };
}

const plusDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

/** Turns a checked draft into a deal card. Spanish copies English unless the AI supplied a translation. */
export function draftToDeal(d: Draft, es?: { title?: string; size?: string; steps?: string[] }): Deal {
  const oop = round2(Math.max(0, d.retail_price - d.coupons_total));
  d = { ...d, steps: d.steps.map((s) => s.trim()).filter(Boolean) };
  return {
    id: "custom-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    store: d.store || "cvs",
    category: d.category,
    title: { en: d.title || "Custom deal", es: es?.title || d.title || "Oferta personalizada" },
    size: { en: d.size, es: es?.size || d.size },
    steps: { en: d.steps, es: es?.steps?.length ? es.steps : d.steps },
    retail_price: d.retail_price,
    coupons_total: d.coupons_total,
    oop_cost: oop,
    rewards_back: d.rewards_back,
    rewards_type: d.rewards_type,
    net_cost: round2(oop - d.rewards_back),
    is_digital_only: d.is_digital_only,
    requires_app: d.is_digital_only,
    expires_at: d.expires_at || plusDays(7),
    added_at: new Date().toISOString().slice(0, 10),
    custom: true,
  };
}
