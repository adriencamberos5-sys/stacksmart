"use client";
import { Check, Clock, Plus, Smartphone, Trash2, TriangleAlert } from "lucide-react";
import { STORE_NAMES, isExpired, isExpiringSoon, isFreebie, money, pctSaved, type Deal, type Lang } from "@/lib/deals";
import type { Dict } from "@/lib/i18n";

export function Badges({ deal, t }: { deal: Deal; t: Dict }) {
  const base = "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-bold";
  return (
    <div className="flex flex-wrap gap-1.5">
      {isFreebie(deal) && <span className={`${base} bg-emerald-500 text-white`}>{deal.net_cost < 0 ? t.moneymaker : t.free}</span>}
      {deal.is_digital_only && (
        <span className={`${base} bg-digital text-white`}>
          <Smartphone size={12} aria-hidden /> {t.digitalBadge}
        </span>
      )}
      {isExpiringSoon(deal) && (
        <span className={`${base} bg-amber-400 text-amber-950`}>
          <Clock size={12} aria-hidden /> {t.expiringBadge}
        </span>
      )}
      {isExpired(deal) && <span className={`${base} bg-neutral-300 text-neutral-700`}>{t.expired}</span>}
      {deal.needs_review && (
        <span className={`${base} bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300`}>
          <TriangleAlert size={12} aria-hidden /> {t.needsReview}
        </span>
      )}
      {deal.custom && (
        <span className={`${base} bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-200`}>{t.customBadge}</span>
      )}
    </div>
  );
}

export function NetPrice({ deal, t, big }: { deal: Deal; t: Dict; big?: boolean }) {
  const size = big ? "text-3xl" : "text-xl";
  const label = deal.net_cost < 0 ? "+" + money(-deal.net_cost) : deal.net_cost === 0 ? t.free : money(deal.net_cost);
  return <span className={`${size} font-black ${isFreebie(deal) ? "text-price dark:text-emerald-400" : ""}`}>{label}</span>;
}

/** Net price on a yellow shelf tag: the thing shoppers already scan the aisle for. */
function ShelfTag({ deal, t }: { deal: Deal; t: Dict }) {
  const label = deal.net_cost < 0 ? "+" + money(-deal.net_cost) : deal.net_cost === 0 ? t.free : money(deal.net_cost);
  return (
    <div className="flex w-24 shrink-0 flex-col items-center justify-center rounded-lg bg-tag px-2 py-2 text-ink shadow-[inset_0_-3px_0_rgb(0_0_0/0.12)]">
      <span className="text-[1.6rem] leading-none font-black tracking-tight">{label}</span>
      <span className="mt-1 text-xs font-semibold">
        <s>{money(deal.retail_price)}</s>
      </span>
      <span className="text-xs font-bold">
        {pctSaved(deal.retail_price, deal.net_cost)}% {t.saved}
      </span>
    </div>
  );
}

export default function DealCard({
  deal,
  lang,
  t,
  inTrip,
  onToggle,
  onDelete,
}: {
  deal: Deal;
  lang: Lang;
  t: Dict;
  inTrip: boolean;
  onToggle: () => void;
  onDelete?: () => void;
}) {
  return (
    <article className={`rounded-2xl bg-white p-3.5 ring-1 ring-ink/10 dark:bg-neutral-900 dark:ring-neutral-800 ${isExpired(deal) ? "opacity-50" : ""}`}>
      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink/60 dark:text-neutral-400">
            {STORE_NAMES[deal.store]}, {t.expires.toLowerCase()} {deal.expires_at.slice(5).replace("-", "/")}
          </p>
          <h2 className="mt-0.5 text-[1.05rem] leading-snug font-bold">{deal.title[lang]}</h2>
          {deal.size[lang] && <p className="mt-0.5 text-sm text-ink/70 dark:text-neutral-400">{deal.size[lang]}</p>}
          <div className="mt-2">
            <Badges deal={deal} t={t} />
          </div>
        </div>
        <ShelfTag deal={deal} t={t} />
      </div>

      <p className="mt-2.5 text-sm text-ink/80 dark:text-neutral-300">
        {money(deal.retail_price)}
        {deal.coupons_total > 0 && <> − {money(deal.coupons_total)} {t.coupons.toLowerCase()}</>}
        {deal.rewards_back > 0 && (
          <>
            {" "}
            − {money(deal.rewards_back)} {deal.rewards_type || t.rewards.toLowerCase()}
          </>
        )}
      </p>

      <div className="mt-2 flex items-center gap-2">
        {deal.steps[lang].length > 0 ? (
          <details className="group min-w-0 flex-1">
            <summary className="flex min-h-11 cursor-pointer list-none items-center text-sm font-bold text-digital select-none dark:text-blue-400 [&::-webkit-details-marker]:hidden">
              <span className="mr-1 inline-block transition-transform group-open:rotate-90">›</span>
              {t.steps}
            </summary>
            <ol className="mt-1 mb-2 list-decimal space-y-1 pl-5 text-sm">
              {deal.steps[lang].map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            {deal.source_url && (
              <a href={deal.source_url} target="_blank" rel="noopener noreferrer" className="text-sm text-digital underline dark:text-blue-400">
                {t.source}
              </a>
            )}
          </details>
        ) : deal.source_url ? (
          <a href={deal.source_url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 flex-1 items-center text-sm font-bold text-digital underline dark:text-blue-400">
            {t.source}
          </a>
        ) : (
          <span className="flex-1" />
        )}
        {deal.custom && onDelete && (
          <button
            onClick={onDelete}
            aria-label={t.deleteDeal}
            className="flex size-11 shrink-0 items-center justify-center rounded-xl text-ink/45 ring-1 ring-ink/10 hover:text-red-600 dark:text-neutral-400 dark:ring-neutral-700"
          >
            <Trash2 size={17} aria-hidden />
          </button>
        )}
        <button
          onClick={onToggle}
          aria-pressed={inTrip}
          className={`flex min-h-11 shrink-0 items-center gap-1.5 self-start rounded-xl px-4 text-sm font-bold active:scale-[0.97] ${
            inTrip ? "bg-price/10 text-price ring-1 ring-price/30 dark:text-emerald-400" : "bg-ink text-white dark:bg-tag dark:text-ink"
          }`}
        >
          {inTrip ? <Check size={18} aria-hidden /> : <Plus size={18} aria-hidden />}
          {inTrip ? t.inTrip : t.addToTrip}
        </button>
      </div>
    </article>
  );
}
