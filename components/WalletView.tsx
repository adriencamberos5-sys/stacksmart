"use client";
import { useEffect, useRef, useState } from "react";
import { Clock, PiggyBank, Plus, Scissors, Trash2, X } from "lucide-react";
import { STORES, STORE_NAMES, couponExpired, money, savingsSummary, type Store, type TripRecord, type WalletCoupon } from "@/lib/deals";
import type { Dict } from "@/lib/i18n";
import { StoreMark } from "./BrandLogo";

type Draft = Omit<WalletCoupon, "id" | "active" | "items">;
const BLANK: Draft = { store: "cvs", kind: "off", amount: 0, min: 0, label: "", expires_at: "" };

// The coupons people actually carry; one tap fills the form.
const PRESETS: { name: string; d: Partial<Draft> }[] = [
  { name: "DG $5 off $25", d: { store: "dollar-general", kind: "off", amount: 5, min: 25 } },
  { name: "H-E-B $5 off $25", d: { store: "heb", kind: "off", amount: 5, min: 25 } },
  { name: "$10 off $50", d: { kind: "off", amount: 10, min: 50 } },
  { name: "ExtraBucks", d: { store: "cvs", kind: "off", min: 0, label: "ExtraBucks" } },
  { name: "Walgreens Cash", d: { store: "walgreens", kind: "off", min: 0, label: "Walgreens Cash" } },
  { name: "Spend $30 → $10", d: { kind: "spend", amount: 10, min: 30 } },
];

export const couponTitle = (c: Pick<WalletCoupon, "kind" | "amount" | "min">, t: Dict) =>
  c.kind === "off" ? t.offLabel(money(c.amount), money(c.min)) : t.spendLabel(money(c.amount), money(c.min));

const field = "mt-1 w-full rounded-xl bg-shelf/60 px-3 py-2.5 ring-1 ring-ink/15 dark:bg-neutral-800 dark:ring-neutral-700";

function CouponForm({ open, onClose, onSave, t }: { open: boolean; onClose: () => void; onSave: (c: WalletCoupon) => void; t: Dict }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [d, setD] = useState<Draft>(BLANK);
  useEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  function save(e: React.FormEvent) {
    e.preventDefault();
    onSave({ ...d, id: "w-" + Date.now().toString(36), active: true, items: [] });
    setD(BLANK);
  }

  return (
    <dialog ref={ref} onClose={onClose} className="m-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-3xl bg-white p-0 text-ink sm:m-auto sm:max-w-lg sm:rounded-3xl dark:bg-neutral-900 dark:text-neutral-100">
      <form onSubmit={save} className="space-y-4 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold">{t.addCoupon}</h2>
          <button type="button" onClick={onClose} aria-label={t.cancel} className="flex size-11 items-center justify-center rounded-full bg-shelf dark:bg-neutral-800">
            <X size={20} />
          </button>
        </div>

        <div>
          <p className="text-sm font-semibold">{t.presets}</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button key={p.name} type="button" onClick={() => setD({ ...BLANK, store: d.store, ...p.d })} className="min-h-10 rounded-full bg-tag/40 px-3 text-sm font-semibold ring-1 ring-tag">
                {p.name}
              </button>
            ))}
          </div>
        </div>

        <div role="radiogroup" className="grid grid-cols-2 gap-1 rounded-xl bg-shelf p-1 dark:bg-neutral-800">
          {(["off", "spend"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={d.kind === k}
              onClick={() => set("kind", k)}
              className={`min-h-11 rounded-lg text-sm font-bold ${d.kind === k ? "bg-white shadow-sm dark:bg-neutral-700" : "text-ink/60 dark:text-neutral-400"}`}
            >
              {k === "off" ? t.kindOff : t.kindSpend}
            </button>
          ))}
        </div>
        <p className="-mt-2 text-sm text-ink/70 dark:text-neutral-400">{d.kind === "off" ? t.kindOffHint : t.kindSpendHint}</p>

        <label className="block text-sm font-semibold">
          {t.store}
          <select value={d.store} onChange={(e) => set("store", e.target.value as Store)} className={field}>
            {STORES.map((s) => (
              <option key={s} value={s}>
                {STORE_NAMES[s]}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-semibold">
            {d.kind === "off" ? t.amountOff : t.amountBack}
            <input
              required
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              value={d.amount || ""}
              onChange={(e) => {
                const v = Number(e.target.value);
                set("amount", Number.isFinite(v) ? Math.max(0, v) : 0);
              }}
              className={field}
            />
          </label>
          <label className="block text-sm font-semibold">
            {d.kind === "off" ? t.minPurchase : t.spendAtLeast}
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min={d.kind === "spend" ? "0.01" : "0"}
              required={d.kind === "spend"}
              value={d.min || ""}
              placeholder="0"
              onChange={(e) => {
                const v = Number(e.target.value);
                set("min", Number.isFinite(v) ? Math.max(0, v) : 0);
              }}
              className={field}
            />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-semibold">
            {t.couponName}
            <input value={d.label} onChange={(e) => set("label", e.target.value)} placeholder="P&G, Huggies…" className={field} />
          </label>
          <label className="block text-sm font-semibold">
            {t.expires}
            <input type="date" value={d.expires_at} onChange={(e) => set("expires_at", e.target.value)} className={field} />
          </label>
        </div>
        <button type="submit" className="min-h-12 w-full rounded-xl bg-ink font-bold text-white dark:bg-tag dark:text-ink">
          {t.saveCoupon}
        </button>
      </form>
    </dialog>
  );
}

/** A minimal clipped-coupon card with crisp dashed outline and refined tag badge. */
export function CouponCard({ c, t, children }: { c: WalletCoupon; t: Dict; children?: React.ReactNode }) {
  const expired = couponExpired(c);
  return (
    <div
      className={`animate-card-in relative rounded-2xl border border-dashed border-ink/20 bg-white p-3.5 shadow-[0_1px_2px_rgb(0_0_0/0.03)] transition-all duration-200 dark:border-white/15 dark:bg-[#141a17] ${
        expired ? "opacity-50" : ""
      }`}
    >
      <Scissors size={14} className="absolute -top-2 left-4 rotate-90 bg-shelf text-ink/40 dark:bg-[#0b0f0d] dark:text-neutral-500" aria-hidden />
      <div className="flex items-center gap-3 pr-8">
        <div className="flex min-w-20 flex-col items-center justify-center rounded-xl bg-tag px-2.5 py-2 text-ink">
          <span className="text-xl leading-none font-black tracking-tight">{money(c.amount).replace(".00", "")}</span>
          <span className="mt-0.5 text-[11px] font-bold">{c.kind === "off" ? t.kindOff : t.amountBack}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="leading-snug font-bold tracking-tight">{c.label || couponTitle(c, t)}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink/60 dark:text-neutral-400">
            <StoreMark store={c.store} size={13} />
            <span>
              {c.label ? couponTitle(c, t) + " · " : ""}
              {STORE_NAMES[c.store]}
              {c.expires_at && ` · ${expired ? t.expired : t.expires} ${c.expires_at.slice(5).replace("-", "/")}`}
            </span>
          </p>
        </div>
      </div>
      {children}
    </div>
  );
}

type WalletProps = { coupons: WalletCoupon[]; setCoupons: (f: (c: WalletCoupon[]) => WalletCoupon[]) => void; history: TripRecord[]; t: Dict };

export default function WalletView({ coupons, setCoupons, history, t }: WalletProps) {
  const [adding, setAdding] = useState(false);
  const stores = STORES.filter((s) => coupons.some((c) => c.store === s));
  const savings = savingsSummary(history);
  const soon = coupons.filter((c) => c.expires_at && !couponExpired(c) && new Date(c.expires_at + "T23:59:59").getTime() - Date.now() < 3 * 86_400_000);

  return (
    <div className="space-y-5 p-4">
      {savings.trips > 0 && (
        <section className="flex items-center gap-4 rounded-2xl bg-ink p-4 text-white dark:bg-neutral-900 dark:ring-1 dark:ring-neutral-800">
          <PiggyBank size={36} className="shrink-0 text-tag" aria-hidden />
          <div className="flex-1">
            <p className="text-sm opacity-80">{t.savedMonth}</p>
            <p className="text-3xl leading-tight font-black text-tag">{money(savings.month)}</p>
            <p className="text-sm opacity-80">
              {t.savedYear}: <b>{money(savings.year)}</b>. {t.tripsCount(savings.trips)}
            </p>
          </div>
        </section>
      )}
      {soon.length > 0 && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-100 p-3 font-semibold text-amber-950">
          <Clock size={18} className="mt-0.5 shrink-0" aria-hidden /> {t.expiringCoupons(soon.length)}
        </p>
      )}
      <button
        onClick={() => setAdding(true)}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink text-sm font-bold text-white shadow-sm transition-all duration-150 hover:bg-ink/90 active:scale-[0.98] dark:bg-tag dark:text-ink"
      >
        <Plus size={18} strokeWidth={2.5} aria-hidden /> {t.addCoupon}
      </button>
      {coupons.length === 0 && <p className="px-4 py-8 text-center text-sm text-ink/55 dark:text-neutral-400">{t.walletEmpty}</p>}
      {stores.map((s) => (
        <section key={s}>
          <h2 className="mb-2.5 flex items-center gap-2 text-sm font-extrabold tracking-tight text-ink/80 dark:text-neutral-200">
            <StoreMark store={s} size={16} />
            {STORE_NAMES[s]}
          </h2>
          <div className="space-y-3">
            {coupons
              .filter((c) => c.store === s)
              .map((c) => (
                <CouponCard key={c.id} c={c} t={t}>
                  <button
                    onClick={() => setCoupons((cs) => cs.filter((x) => x.id !== c.id))}
                    aria-label={t.deleteCoupon}
                    className="absolute top-1 right-1 flex size-11 items-center justify-center rounded-full text-ink/40 dark:text-neutral-500"
                  >
                    <Trash2 size={18} />
                  </button>
                </CouponCard>
              ))}
          </div>
        </section>
      ))}
      <CouponForm
        open={adding}
        onClose={() => setAdding(false)}
        t={t}
        onSave={(c) => {
          setCoupons((cs) => [...cs, c]);
          setAdding(false);
        }}
      />
    </div>
  );
}
