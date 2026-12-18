export type Lang = "en" | "es";
export type Text = Record<Lang, string>;

export const STORES = ["cvs", "dollar-general", "family-dollar", "dollar-tree", "walgreens", "heb", "target", "walmart"] as const;
export type Store = (typeof STORES)[number];

export const STORE_NAMES: Record<Store, string> = {
  cvs: "CVS",
  "dollar-general": "Dollar General",
  "family-dollar": "Family Dollar",
  "dollar-tree": "Dollar Tree",
  walgreens: "Walgreens",
  heb: "H-E-B",
  target: "Target",
  walmart: "Walmart",
};

export const STORE_COUPON_URLS: Record<Store, string> = {
  cvs: "https://www.cvs.com/extracare/home",
  "dollar-general": "https://www.dollargeneral.com/deals/coupons",
  "family-dollar": "https://www.familydollar.com/smart-coupons",
  "dollar-tree": "https://www.dollartree.com/weekly-ad",
  walgreens: "https://www.walgreens.com/offers/offers.jsp",
  heb: "https://www.heb.com/digital-coupon/coupon-selection",
  target: "https://www.target.com/circle/offers",
  walmart: "https://www.walmart.com/shop/walmart-cash",
};

export const CATEGORIES = ["laundry", "personal", "household", "food", "baby"] as const;
export type Category = (typeof CATEGORIES)[number];

export type Deal = {
  id: string;
  store: Store;
  category: Category;
  title: Text;
  size: Text; // exact size/count/scent restrictions
  steps: Record<Lang, string[]>;
  retail_price: number;
  coupons_total: number; // instant savings at the register
  oop_cost: number;
  rewards_back: number; // ExtraBucks, Walgreens Cash, Ibotta, Fetch...
  rewards_type: string;
  net_cost: number;
  is_digital_only: boolean;
  requires_app: boolean;
  expires_at: string; // YYYY-MM-DD
  added_at: string;
  source_url?: string;
  needs_review?: boolean; // AI-extracted from a blog post, not checked by a person
  custom?: boolean;
};

export type TripItem = { deal: Deal; checked: boolean; qty?: number; oos?: boolean };

const DAY = 86_400_000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const endOfDay = (date: string) => (DATE_RE.test(date) ? new Date(date + "T23:59:59").getTime() : NaN);

export const isExpired = (d: Deal, now = Date.now()) => {
  const t = endOfDay(d.expires_at);
  return Number.isFinite(t) && t < now;
};
export const isExpiringSoon = (d: Deal, now = Date.now()) => {
  const t = endOfDay(d.expires_at);
  return Number.isFinite(t) && t >= now && t - now < 3 * DAY;
};
export const isFreebie = (d: Deal) => d.net_cost <= 0;
export const pctSaved = (retail: number, net: number) => (retail > 0 ? Math.round(((retail - net) / retail) * 100) : 0);

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const money = (n: number) => (n < 0 ? "-$" : "$") + Math.abs(n).toFixed(2);

/**
 * A coupon the shopper already holds.
 * off:   $amount off at the register once the trip's shelf-price subtotal reaches min
 *        (min 0 = rewards cash like ExtraBucks or Walgreens Cash, or a loose $X off).
 * spend: spend min (shelf price) on the chosen items, get amount back as rewards.
 */
export type WalletCoupon = {
  id: string;
  store: Store;
  kind: "off" | "spend";
  amount: number;
  min: number;
  label: string;
  expires_at: string; // "" = no end date
  active: boolean; // use it on this trip
  items: string[]; // spend: deal ids that count toward it
};

export const couponExpired = (c: WalletCoupon, now = Date.now()) => !!c.expires_at && endOfDay(c.expires_at) < now;
export type CouponStatus = { progress: number; unlocked: boolean; toUnlock: number; applied: number };

export function tripTotals(deals: Deal[], coupons: WalletCoupon[] = []) {
  const sum = (ds: Deal[], f: (d: Deal) => number) => round2(ds.reduce((s, d) => s + f(d), 0));
  const retail = sum(deals, (d) => d.retail_price);
  let oop = sum(deals, (d) => d.oop_cost);
  let rewards = sum(deals, (d) => d.rewards_back);
  let walletOff = 0;
  const status: Record<string, CouponStatus> = {};
  const usable = coupons.filter((c) => c.active && !couponExpired(c));

  // "$X off $Y" coupons scan before rewards cash; nothing takes the register total below $0
  const offs = usable.filter((c) => c.kind === "off").sort((a, b) => Number(b.min > 0) - Number(a.min > 0) || b.amount - a.amount);
  for (const c of offs) {
    const unlocked = retail >= c.min;
    const applied = unlocked ? round2(Math.min(c.amount, oop)) : 0;
    oop = round2(oop - applied);
    walletOff = round2(walletOff + applied);
    status[c.id] = { progress: retail, unlocked, toUnlock: unlocked ? 0 : round2(c.min - retail), applied };
  }
  for (const c of usable.filter((c) => c.kind === "spend")) {
    const spent = sum(deals.filter((d) => c.items.includes(d.id)), (d) => d.retail_price);
    const unlocked = c.min > 0 && spent >= c.min;
    if (unlocked) rewards = round2(rewards + c.amount);
    status[c.id] = { progress: spent, unlocked, toUnlock: unlocked ? 0 : round2(c.min - spent), applied: unlocked ? c.amount : 0 };
  }

  const net = round2(oop - rewards);
  return { retail, oop, rewards, net, pct: pctSaved(retail, net), walletOff, status };
}

/** Deals that count toward the register math: skips out-of-stock items and repeats each for its quantity. */
export const tripDeals = (items: TripItem[]) => items.filter((i) => !i.oos).flatMap((i) => Array<Deal>(Math.max(1, i.qty ?? 1)).fill(i.deal));

export const localDate = (d = new Date()) => d.toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
export const addDays = (n: number, from = new Date()) => localDate(new Date(from.getTime() + n * DAY));

// Store rewards print as coupons for a later trip, so they go to the Coupons tab. App cash (Ibotta, Fetch) doesn't.
const REWARD_DAYS: [RegExp, number][] = [
  [/extra\s?bucks/i, 28],
  [/register\s+rewards?/i, 14],
  [/walgreens\s+cash/i, 30],
  [/walmart\s+cash/i, 30],
  [/gift\s?card/i, 365],
];
export const rewardDays = (type: string) => REWARD_DAYS.find(([re]) => re.test(type))?.[1] ?? null;

export type EarnedReward = { label: string; amount: number; days: number };

/** Store rewards a finished trip should have printed, grouped by type. */
export function earnedRewards(store: Store, deals: Deal[], coupons: WalletCoupon[], status: Record<string, CouponStatus>): EarnedReward[] {
  const byType = new Map<string, number>();
  const add = (type: string, amt: number) => byType.set(type, round2((byType.get(type) ?? 0) + amt));
  for (const d of deals) if (d.rewards_back > 0 && rewardDays(d.rewards_type) !== null) add(d.rewards_type, d.rewards_back);
  const promoType = store === "cvs" ? "ExtraBucks" : store === "walgreens" ? "Walgreens Cash" : "Store rewards";
  for (const c of coupons) if (c.kind === "spend" && status[c.id]?.unlocked) add(c.label ? `${promoType} (${c.label})` : promoType, c.amount);
  return [...byType].map(([label, amount]) => ({ label, amount, days: rewardDays(label) ?? 30 }));
}

export type TripRecord = { id: string; date: string; store: Store; retail: number; paid: number; rewards: number; items: number };
export const tripSaved = (r: TripRecord) => round2(r.retail - r.paid + r.rewards);

export function savingsSummary(history: TripRecord[], now = new Date()) {
  const month = localDate(now).slice(0, 7);
  const total = (rs: TripRecord[]) => round2(rs.reduce((s, r) => s + tripSaved(r), 0));
  return {
    month: total(history.filter((r) => r.date.startsWith(month))),
    year: total(history.filter((r) => r.date.startsWith(month.slice(0, 4)))),
    all: total(history),
    trips: history.length,
  };
}

/** Deals to add to reach a coupon's minimum: ones that close the gap on their own first, then cheapest net cost. */
export const fillGap = (gap: number, candidates: Deal[], n = 3) =>
  candidates
    .filter((d) => !isExpired(d))
    .sort((a, b) => Number(b.retail_price >= gap) - Number(a.retail_price >= gap) || a.net_cost - b.net_cost)
    .slice(0, n);

/** Feed and pasted links become hrefs: allow only http(s), never javascript:, data: or relative URLs. */
export function safeUrl(u?: string): string | undefined {
  try {
    return u && /^https?:$/.test(new URL(u).protocol) ? u : undefined;
  } catch {
    return undefined;
  }
}
