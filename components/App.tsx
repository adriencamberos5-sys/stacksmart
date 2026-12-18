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
  `min-h-11 shrink-0 rounded-full px-4 text-sm font-bold whitespace-nowrap ${
    on ? "bg-ink text-white dark:bg-tag dark:text-ink" : "bg-white ring-1 ring-ink/10 dark:bg-neutral-900 dark:ring-neutral-800"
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
    <div className="mx-auto min-h-dvh max-w-xl pb-[calc(5rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-30 flex items-center gap-2 bg-shelf/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur dark:bg-[#0e1411]/95">
        <h1 className="flex flex-1 items-center gap-2 py-3 text-xl font-black tracking-tight">
          <span className="flex size-8 items-center justify-center rounded-lg bg-tag text-ink" aria-hidden>
            <Tag size={18} strokeWidth={2.5} />
          </span>
          StackSmart
        </h1>
        <button
          onClick={() => setLang(lang === "en" ? "es" : "en")}
          className="min-h-11 shrink-0 rounded-full bg-white px-3 text-sm font-black whitespace-nowrap ring-1 ring-ink/10 dark:bg-neutral-800 dark:ring-0"
          aria-label="Language / Idioma"
        >
          <span className={lang === "en" ? "" : "opacity-40"}>EN</span> / <span className={lang === "es" ? "" : "opacity-40"}>ES</span>
        </button>
        <button onClick={() => setDark(!dark)} aria-label={t.dark} aria-pressed={dark} className="flex size-11 items-center justify-center rounded-full bg-white ring-1 ring-ink/10 dark:bg-neutral-800 dark:ring-0">
          {dark ? <Sun size={20} /> : <Moon size={20} />}
        </button>
        <button onClick={() => setAdding(true)} aria-label={t.addCustom} className="flex size-11 items-center justify-center rounded-full bg-ink text-white dark:bg-tag dark:text-ink">
          <Plus size={22} />
        </button>
      </header>

      {offline && (
        <p className="flex items-center justify-center gap-2 bg-neutral-800 py-1.5 text-sm font-semibold text-white">
          <WifiOff size={16} aria-hidden /> {t.offline}
        </p>
      )}

      {view === "deals" ? (
        <main>
          <InstallTip t={t} />

          <div className="px-4 pt-3">
            <div className="relative flex items-center">
              <Search size={18} className="pointer-events-none absolute left-3.5 text-ink/45 dark:text-neutral-400" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="min-h-11 w-full rounded-2xl bg-white py-2 pr-10 pl-10 text-sm font-medium ring-1 ring-ink/10 placeholder:text-ink/45 dark:bg-neutral-900 dark:ring-neutral-800 dark:placeholder:text-neutral-500"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label={t.clearSearch}
                  className="absolute right-1 flex size-9 items-center justify-center rounded-full text-ink/50 dark:text-neutral-400"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          <nav aria-label={t.store} className="flex gap-2 overflow-x-auto px-4 pt-3 [scrollbar-width:none]">
            <button onClick={() => setStore("all")} className={pill(store === "all")}>
              {t.all} <span className="opacity-60">{filtered.length}</span>
            </button>
            {STORES.map((s) => (
              <button key={s} onClick={() => setStore(s)} className={pill(store === s)}>
                {STORE_NAMES[s]} <span className="opacity-60">{filtered.filter((d) => d.store === s).length}</span>
              </button>
            ))}
          </nav>

          {store !== "all" && (
            <div className="px-4 pt-2">
              <a
                href={STORE_COUPON_URLS[store]}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white px-3.5 text-sm font-bold text-digital ring-1 ring-ink/10 hover:underline dark:bg-neutral-900 dark:text-blue-400 dark:ring-neutral-800"
              >
                {t.clipAtStore(STORE_NAMES[store])}
                <ExternalLink size={14} aria-hidden />
              </a>
            </div>
          )}

          <div className="flex gap-2 overflow-x-auto px-4 pt-2 [scrollbar-width:none]">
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

          <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-2">
            <button
              type="button"
              onClick={findLiveDeals}
              disabled={findingLive || offline}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white px-3 text-sm font-bold text-price ring-1 ring-price/25 disabled:opacity-45 dark:bg-neutral-900 dark:text-emerald-400 dark:ring-emerald-800"
            >
              <RefreshCw size={15} className={findingLive ? "animate-spin" : ""} aria-hidden />
              {findingLive ? t.findingLive : t.findLive}
            </button>
            <label className="flex items-center gap-2 text-sm font-semibold text-ink/70 dark:text-neutral-400">
              {t.sortBy}
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="rounded-lg bg-white px-2 py-1.5 ring-1 ring-ink/10 dark:bg-neutral-900 dark:ring-neutral-800">
                {(Object.keys(SORTS) as Sort[]).map((s) => (
                  <option key={s} value={s}>
                    {t[s]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {liveStatus && (
            <p role="status" className="mx-4 mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:ring-emerald-900">
              {liveStatus}
            </p>
          )}

          <div className="space-y-3 p-4">
            {loadingDeals && all.length === 0 ? (
              <p className="py-16 text-center text-ink/60 dark:text-neutral-400">{t.loadingDeals}</p>
            ) : (
              <>
                {shown.map((d) => (
                  <DealCard
                    key={d.id}
                    deal={d}
                    lang={lang}
                    t={t}
                    inTrip={!!trip[d.id]}
                    onToggle={() => toggleTrip(d)}
                    onDelete={d.custom ? () => deleteCustom(d.id) : undefined}
                  />
                ))}
                {!loadingDeals && shown.length === 0 && <p className="py-16 text-center text-ink/60 dark:text-neutral-400">{t.noDeals}</p>}
              </>
            )}
          </div>
        </main>
      ) : view === "wallet" ? (
        <main>
          <WalletView coupons={coupons} setCoupons={setCoupons} history={history} t={t} />
        </main>
      ) : (
        <main>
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

      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto grid max-w-xl grid-cols-3 border-t border-ink/10 bg-white pb-[env(safe-area-inset-bottom)] dark:border-neutral-800 dark:bg-[#0e1411]">
        {VIEWS.map(({ id, icon: Icon }) => {
          const count = id === "trip" ? tripCount : id === "wallet" ? coupons.length : 0;
          return (
            <button
              key={id}
              onClick={() => setView(id)}
              aria-current={view === id ? "page" : undefined}
              className={`relative flex h-16 flex-col items-center justify-center gap-0.5 text-sm font-bold ${view === id ? "text-ink dark:text-tag" : "text-ink/50 dark:text-neutral-500"}`}
            >
              {view === id && <span className="absolute top-0 h-1 w-10 rounded-b-full bg-tag" aria-hidden />}
              <Icon size={22} aria-hidden />
              <span>
                {id === "deals" ? t.deals : id === "wallet" ? t.wallet : t.trip}
                {count > 0 && <span className="ml-1 rounded-full bg-tag px-1.5 text-xs text-ink">{count}</span>}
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
