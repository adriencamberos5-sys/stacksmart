import { test } from "node:test";
import assert from "node:assert/strict";
import { tripTotals, safeUrl, isExpired, isExpiringSoon, tripDeals, earnedRewards, savingsSummary, fillGap, type Deal, type WalletCoupon } from "./deals.ts";
import { parseDealText, draftToDeal, cleanHtml, parseExpiryDate, titleDeal } from "./parse.ts";
import { scoreCouponPost, cleanPostTitle, selectBalancedPosts, isQualityParsedDeal, parseFeedDate } from "./rss.ts";
import { getRebateLink } from "./referrals.ts";

const deal = (retail: number, coupons: number, rewards: number, expires = "2099-01-01"): Deal =>
  draftToDeal({ title: "x", store: "dollar-general", category: "food", size: "", retail_price: retail, coupons_total: coupons, rewards_back: rewards, rewards_type: "", steps: [], is_digital_only: true, expires_at: expires });

test("trip math without basket offer", () => {
  const t = tripTotals([deal(10, 2, 5), deal(4, 0, 1)]);
  assert.deepEqual([t.retail, t.oop, t.rewards, t.net, t.pct], [14, 12, 6, 6, 57]);
});

const coupon = (kind: "off" | "spend", amount: number, min: number, items: string[] = [], extra: Partial<WalletCoupon> = {}): WalletCoupon => ({
  id: Math.random().toString(36), store: "dollar-general", kind, amount, min, label: "", expires_at: "", active: true, items, ...extra,
});

test("DG $5 off $25 only after $25 pre-coupon", () => {
  const c = coupon("off", 5, 25);
  const under = tripTotals([deal(18.5, 2, 0)], [c]);
  assert.equal(under.walletOff, 0);
  assert.equal(under.status[c.id].toUnlock, 6.5);
  const over = tripTotals([deal(18.5, 2, 0), deal(6.5, 1, 0)], [c]);
  assert.equal(over.walletOff, 5);
  assert.equal(over.oop, 17); // 25 - 3 coupons - 5
});

test("register total never goes below zero, even with rewards cash", () => {
  const t = tripTotals([deal(26, 20, 0)], [coupon("off", 5, 25), coupon("off", 10, 0)]);
  assert.equal(t.oop, 0);
  assert.equal(t.walletOff, 6); // $5 off $25 first ($6 -> $1), then ExtraBucks cover the last $1
});

test("spend-and-get counts only chosen items and pays out as rewards", () => {
  const a = deal(12, 2, 0), b = deal(10, 0, 0), c = deal(9, 0, 0);
  const promo = coupon("spend", 10, 20, [a.id, b.id]);
  const t = tripTotals([a, b, c], [promo]);
  assert.equal(t.status[promo.id].progress, 22);
  assert.equal(t.rewards, 10);
  const short = tripTotals([a, c], [promo]);
  assert.equal(short.status[promo.id].toUnlock, 8);
  assert.equal(short.rewards, 0);
});

test("inactive and expired coupons are ignored", () => {
  const t = tripTotals([deal(30, 0, 0)], [coupon("off", 5, 25, [], { active: false }), coupon("off", 5, 25, [], { expires_at: "2000-01-01" })]);
  assert.equal(t.walletOff, 0);
});

test("moneymaker has negative net", () => {
  assert.equal(deal(8.99, 2, 7).net_cost, -0.01);
});

test("expiry helpers", () => {
  const now = new Date("2026-12-18T12:00:00").getTime();
  assert.equal(isExpired(deal(1, 0, 0, "2026-12-17"), now), true);
  assert.equal(isExpiringSoon(deal(1, 0, 0, "2026-12-19"), now), true);
  assert.equal(isExpiringSoon(deal(1, 0, 0, "2026-12-30"), now), false);
});

test("parses a typical CVS caption", () => {
  const d = parseDealText(`🔥 Tide PODS deal at CVS! 🔥
Tide PODS 16 ct reg $6.99
Clip the $2 off digital coupon
Get $5 ExtraBucks back
Final: FREE!! #couponing`);
  assert.equal(d.title, "Tide PODS 16 ct");
  assert.equal(d.store, "cvs");
  assert.equal(d.category, "laundry");
  assert.equal(d.retail_price, 6.99);
  assert.equal(d.coupons_total, 2);
  assert.equal(d.rewards_back, 5);
  assert.equal(d.rewards_type, "ExtraBucks");
  assert.equal(d.size, "16 ct");
  assert.equal(d.is_digital_only, true);
  assert.ok(d.steps.some((s) => s.startsWith("Clip")));
});

test("ignores store-wide $5 off $25 and paper coupons flip digital-only", () => {
  const d = parseDealText(`Dollar General Gain 65 oz $7.95
$1 off paper insert coupon
Use $5 off $25 Saturday`);
  assert.equal(d.title, "Dollar General Gain 65 oz");
  assert.equal(d.store, "dollar-general");
  assert.equal(d.retail_price, 7.95);
  assert.equal(d.coupons_total, 1);
  assert.equal(d.is_digital_only, false);
});

test("parses multi-buy, brand-in-coupon phrasing, cents, and expiry dates", () => {
  const now = new Date("2026-12-18T12:00:00Z").getTime();
  const d = parseDealText(
    `Crest Toothpaste 2 for $6 at Target
Clip $2 Crest Target Circle digital coupon
Submit for 50¢ Ibotta rebate
Deal ends 12/26`,
    now,
  );
  assert.equal(d.store, "target");
  assert.equal(d.category, "personal");
  assert.equal(d.retail_price, 6);
  assert.equal(d.coupons_total, 2);
  assert.equal(d.rewards_back, 0.5);
  assert.equal(d.rewards_type, "Ibotta");
  assert.equal(d.expires_at, "2026-12-26");
  assert.equal(d.is_digital_only, true);
});

test("parses BOGO Free rebate deal and avoids Final price as retail", () => {
  const d = parseDealText(`Easy Cheapie! Ocean's Halo Broths just $0.99 each at Walmart!
Ocean's Halo Organic Broth cartons are priced at $3.98 each.
We have a BOGO Free Aisle rebate and a $1 Ibotta rebate.`);
  assert.equal(d.store, "walmart");
  assert.equal(d.category, "food");
  assert.equal(d.retail_price, 7.96);
  assert.equal(d.rewards_back, 4.98);
});

test("cleans HTML scripts and entities cleanly", () => {
  const cleaned = cleanHtml(`<p>H-E-B &#38; Save &#36;2</p><script>alert(1)</script><p>Ends 12/24</p>`);
  assert.ok(cleaned.includes("H-E-B & Save $2"));
  assert.ok(!cleaned.includes("alert"));
});

test("parses rollover expiry dates across new year", () => {
  const dec = new Date("2026-12-20T12:00:00Z").getTime();
  assert.equal(parseExpiryDate("Valid through Jan 3", dec), "2027-01-03");
  assert.equal(parseExpiryDate("Weekly deal 12/13 - 12/19", dec), "2026-12-19");
});

test("scores coupon posts, rejects unsupported stores and roundups, and balances feeds", () => {
  assert.ok(scoreCouponPost("Ocean's Halo Broth $0.99 at Walmart (reg. $3.98)", "BOGO Free Aisle rebate + $1 Ibotta") > 10);
  assert.equal(scoreCouponPost("99¢ Halls Cough Drops at Publix", "Use Ibotta rebate, also sold at Walmart"), -1);
  assert.equal(scoreCouponPost("Top 10 Target Deals This Week", "Target Circle $2 off"), -1);
  assert.equal(cleanPostTitle("Easy Cheapie! Ocean's Halo Broths just $0.99 each at Walmart (reg. $3.98)! {Rebates}"), "Ocean's Halo Broths at Walmart");

  const balanced = selectBalancedPosts(
    [
      { feedIndex: 0, title: "a1", link: "1", dateMs: 1, body: "", score: 10 },
      { feedIndex: 0, title: "a2", link: "2", dateMs: 1, body: "", score: 9 },
      { feedIndex: 1, title: "b1", link: "3", dateMs: 1, body: "", score: 8 },
    ],
    2,
  );
  assert.deepEqual(balanced.map((p) => p.title), ["a1", "b1"]);
  assert.equal(isQualityParsedDeal(parseDealText("Tide PODS at CVS reg $6.99\nClip $2 digital coupon")), true);
  assert.equal(isQualityParsedDeal(parseDealText("Random post with no prices")), false);
});

test("quantity repeats a deal and out-of-stock items drop out of the math", () => {
  const a = deal(4, 1, 0), b = deal(10, 0, 0);
  const ds = tripDeals([{ deal: a, checked: false, qty: 3 }, { deal: b, checked: false, oos: true }]);
  assert.equal(ds.length, 3);
  assert.equal(tripTotals(ds).retail, 12);
});

test("earned rewards: store rewards and unlocked promos, not app cash", () => {
  const eb = { ...deal(10, 0, 5), rewards_type: "ExtraBucks" };
  const ibotta = { ...deal(5, 0, 1), rewards_type: "Ibotta" };
  const promo = coupon("spend", 10, 10, [eb.id], { store: "cvs", label: "P&G" });
  const t = tripTotals([eb, ibotta], [promo]);
  assert.deepEqual(earnedRewards("cvs", [eb, ibotta], [promo], t.status), [
    { label: "ExtraBucks", amount: 5, days: 28 },
    { label: "ExtraBucks (P&G)", amount: 10, days: 28 },
  ]);
});

test("savings summary by month and year", () => {
  const r = (date: string, retail: number, paid: number, rewards: number) => ({ id: date, date, store: "cvs" as const, retail, paid, rewards, items: 1 });
  const s = savingsSummary([r("2026-12-02", 20, 10, 5), r("2026-11-30", 10, 8, 0), r("2025-12-01", 50, 0, 0)], new Date("2026-12-18T12:00:00"));
  assert.deepEqual(s, { month: 15, year: 17, all: 67, trips: 3 });
});

test("fill the gap prefers one item that closes it, cheapest net first", () => {
  const small = deal(2, 0, 0), bigCheap = deal(8, 6, 0), bigPricey = deal(9, 0, 0);
  assert.deepEqual(fillGap(7, [small, bigPricey, bigCheap]).map((d) => d.retail_price), [8, 9, 2]);
});

test("rebate referral links detect Ibotta/Fetch/Aisle and ignore non-rebate rewards", () => {
  assert.equal(getRebateLink("Ibotta")?.app, "Ibotta");
  assert.equal(getRebateLink("", ["Scan your receipt in Fetch for 1,000 points"])?.app, "Fetch");
  assert.equal(getRebateLink("ExtraBucks"), null);
});

test("reads final and shelf price from deal-blog titles", () => {
  assert.deepEqual(titleDeal("$3.58 Secret Deodorant at CVS (reg. $8.39)"), { final: 3.58, retail: 8.39 });
  assert.deepEqual(
    titleDeal("$2.49 L'Oreal Elvive Shampoo & Conditioner at CVS", "CVS Deal (ends 12/26): $3 ECB wyb (2) L'Oreal Elvive Shampoo 12.6 Oz, $5.49, […]"),
    { final: 2.49, retail: 5.49 },
  );
  assert.deepEqual(titleDeal("Score Head & Shoulders Haircare for $2.49", "Head & Shoulders 12.5 oz, $8.99"), { final: 2.49, retail: 8.99 });
  assert.equal(titleDeal("$5 off $30 Target Home Deals"), null); // a store coupon, not a price
  assert.deepEqual(titleDeal("$1.49 Neutrogena Wipes at CVS"), { final: 1.49, retail: 0 }); // no shelf price: caller decides
});

test("weekly ad posts are skipped by the pattern reader but read first by the AI", () => {
  const title = "12/20 - 12/26 Walgreens flyer";
  const body = "Tide $2 off digital coupon, Dove $7 Register Rewards, reg $8.99";
  assert.equal(scoreCouponPost(title, body), -1);
  assert.equal(scoreCouponPost(title, body, { weeklyAds: true }), 50);
});

test("parseFeedDate normalizes 2-digit Slickdeals years", () => {
  const ms = parseFeedDate(undefined, "Fri, 18 Dec 26 07:40:09 +0000");
  assert.equal(new Date(ms).getUTCFullYear(), 2026);
});

test("only http(s) links become hrefs", () => {
  assert.equal(safeUrl("https://www.southernsavers.com/cvs/x"), "https://www.southernsavers.com/cvs/x");
  assert.equal(safeUrl("javascript:alert(1)"), undefined);
  assert.equal(safeUrl("data:text/html,hi"), undefined);
  assert.equal(safeUrl("/relative"), undefined);
  assert.equal(safeUrl(undefined), undefined);
});
