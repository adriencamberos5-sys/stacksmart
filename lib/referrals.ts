// Optional referral/affiliate links for rebate apps mentioned in deals.
// Add your own referral URLs in .env or Vercel Environment Variables (NEXT_PUBLIC_REF_*).

export type RebateLink = {
  app: string;
  url: string;
  hasBonus: boolean;
};

const REBATE_CONFIG: { key: string; app: string; match: RegExp; envUrl?: string; fallbackUrl: string }[] = [
  {
    key: "ibotta",
    app: "Ibotta",
    match: /ibotta/i,
    envUrl: process.env.NEXT_PUBLIC_REF_IBOTTA,
    fallbackUrl: "https://home.ibotta.com/",
  },
  {
    key: "fetch",
    app: "Fetch",
    match: /fetch/i,
    envUrl: process.env.NEXT_PUBLIC_REF_FETCH,
    fallbackUrl: "https://fetch.com/",
  },
  {
    key: "aisle",
    app: "Aisle",
    match: /\baisle\b/i,
    envUrl: process.env.NEXT_PUBLIC_REF_AISLE,
    fallbackUrl: "https://discover.gotoaisle.com/",
  },
  {
    key: "shopkick",
    app: "Shopkick",
    match: /shopkick/i,
    envUrl: process.env.NEXT_PUBLIC_REF_SHOPKICK,
    fallbackUrl: "https://www.shopkick.com/",
  },
  {
    key: "rakuten",
    app: "Rakuten",
    match: /rakuten/i,
    envUrl: process.env.NEXT_PUBLIC_REF_RAKUTEN,
    fallbackUrl: "https://www.rakuten.com/",
  },
  {
    key: "swagbucks",
    app: "Swagbucks",
    match: /swagbucks/i,
    envUrl: process.env.NEXT_PUBLIC_REF_SWAGBUCKS,
    fallbackUrl: "https://www.swagbucks.com/",
  },
];

/** Returns the primary rebate/referral link for a deal if it uses a supported rebate app. */
export function getRebateLink(rewardsType: string, steps: string[] = []): RebateLink | null {
  const hay = `${rewardsType} ${steps.join(" ")}`;
  const hit = REBATE_CONFIG.find((c) => c.match.test(hay));
  if (!hit) return null;
  const custom = hit.envUrl?.trim();
  const safeCustom = custom && /^https?:\/\//i.test(custom) ? custom : "";
  return {
    app: hit.app,
    url: safeCustom || hit.fallbackUrl,
    hasBonus: !!safeCustom,
  };
}
