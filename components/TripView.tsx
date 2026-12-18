"use client";
import { useEffect, useState } from "react";
import { Check, CheckCircle2, Eye, Minus, Plus, Share2, Trash2, X } from "lucide-react";
import {
  STORE_NAMES,
  earnedRewards,
  fillGap,
  localDate,
  money,
  round2,
  savingsSummary,
  tripDeals,
  tripSaved,
  tripTotals,
  type Deal,
  type Lang,
  type Store,
  type TripItem,
  type TripRecord,
  type WalletCoupon,
} from "@/lib/deals";
import type { Dict } from "@/lib/i18n";
import { Badges, NetPrice } from "./DealCard";
import { StoreMark } from "./BrandLogo";
import { CouponCard, couponTitle } from "./WalletView";
import FinishTrip, { type RewardRow } from "./FinishTrip";

type Props = {
  trip: Record<string, TripItem>;
  setTrip: (f: (t: Record<string, TripItem>) => Record<string, TripItem>) => void;
  coupons: WalletCoupon[];
  setCoupons: (f: (c: WalletCoupon[]) => WalletCoupon[]) => void;
  allDeals: Deal[];
  history: TripRecord[];
  setHistory: (f: (h: TripRecord[]) => TripRecord[]) => void;
  onAddCoupon: () => void;
  lang: Lang;
  t: Dict;
};

/** Keeps the screen on while Aisle Mode is open; browsers drop the lock when the tab hides, so re-take it. */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    const take = () => navigator.wakeLock.request("screen").then((l) => (lock = l)).catch(() => {});
    const onVisible = () => document.visibilityState === "visible" && take();
    take();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release();
    };
  }, [on]);
}

function Progress({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-ink/10 dark:bg-neutral-700" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <div className="h-full rounded-full bg-price transition-[width] duration-300" style={{ width: `${pct}%` }} />
    </div>
  );
}

const chip = "inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-all duration-150 active:scale-95";
const quiet = "border border-ink/[0.08] bg-white hover:border-ink/20 dark:border-white/[0.08] dark:bg-[#141a17] dark:hover:border-white/20";

export default function TripView({ trip, setTrip, coupons, setCoupons, allDeals, history, setHistory, onAddCoupon, lang, t }: Props) {
  const items = Object.values(trip);
  const stores = [...new Set(items.map((i) => i.deal.store))];
  const [picked, setPicked] = useState<Store | null>(null);
  const store = picked && stores.includes(picked) ? picked : stores[0];
  const [aisle, setAisle] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [toast, setToast] = useState("");
  useWakeLock(aisle);
  const toastEl = toast && (
    <div role="status" className="fixed inset-x-0 top-20 z-40 mx-auto w-fit max-w-[90vw] rounded-full bg-ink px-4 py-2 text-center text-sm font-semibold text-white">
      {toast}
    </div>
  );

  const summary = savingsSummary(history);

  if (!store) {
    return (
      <div className="space-y-4 px-4 py-10">
        {toastEl}
        {summary.trips > 0 && (
          <div className="rounded-2xl bg-white p-4 ring-1 ring-ink/10 dark:bg-neutral-900 dark:ring-neutral-800">
            <dl className="grid grid-cols-2 gap-3 text-center">
              <div>
                <dt className="text-xs font-semibold text-ink/60 dark:text-neutral-400">{t.savedMonth}</dt>
                <dd className="text-2xl font-black text-price dark:text-emerald-400">{money(summary.month)}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-ink/60 dark:text-neutral-400">{t.savedYear}</dt>
                <dd className="text-2xl font-black">{money(summary.year)}</dd>
              </div>
            </dl>
            <p className="mt-2 text-center text-xs font-semibold text-ink/60 dark:text-neutral-400">{t.tripsCount(summary.trips)}</p>
          </div>
        )}
        <p className="px-2 py-8 text-center text-ink/70 dark:text-neutral-400">{t.emptyTrip}</p>
      </div>
    );
  }

  const list = items.filter((i) => i.deal.store === store);
  const storeCoupons = coupons.filter((c) => c.store === store);
  const activeDeals = tripDeals(list);
  const totals = tripTotals(activeDeals, storeCoupons);
  const expectedStoreRewards = earnedRewards(store, activeDeals, storeCoupons, totals.status);
  const appliedCoupons = storeCoupons.filter((c) => totals.status[c.id]?.applied);
  const locked = storeCoupons.find((c) => c.min > 0 && totals.status[c.id] && !totals.status[c.id].unlocked);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2600);
  };

  const toggle = (id: string) => setTrip((tr) => ({ ...tr, [id]: { ...tr[id], checked: !tr[id].checked } }));
  const toggleOos = (id: string) => setTrip((tr) => ({ ...tr, [id]: { ...tr[id], oos: !tr[id].oos } }));
  const changeQty = (id: string, delta: number) =>
    setTrip((tr) => ({ ...tr, [id]: { ...tr[id], qty: Math.max(1, (tr[id].qty ?? 1) + delta) } }));
  const addDeal = (d: Deal) => setTrip((tr) => ({ ...tr, [d.id]: tr[d.id] ? { ...tr[d.id], qty: (tr[d.id].qty ?? 1) + 1 } : { deal: d, checked: false } }));
  const remove = (id: string) =>
    setTrip((tr) => {
      const { [id]: _, ...rest } = tr;
      return rest;
    });
  const clearChecked = () => setTrip((tr) => Object.fromEntries(Object.entries(tr).filter(([, i]) => !(i.checked && i.deal.store === store))));
  const editCoupon = (id: string, f: (c: WalletCoupon) => WalletCoupon) => setCoupons((cs) => cs.map((c) => (c.id === id ? f(c) : c)));

  function handleFinishSave(paid: number, rows: RewardRow[]) {
    const rewardsTotal = round2(rows.reduce((s, r) => s + r.amount, 0));
    const rec: TripRecord = {
      id: "t-" + Date.now().toString(36),
      date: localDate(),
      store,
      retail: totals.retail,
      paid,
      rewards: rewardsTotal,
      items: activeDeals.length,
    };
    setHistory((h) => [rec, ...h]);

    // Save printed store rewards into the Coupons wallet if checked
    const newCoupons: WalletCoupon[] = rows
      .filter((r) => r.save && r.amount > 0)
      .map((r, idx) => ({
        id: "w-" + Date.now().toString(36) + "-" + idx,
        store,
        kind: "off",
        amount: r.amount,
        min: 0,
        label: r.label || "Store reward",
        expires_at: r.expires_at,
        active: true,
        items: [],
      }));
    if (newCoupons.length) setCoupons((cs) => [...newCoupons, ...cs]);

    // Clear completed store items from active trip
    setTrip((tr) => Object.fromEntries(Object.entries(tr).filter(([, i]) => i.deal.store !== store)));
    setFinishing(false);
    showToast(t.tripSaved(money(tripSaved(rec))));
  }

  async function share() {
    const lines = list.map(({ deal, checked, qty, oos }) => {
      const q = (qty ?? 1) > 1 ? ` ×${qty}` : "";
      const head = `${checked ? "☑" : "☐"} ${deal.title[lang]}${q}${deal.size[lang] ? ` (${deal.size[lang]})` : ""}${oos ? ` [${t.outOfStock}]` : ""}`;
      return [head, ...deal.steps[lang].map((s) => `   • ${s}`)].join("\n");
    });
    for (const c of storeCoupons) if (totals.status[c.id]?.applied) lines.push(`🎟️ ${c.label ? c.label + ": " : ""}${couponTitle(c, t)}`);
    const text = [t.shareTitle(STORE_NAMES[store]), "", ...lines, "", t.totalLine(money(totals.retail), money(totals.oop), money(totals.rewards), money(totals.net))].join("\n");
    if (navigator.share) {
      await navigator.share({ text }).catch(() => {}); // user closed the sheet
    } else {
      try {
        await navigator.clipboard.writeText(text);
        showToast(t.copied);
      } catch {
        showToast(t.copyFailed);
      }
    }
  }

  const storePool = allDeals.filter((d) => d.store === store && !trip[d.id]);

  return (
    <div className="pb-64">
      <div className="flex gap-1.5 overflow-x-auto px-4 py-3 [scrollbar-width:none]">
        {stores.map((s) => (
          <button
            key={s}
            onClick={() => setPicked(s)}
            className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-all duration-150 active:scale-95 ${
              s === store ? "bg-ink text-white shadow-sm dark:bg-tag dark:text-ink" : quiet
            }`}
          >
            <StoreMark store={s} size={14} />
            {STORE_NAMES[s]} <span className="opacity-55">{items.filter((i) => i.deal.store === s).length}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 px-4">
        <button onClick={() => setAisle((a) => !a)} aria-pressed={aisle} className={`${chip} ${aisle ? "bg-price text-white" : quiet}`}>
          <Eye size={18} aria-hidden /> {t.aisleMode}
        </button>
        <button onClick={share} className={`${chip} ${quiet}`}>
          <Share2 size={18} aria-hidden /> {t.share}
        </button>
        {list.some((i) => i.checked) && (
          <button onClick={clearChecked} className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-ink/70 dark:text-neutral-400">
            <Trash2 size={16} aria-hidden /> {t.clearChecked}
          </button>
        )}
      </div>

      <ul className="mt-3 space-y-2.5 px-4">
        {list.map(({ deal, checked, qty = 1, oos }) => (
          <li
            key={deal.id}
            className={`animate-card-in rounded-2xl border border-ink/[0.07] bg-white p-3.5 shadow-[0_1px_2px_rgb(0_0_0/0.03)] transition-all duration-200 dark:border-white/[0.08] dark:bg-[#141a17] ${
              checked || oos ? "opacity-55" : ""
            }`}
          >
            <div className="flex items-start gap-3">
              <button
                onClick={() => toggle(deal.id)}
                role="checkbox"
                aria-checked={checked}
                aria-label={deal.title[lang]}
                className={`flex shrink-0 items-center justify-center rounded-xl border-2 transition-all duration-150 active:scale-90 ${aisle ? "size-14" : "size-10"} ${
                  checked ? "animate-pop border-price bg-price text-white" : "border-ink/25 dark:border-neutral-600"
                }`}
              >
                {checked && <Check size={aisle ? 30 : 20} strokeWidth={3} />}
              </button>
              <div className="min-w-0 flex-1">
                <p className={`leading-snug font-bold ${aisle ? "text-2xl" : "text-base"} ${checked || oos ? "line-through" : ""}`}>{deal.title[lang]}</p>
                {deal.size[lang] && (
                  <p className={aisle ? "mt-1 rounded-lg bg-tag px-2 py-1 text-lg font-bold text-ink" : "text-sm text-ink/70 dark:text-neutral-400"}>{deal.size[lang]}</p>
                )}
                {aisle ? (
                  <>
                    <ol className="mt-2 list-decimal space-y-1 pl-6 text-lg">
                      {deal.steps[lang].map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <NetPrice deal={deal} t={t} big />
                      <button
                        type="button"
                        onClick={() => toggleOos(deal.id)}
                        aria-pressed={!!oos}
                        className={`min-h-12 rounded-xl px-4 font-bold ${oos ? "bg-amber-200 text-amber-950" : "text-ink/60 ring-1 ring-ink/15 dark:text-neutral-400 dark:ring-neutral-700"}`}
                      >
                        {t.outOfStock}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <Badges deal={deal} t={t} />
                  </div>
                )}
              </div>
              {!aisle && (
                <div className="flex flex-col items-end">
                  <NetPrice deal={deal} t={t} />
                  <button onClick={() => remove(deal.id)} aria-label={t.remove} className="flex size-11 items-center justify-center rounded-lg text-ink/40 dark:text-neutral-500">
                    <X size={18} />
                  </button>
                </div>
              )}
            </div>
            {!aisle && (
              <div className="mt-2 flex items-center gap-2 pl-14">
                      <div className="inline-flex items-center rounded-lg bg-shelf/80 ring-1 ring-ink/10 dark:bg-neutral-800 dark:ring-neutral-700">
                        <button type="button" onClick={() => changeQty(deal.id, -1)} aria-label={t.qtyLess} className="flex size-11 items-center justify-center">
                          <Minus size={14} />
                        </button>
                        <span className="min-w-6 text-center text-sm font-bold">{qty}</span>
                        <button type="button" onClick={() => changeQty(deal.id, 1)} aria-label={t.qtyMore} className="flex size-11 items-center justify-center">
                          <Plus size={14} />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleOos(deal.id)}
                        aria-pressed={!!oos}
                        className={`min-h-11 rounded-lg px-3 text-sm font-semibold ${oos ? "bg-amber-200 text-amber-950" : "text-ink/55 ring-1 ring-ink/10 dark:text-neutral-400 dark:ring-neutral-700"}`}
                      >
                        {t.outOfStock}
                      </button>
              </div>
            )}
          </li>
        ))}
      </ul>

      <section className="mt-6 space-y-3 px-4">
        <h2 className="text-lg font-extrabold">{t.storeCoupons}</h2>
        {storeCoupons.length === 0 && (
          <p className="text-ink/70 dark:text-neutral-400">
            {t.noCouponsFor(STORE_NAMES[store])}{" "}
            <button onClick={onAddCoupon} className="min-h-11 font-bold text-digital underline dark:text-blue-400">
              {t.addOne}
            </button>
          </p>
        )}
        {storeCoupons.map((c) => {
          const st = totals.status[c.id];
          const fillers = st && !st.unlocked && c.kind === "off" && st.toUnlock > 0 ? fillGap(st.toUnlock, storePool, 3) : [];
          return (
            <CouponCard key={c.id} c={c} t={t}>
              <label className="mt-3 flex min-h-11 items-center gap-3 font-semibold">
                <input type="checkbox" checked={c.active} onChange={() => editCoupon(c.id, (x) => ({ ...x, active: !x.active }))} className="size-6 accent-[#0a7d4f]" />
                {t.useOnTrip}
              </label>
              {st && c.kind === "spend" && (
                <div className="mt-1">
                  <p className="text-sm font-semibold">{t.whichItems}</p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {list.map(({ deal }) => {
                      const on = c.items.includes(deal.id);
                      return (
                        <button
                          key={deal.id}
                          aria-pressed={on}
                          onClick={() => editCoupon(c.id, (x) => ({ ...x, items: on ? x.items.filter((i) => i !== deal.id) : [...x.items, deal.id] }))}
                          className={`min-h-10 rounded-full px-3 text-left text-sm font-semibold ${on ? "bg-price text-white" : "bg-shelf ring-1 ring-ink/15 dark:bg-neutral-800"}`}
                        >
                          {on && <Check size={14} className="mr-1 inline" aria-hidden />}
                          {deal.title[lang]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {st && c.min > 0 && (
                <>
                  <Progress value={st.progress} max={c.min} />
                  <p className="mt-1.5 text-sm font-bold">
                    {t.spentOf(money(st.progress), money(c.min))}:{" "}
                    {c.kind === "off"
                      ? st.unlocked
                        ? t.unlocked(money(st.applied))
                        : t.addMore(money(st.toUnlock))
                      : st.unlocked
                        ? t.earned(money(c.amount))
                        : t.addMoreSpend(money(st.toUnlock))}
                  </p>
                  {fillers.length > 0 && (
                    <div className="mt-2">
                      <p className="text-xs font-semibold text-ink/60 dark:text-neutral-400">{t.reachWith}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {fillers.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => addDeal(d)}
                            className="inline-flex min-h-9 items-center gap-1 rounded-full bg-shelf px-3 text-xs font-bold ring-1 ring-ink/10 dark:bg-neutral-800 dark:ring-neutral-700"
                          >
                            <Plus size={12} aria-hidden /> {d.title[lang]} ({money(d.retail_price)})
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
              {st && c.min === 0 && st.applied > 0 && <p className="mt-1 text-sm font-bold">{t.unlocked(money(st.applied))}</p>}
            </CouponCard>
          );
        })}
      </section>

      <div className="mt-6 px-4">
        <button onClick={() => setFinishing(true)} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-ink text-lg font-bold text-white dark:bg-tag dark:text-ink">
          <CheckCircle2 size={22} aria-hidden /> {t.doneShopping}
        </button>
      </div>

      <section
        aria-label={t.oop}
        className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-xl border-t border-dashed border-ink/15 bg-white/90 px-4 pt-2.5 pb-3 backdrop-blur-xl dark:border-white/15 dark:bg-[#101613]/90"
      >
        <dl className="grid grid-cols-4 gap-1 text-center">
          <div>
            <dt className="text-xs text-ink/60 dark:text-neutral-400">{t.retail}</dt>
            <dd className="font-bold">{money(totals.retail)}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink/60 dark:text-neutral-400">{t.oop}</dt>
            <dd className="font-bold">{money(totals.oop)}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink/60 dark:text-neutral-400">{t.rewards}</dt>
            <dd className="font-bold text-price dark:text-emerald-400">{money(totals.rewards)}</dd>
          </div>
          <div className="rounded-lg bg-tag text-ink">
            <dt className="text-xs font-semibold">{t.net}</dt>
            <dd className="text-lg leading-tight font-black">{money(totals.net)}</dd>
          </div>
        </dl>
        {locked && (
          <p className="mt-2 rounded-lg bg-tag/40 px-2 py-1 text-center text-sm font-bold">
            {locked.label || couponTitle(locked, t)}:{" "}
            {locked.kind === "off" ? t.addMore(money(totals.status[locked.id].toUnlock)) : t.addMoreSpend(money(totals.status[locked.id].toUnlock))}
          </p>
        )}
        <p className="mt-1.5 text-center text-xs text-ink/60 dark:text-neutral-400">
          <b className="text-price dark:text-emerald-400">
            {totals.pct}% {t.saved}
          </b>
          {totals.rewards > 0 && <>. {t.rewardsNote}</>}
        </p>
      </section>

      <FinishTrip
        open={finishing}
        onClose={() => setFinishing(false)}
        onSave={handleFinishSave}
        store={store}
        items={list}
        appliedCoupons={appliedCoupons}
        expectedOop={totals.oop}
        expectedRewards={expectedStoreRewards}
        lang={lang}
        t={t}
      />

      {toastEl}
    </div>
  );
}
