"use client";
import { useState } from "react";
import { Check, ChevronRight, Clock, ExternalLink, Plus, Share2, Smartphone, Trash2, TriangleAlert } from "lucide-react";
import { STORE_NAMES, isExpired, isExpiringSoon, isFreebie, money, pctSaved, safeUrl, type Deal, type Lang } from "@/lib/deals";
import type { Dict } from "@/lib/i18n";
import { getRebateLink } from "@/lib/referrals";
import { StoreMark } from "./BrandLogo";

export function Badges({ deal, t }: { deal: Deal; t: Dict }) {
  const base = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold tracking-tight";
  return (
    <div className="flex flex-wrap gap-1.5">
      {isFreebie(deal) && (
        <span className={`${base} bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300`}>
          {deal.net_cost < 0 ? t.moneymaker : t.free}
        </span>
      )}
      {deal.is_digital_only && (
        <span className={`${base} bg-blue-500/10 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300`}>
          <Smartphone size={11} aria-hidden /> {t.digitalBadge}
        </span>
      )}
      {isExpiringSoon(deal) && (
        <span className={`${base} bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-300`}>
          <Clock size={11} aria-hidden /> {t.expiringBadge}
        </span>
      )}
      {isExpired(deal) && <span className={`${base} bg-neutral-200/80 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400`}>{t.expired}</span>}
      {deal.needs_review && (
        <span className={`${base} bg-ink/[0.06] text-ink/65 dark:bg-white/[0.08] dark:text-neutral-300`}>
          <TriangleAlert size={11} aria-hidden /> {t.needsReview}
        </span>
      )}
      {deal.custom && <span className={`${base} bg-purple-500/12 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300`}>{t.customBadge}</span>}
    </div>
  );
}

export function NetPrice({ deal, t, big }: { deal: Deal; t: Dict; big?: boolean }) {
  const size = big ? "text-3xl" : "text-lg";
  const label = deal.net_cost < 0 ? "+" + money(-deal.net_cost) : deal.net_cost === 0 ? t.free : money(deal.net_cost);
  return <span className={`${size} font-black tracking-tight ${isFreebie(deal) ? "text-price dark:text-emerald-400" : ""}`}>{label}</span>;
}

/** Minimal price tag: high-contrast gold badge that stays scannable without heavy chrome. */
function ShelfTag({ deal, t }: { deal: Deal; t: Dict }) {
  const label = deal.net_cost < 0 ? "+" + money(-deal.net_cost) : deal.net_cost === 0 ? t.free : money(deal.net_cost);
  return (
    <div className="flex w-[5.5rem] shrink-0 flex-col items-center justify-center rounded-xl bg-tag px-2 py-2.5 text-ink transition-transform duration-200 group-hover:scale-[1.03]">
      <span className="text-[1.45rem] leading-none font-black tracking-tight">{label}</span>
      <span className="mt-1 text-[11px] font-semibold text-ink/65">
        <s>{money(deal.retail_price)}</s>
      </span>
      <span className="text-[11px] font-extrabold text-ink/85">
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
  index = 0,
}: {
  deal: Deal;
  lang: Lang;
  t: Dict;
  inTrip: boolean;
  onToggle: () => void;
  onDelete?: () => void;
  index?: number;
}) {
  const [stepsOpen, setStepsOpen] = useState(false);
  const [shared, setShared] = useState(false);
  const hasSteps = deal.steps[lang].length > 0;
  const rebate = getRebateLink(deal.rewards_type, deal.steps.en);
  const sourceUrl = safeUrl(deal.source_url);

  async function shareDeal() {
    const netLabel = deal.net_cost < 0 ? "+" + money(-deal.net_cost) : deal.net_cost === 0 ? t.free : money(deal.net_cost);
    const lines = [
      `${STORE_NAMES[deal.store]}: ${deal.title[lang]} — ${netLabel} (${pctSaved(deal.retail_price, deal.net_cost)}% ${t.saved})`,
      deal.size[lang] ? deal.size[lang] : "",
      ...deal.steps[lang].map((s) => `• ${s}`),
      typeof window !== "undefined" ? window.location.origin : "",
    ].filter(Boolean);
    const text = lines.join("\n");
    if (navigator.share) {
      await navigator.share({ title: deal.title[lang], text }).catch(() => {});
    } else {
      try {
        await navigator.clipboard.writeText(text);
        setShared(true);
        setTimeout(() => setShared(false), 1800);
      } catch {}
    }
  }

  return (
    <article
      style={{ animationDelay: `${Math.min(index, 6) * 35}ms` }}
      className={`group animate-card-in rounded-2xl border border-ink/[0.07] bg-white p-4 shadow-[0_1px_2px_rgb(0_0_0/0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgb(0_0_0/0.06)] dark:border-white/[0.08] dark:bg-[#141a17] dark:hover:border-white/[0.14] ${
        isExpired(deal) ? "opacity-50" : ""
      }`}
    >
      <div className="flex items-start gap-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink/55 dark:text-neutral-400">
            <StoreMark store={deal.store} size={15} />
            <span>{STORE_NAMES[deal.store]}</span>
            <span aria-hidden className="opacity-40">
              ·
            </span>
            <span>
              {t.expires} {deal.expires_at.slice(5).replace("-", "/")}
            </span>
          </div>
          <h2 className="mt-1 text-[1.02rem] leading-snug font-bold tracking-tight">{deal.title[lang]}</h2>
          {deal.size[lang] && <p className="mt-0.5 text-xs text-ink/60 dark:text-neutral-400">{deal.size[lang]}</p>}
          <div className="mt-2.5">
            <Badges deal={deal} t={t} />
          </div>
        </div>
        <ShelfTag deal={deal} t={t} />
      </div>

      <p className="mt-3 text-xs font-medium text-ink/65 dark:text-neutral-400">
        {money(deal.retail_price)}
        {deal.coupons_total > 0 && <> − {money(deal.coupons_total)} {t.coupons.toLowerCase()}</>}
        {deal.rewards_back > 0 && (
          <>
            {" "}
            − {money(deal.rewards_back)} {deal.rewards_type || t.rewards.toLowerCase()}
          </>
        )}
      </p>

      <div className="mt-3 flex items-center gap-2 border-t border-ink/[0.05] pt-2.5 dark:border-white/[0.06]">
        {hasSteps ? (
          <button
            type="button"
            onClick={() => setStepsOpen((o) => !o)}
            aria-expanded={stepsOpen}
            className="flex min-h-10 flex-1 items-center gap-1 text-left text-xs font-bold text-ink/70 transition-colors hover:text-ink dark:text-neutral-300 dark:hover:text-white"
          >
            <ChevronRight size={15} className={`transition-transform duration-200 ${stepsOpen ? "rotate-90" : ""}`} aria-hidden />
            {t.steps}
          </button>
        ) : sourceUrl ? (
          <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-10 flex-1 items-center text-xs font-bold text-digital hover:underline dark:text-blue-400">
            {t.source}
          </a>
        ) : (
          <span className="flex-1" />
        )}

        {deal.custom && onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label={t.deleteDeal}
            className="flex size-10 shrink-0 items-center justify-center rounded-xl text-ink/40 transition-colors hover:bg-red-500/10 hover:text-red-600 active:scale-95 dark:text-neutral-400"
          >
            <Trash2 size={16} aria-hidden />
          </button>
        )}

        <button
          type="button"
          onClick={shareDeal}
          aria-label={shared ? t.dealCopied : t.shareDeal}
          title={shared ? t.dealCopied : t.shareDeal}
          className={`flex size-10 shrink-0 items-center justify-center rounded-xl transition-all duration-150 active:scale-95 ${
            shared
              ? "bg-price/12 text-price dark:text-emerald-400"
              : "text-ink/45 hover:bg-ink/[0.05] hover:text-ink dark:text-neutral-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
          }`}
        >
          {shared ? <Check size={16} strokeWidth={2.5} aria-hidden /> : <Share2 size={15} aria-hidden />}
        </button>

        <button
          type="button"
          onClick={onToggle}
          aria-pressed={inTrip}
          className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-all duration-150 active:scale-95 ${
            inTrip
              ? "animate-pop bg-price/12 text-price ring-1 ring-price/25 dark:bg-emerald-500/15 dark:text-emerald-400"
              : "bg-ink text-white hover:bg-ink/90 dark:bg-tag dark:text-ink dark:hover:bg-tag/90"
          }`}
        >
          {inTrip ? <Check size={15} strokeWidth={2.75} aria-hidden /> : <Plus size={15} strokeWidth={2.5} aria-hidden />}
          {inTrip ? t.inTrip : t.addToTrip}
        </button>
      </div>

      {hasSteps && (
        <div className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${stepsOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
          <div className="overflow-hidden">
            <ol className="mt-2 list-decimal space-y-1.5 rounded-xl bg-shelf/80 py-2.5 pr-3 pl-7 text-xs leading-relaxed text-ink/80 dark:bg-white/[0.04] dark:text-neutral-300">
              {deal.steps[lang].map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
            {(sourceUrl || rebate) && (
              <div className="mt-2.5 flex flex-wrap items-center gap-3">
                {rebate && (
                  <a
                    href={rebate.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-price/10 px-2.5 py-1 text-xs font-bold text-price transition-colors hover:bg-price/15 dark:bg-emerald-500/15 dark:text-emerald-300"
                  >
                    {rebate.hasBonus ? t.getRebateBonus(rebate.app) : t.openRebateApp(rebate.app)}
                    <ExternalLink size={11} aria-hidden />
                  </a>
                )}
                {sourceUrl && (
                  <a
                    href={sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-digital hover:underline dark:text-blue-400"
                  >
                    {t.source} ↗
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
