"use client";
import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Moon, Plus, RefreshCw, Search, ShoppingCart, Sun, Tag, Ticket, WifiOff, X } from "lucide-react";
import {
  CATEGORIES,
  STORES,
  STORE_COUPON_URLS,
  STORE_NAMES,
  isExpired,
  isExpiringSoon,
  isFreebie,
  pctSaved,
  type Category,
  type Deal,
  type Store,
  type TripItem,
  type TripRecord,
  type WalletCoupon,
} from "@/lib/deals";
import { DICT } from "@/lib/i18n";
import { useLocal } from "@/lib/useLocal";
import { BrandLogo, StoreMark } from "./BrandLogo";
import DealCard from "./DealCard";
import TripView from "./TripView";
import AddDealModal from "./AddDealModal";
import InstallTip from "./InstallTip";
import WalletView from "./WalletView";

const QUICK = ["freebies", "under1", "digital", "expiring"] as const;
type Quick = (typeof QUICK)[number];
const QUICK_TEST: Record<Quick, (d: Deal) => boolean> = {
  freebies: isFreebie,
  under1: (d) => d.net_cost < 1,
  digital: (d) => d.is_digital_only,
  expiring: (d) => isExpiringSoon(d),
};
const SORTS = {
  sortNet: (a: Deal, b: Deal) => a.net_cost - b.net_cost,
  sortPct: (a: Deal, b: Deal) => pctSaved(b.retail_price, b.net_cost) - pctSaved(a.retail_price, a.net_cost),
  sortNew: (a: Deal, b: Deal) => b.added_at.localeCompare(a.added_at),
  sortExp: (a: Deal, b: Deal) => a.expires_at.localeCompare(b.expires_at),
};
type Sort = keyof typeof SORTS;

const pill = (on: boolean) =>
  `inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold whitespace-nowrap transition-all duration-150 active:scale-95 ${
    on
      ? "bg-ink text-white shadow-sm dark:bg-tag dark:text-ink"
      : "border border-ink/[0.08] bg-white text-ink/80 hover:border-ink/20 dark:border-white/[0.08] dark:bg-[#141a17] dark:text-neutral-300 dark:hover:border-white/20"
  }`;

const VIEWS = [
  { id: "deals", icon: Tag },
  { id: "wallet", icon: Ticket },
  { id: "trip", icon: ShoppingCart },
] as const;

function matchesQuery(d: Deal, q: string) {
  if (!q) return true;
  const hay = [
    d.title.en,
    d.title.es,
    d.size.en,
    d.size.es,
    STORE_NAMES[d.store],
    d.rewards_type,
    ...d.steps.en,
    ...d.steps.es,
  ]
    .join(" ")
    .toLowerCase();
  return q.split(/\s+/).every((word) => hay.includes(word));
}

export default function App() {
  const [lang, setLang] = useLocal<"en" | "es">("ss-lang", "en");
  const [dark, setDark] = useLocal("ss-dark", false);
  const [trip, setTrip] = useLocal<Record<string, TripItem>>("ss-trip", {});
  const [custom, setCustom] = useLocal<Deal[]>("ss-custom", []);
  const [coupons, setCoupons] = useLocal<WalletCoupon[]>("ss-wallet", []);
  const [history, setHistory] = useLocal<TripRecord[]>("ss-history", []);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loadingDeals, setLoadingDeals] = useState(true);
  const [findingLive, setFindingLive] = useState(false);
  const [liveStatus, setLiveStatus] = useState("");
  const [offline, setOffline] = useState(false);
  const [view, setView] = useState<(typeof VIEWS)[number]["id"]>("deals");
  const [store, setStore] = useState<Store | "all">("all");
  const [quick, setQuick] = useState<Quick[]>([]);
  const [category, setCategory] = useState<Category | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("sortNet");
  const [adding, setAdding] = useState(false);
  const t = DICT[lang];

  useEffect(() => {
    fetch("/deals.json")
      .then((r) => r.json())
      .then(setDeals)
      .catch(() => setOffline(true))
      .finally(() => setLoadingDeals(false));
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js");
    const update = () => setOffline(!navigator.onLine);
    update();
    addEventListener("online", update);
    addEventListener("offline", update);
    return () => {
      removeEventListener("online", update);
      removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.lang = lang;
  }, [dark, lang]);

  useEffect(() => {
    if (!liveStatus) return;
    const id = setTimeout(() => setLiveStatus(""), 3500);
    return () => clearTimeout(id);
  }, [liveStatus]);

  async function findLiveDeals() {
    if (findingLive) return;
    setFindingLive(true);
    setLiveStatus("");
    try {
      const res = await fetch("/api/live-deals");
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { deals?: Deal[] };
      const incoming = data.deals ?? [];
      let addedCount = 0;
      setDeals((prev) => {
        const existingIds = new Set(prev.map((d) => d.id));
        const existingUrls = new Set(prev.map((d) => d.source_url).filter(Boolean));
        const brandNew = incoming.filter((d) => !existingIds.has(d.id) && (!d.source_url || !existingUrls.has(d.source_url)));
        addedCount = brandNew.length;
        return brandNew.length > 0 ? [...brandNew, ...prev] : prev;
      });
      setLiveStatus(t.liveFound(addedCount));
    } catch {
      setLiveStatus(t.liveError);
    } finally {
      setFindingLive(false);
    }
  }

  const all = useMemo(() => [...custom, ...deals], [custom, deals]);
  const cleanQuery = query.trim().toLowerCase();

  // Everything except the store filter, so the store pills show live counts
  const filtered = useMemo(
    () => all.filter((d) => quick.every((q) => QUICK_TEST[q](d)) && (!category || d.category === category) && matchesQuery(d, cleanQuery)),
    [all, quick, category, cleanQuery],
  );
  const shown = useMemo(
    () =>
      filtered
        .filter((d) => store === "all" || d.store === store)
        .sort((a, b) => Number(isExpired(a)) - Number(isExpired(b)) || SORTS[sort](a, b)),
    [filtered, store, sort],
  );

  const toggleTrip = (d: Deal) =>
    setTrip((tr) => {
      if (!tr[d.id]) return { ...tr, [d.id]: { deal: d, checked: false } };
      const { [d.id]: _, ...rest } = tr;
      return rest;
    });
  const deleteCustom = (id: string) => {
    setCustom((cs) => cs.filter((d) => d.id !== id));
    setTrip((tr) => {
      if (!tr[id]) return tr;
      const { [id]: _, ...rest } = tr;
      return rest;
    });
  };
  const toggleQuick = (q: Quick) => setQuick((qs) => (qs.includes(q) ? qs.filter((x) => x !== q) : [...qs, q]));
  const tripCount = Object.keys(trip).length;

  return (
    <div className="mx-auto min-h-dvh max-w-xl pb-[calc(5.25rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-ink/[0.05] bg-shelf/85 px-4 py-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))] backdrop-blur-xl dark:border-white/[0.06] dark:bg-[#0b0f0d]/85">
        <h1 className="flex flex-1 items-center gap-2.5 text-lg font-black tracking-tight">
          <BrandLogo size={30} />
          <span>StackSmart</span>
        </h1>
        <button
          onClick={() => setLang(lang === "en" ? "es" : "en")}
          className="min-h-9 shrink-0 rounded-full border border-ink/[0.08] bg-white px-2.5 text-xs font-extrabold whitespace-nowrap transition-all duration-150 hover:border-ink/20 active:scale-95 dark:border-white/[0.08] dark:bg-[#141a17]"
          aria-label="Language / Idioma"
        >
          <span className={lang === "en" ? "" : "opacity-35"}>EN</span>
          <span className="mx-0.5 opacity-25">/</span>
          <span className={lang === "es" ? "" : "opacity-35"}>ES</span>
        </button>
        <button
          onClick={() => setDark(!dark)}
          aria-label={t.dark}
          aria-pressed={dark}
          className="flex size-9 items-center justify-center rounded-full border border-ink/[0.08] bg-white transition-all duration-150 hover:border-ink/20 active:scale-95 dark:border-white/[0.08] dark:bg-[#141a17]"
        >
          {dark ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <button
          onClick={() => setAdding(true)}
          aria-label={t.addCustom}
          className="flex size-9 items-center justify-center rounded-full bg-ink text-white shadow-sm transition-all duration-150 hover:bg-ink/90 active:scale-95 dark:bg-tag dark:text-ink"
        >
          <Plus size={18} strokeWidth={2.5} />
        </button>
      </header>

      {offline && (
        <p className="flex items-center justify-center gap-2 bg-neutral-900 py-1.5 text-xs font-semibold text-white">
          <WifiOff size={14} aria-hidden /> {t.offline}
        </p>
      )}

      {view === "deals" ? (
        <main key="deals" className="animate-view-in">
          <InstallTip t={t} />

          {/* Unified minimal search + live refresh */}
          <div className="flex items-center gap-2 px-4 pt-3.5">
            <div className="relative flex flex-1 items-center">
              <Search size={16} className="pointer-events-none absolute left-3.5 text-ink/40 dark:text-neutral-500" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="min-h-10 w-full rounded-xl border border-ink/[0.08] bg-white py-2 pr-9 pl-9 text-sm font-medium transition-all duration-150 placeholder:text-ink/40 focus:border-ink/25 focus:outline-none dark:border-white/[0.08] dark:bg-[#141a17] dark:placeholder:text-neutral-500 dark:focus:border-white/25"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label={t.clearSearch}
                  className="absolute right-1 flex size-8 items-center justify-center rounded-full text-ink/45 transition-colors hover:text-ink dark:text-neutral-400"
                >
                  <X size={15} />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={findLiveDeals}
              disabled={findingLive || offline}
              aria-label={t.findLive}
              title={t.findLive}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-price/20 bg-white px-3 text-xs font-bold text-price transition-all duration-150 hover:bg-price/5 active:scale-95 disabled:opacity-45 dark:border-emerald-500/25 dark:bg-[#141a17] dark:text-emerald-400"
            >
              <RefreshCw size={14} className={findingLive ? "animate-spin" : ""} aria-hidden />
              <span className="hidden sm:inline">{findingLive ? t.findingLive : t.findLive}</span>
            </button>
          </div>

          {/* Store strip with minimal vector marks */}
          <nav aria-label={t.store} className="flex gap-1.5 overflow-x-auto px-4 pt-3 [scrollbar-width:none]">
            <button onClick={() => setStore("all")} className={pill(store === "all")}>
              {t.all} <span className="opacity-55">{filtered.length}</span>
            </button>
            {STORES.map((s) => (
              <button key={s} onClick={() => setStore(s)} className={pill(store === s)}>
                <StoreMark store={s} size={14} />
                <span>{STORE_NAMES[s]}</span>
                <span className="opacity-55">{filtered.filter((d) => d.store === s).length}</span>
              </button>
            ))}
          </nav>

          {/* Compact filter + sort bar */}
          <div className="flex items-center gap-2 px-4 pt-2.5">
            <div className="flex flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none]">
              {QUICK.map((q) => (
                <button key={q} onClick={() => toggleQuick(q)} aria-pressed={quick.includes(q)} className={pill(quick.includes(q))}>
                  {t[q]}
                </button>
              ))}
              {CATEGORIES.map((c) => (
                <button key={c} onClick={() => setCategory(category === c ? null : c)} aria-pressed={category === c} className={pill(category === c)}>
                  {t[c]}
                </button>
              ))}
            </div>
            <select
              aria-label={t.sortBy}
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="min-h-9 shrink-0 rounded-full border border-ink/[0.08] bg-white px-2.5 text-xs font-bold text-ink/75 transition-colors hover:border-ink/20 dark:border-white/[0.08] dark:bg-[#141a17] dark:text-neutral-300"
            >
              {(Object.keys(SORTS) as Sort[]).map((s) => (
                <option key={s} value={s}>
                  {t[s]}
                </option>
              ))}
            </select>
          </div>

          {store !== "all" && (
            <div className="animate-view-in px-4 pt-2.5">
              <a
                href={STORE_COUPON_URLS[store]}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-digital transition-opacity hover:opacity-80 dark:text-blue-400"
              >
                <StoreMark store={store} size={14} />
                {t.clipAtStore(STORE_NAMES[store])}
                <ExternalLink size={12} aria-hidden />
              </a>
            </div>
          )}

          <div className="space-y-3 p-4">
            {loadingDeals && all.length === 0 ? (
              <div className="space-y-3">
                {[0, 1, 2].map((n) => (
                  <div key={n} className="h-36 animate-pulse rounded-2xl bg-white/70 dark:bg-[#141a17]" />
                ))}
              </div>
            ) : (
              <>
                {shown.map((d, i) => (
                  <DealCard
                    key={d.id}
                    deal={d}
                    lang={lang}
                    t={t}
                    inTrip={!!trip[d.id]}
                    onToggle={() => toggleTrip(d)}
                    onDelete={d.custom ? () => deleteCustom(d.id) : undefined}
                    index={i}
                  />
                ))}
                {!loadingDeals && shown.length === 0 && <p className="py-16 text-center text-sm text-ink/55 dark:text-neutral-400">{t.noDeals}</p>}
              </>
            )}
          </div>
          <footer className="px-6 pb-4 pt-2 text-center text-[11px] leading-relaxed text-ink/60 dark:text-neutral-400">{t.disclaimer}</footer>
        </main>
      ) : view === "wallet" ? (
        <main key="wallet" className="animate-view-in">
          <WalletView coupons={coupons} setCoupons={setCoupons} history={history} t={t} />
        </main>
      ) : (
        <main key="trip" className="animate-view-in">
          <TripView
            trip={trip}
            setTrip={setTrip}
            coupons={coupons}
            setCoupons={setCoupons}
            onAddCoupon={() => setView("wallet")}
            allDeals={all}
            history={history}
            setHistory={setHistory}
            lang={lang}
            t={t}
          />
        </main>
      )}

      {liveStatus && (
        <div
          role="status"
          className="animate-toast fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 mx-auto w-fit rounded-full bg-ink px-4 py-2 text-xs font-bold text-white shadow-lg dark:bg-tag dark:text-ink"
        >
          {liveStatus}
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto grid max-w-xl grid-cols-3 border-t border-ink/[0.07] bg-white/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0b0f0d]/85">
        {VIEWS.map(({ id, icon: Icon }) => {
          const active = view === id;
          const count = id === "trip" ? tripCount : id === "wallet" ? coupons.length : 0;
          return (
            <button
              key={id}
              onClick={() => setView(id)}
              aria-current={active ? "page" : undefined}
              className={`relative flex h-16 flex-col items-center justify-center gap-1 text-xs font-bold transition-colors duration-150 active:scale-95 ${
                active ? "text-ink dark:text-tag" : "text-ink/45 hover:text-ink/75 dark:text-neutral-500 dark:hover:text-neutral-300"
              }`}
            >
              <span
                className={`flex items-center justify-center rounded-full px-3 py-1 transition-all duration-200 ${
                  active ? "bg-tag/90 text-ink dark:bg-tag/20 dark:text-tag" : ""
                }`}
              >
                <Icon size={19} strokeWidth={active ? 2.4 : 2} aria-hidden />
              </span>
              <span className="flex items-center gap-1">
                {id === "deals" ? t.deals : id === "wallet" ? t.wallet : t.trip}
                {count > 0 && <span className="rounded-full bg-ink px-1.5 py-0.2 text-[10px] text-white dark:bg-tag dark:text-ink">{count}</span>}
              </span>
            </button>
          );
        })}
      </nav>

      <AddDealModal
        open={adding}
        onClose={() => setAdding(false)}
        t={t}
        onSave={(d) => {
          setCustom((c) => [d, ...c]);
          setTrip((tr) => ({ ...tr, [d.id]: { deal: d, checked: false } }));
          setAdding(false);
        }}
      />
    </div>
  );
}
