"use client";
import { useEffect, useRef, useState } from "react";
import { Camera, Plus, TriangleAlert, X } from "lucide-react";
import { STORE_NAMES, addDays, money, rewardDays, round2, type EarnedReward, type Lang, type Store, type TripItem, type WalletCoupon } from "@/lib/deals";
import type { Dict } from "@/lib/i18n";

export type RewardRow = { label: string; amount: number; expires_at: string; save: boolean };
type Props = {
  open: boolean;
  onClose: () => void;
  onSave: (paid: number, rows: RewardRow[]) => void;
  store: Store;
  items: TripItem[];
  appliedCoupons: WalletCoupon[];
  expectedOop: number;
  expectedRewards: EarnedReward[];
  lang: Lang;
  t: Dict;
};

const field = "w-full rounded-xl bg-shelf/60 px-3 py-2.5 ring-1 ring-ink/15 dark:bg-neutral-800 dark:ring-neutral-700";

/** Shrinks a phone photo to a JPEG small enough to send (receipts stay readable at 1600px). */
async function shrink(file: File) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
}

export default function FinishTrip({ open, onClose, onSave, store, items, appliedCoupons, expectedOop, expectedRewards, lang, t }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [paid, setPaid] = useState("");
  const [rows, setRows] = useState<RewardRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return ref.current?.close();
    setPaid(expectedOop.toFixed(2));
    setRows(expectedRewards.map((r) => ({ label: r.label, amount: r.amount, expires_at: addDays(r.days), save: true })));
    setNote("");
    ref.current?.showModal();
    // only reset when the sheet opens, not while the user edits
  }, [open]);

  async function readReceipt(file: File) {
    setBusy(true);
    setNote("");
    try {
      const res = await fetch("/api/read-receipt", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image: await shrink(file), mime: "image/jpeg" }) });
      const data = await res.json();
      if (res.status === 501) setNote(t.receiptNoKey);
      else if (!res.ok) setNote(t.receiptFailed);
      else {
        if (data.total_paid > 0) setPaid(data.total_paid.toFixed(2));
        if (data.rewards.length)
          setRows(data.rewards.map((r: { type: string; amount: number; expires_at: string }) => ({ label: r.type, amount: r.amount, expires_at: r.expires_at || addDays(rewardDays(r.type) ?? 30), save: true })));
      }
    } catch {
      setNote(t.receiptFailed);
    }
    setBusy(false);
  }

  const paidNum = round2(Math.max(0, Number(paid) || 0));
  const diff = round2(paidNum - expectedOop);
  const suspects = [
    ...appliedCoupons.map((c) => c.label || money(c.amount)),
    ...items.filter((i) => !i.oos && i.deal.coupons_total > 0).map((i) => t.couponOn(i.deal.title[lang], money(i.deal.coupons_total))),
  ];
  const setRow = (i: number, patch: Partial<RewardRow>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <dialog ref={ref} onClose={onClose} className="m-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-3xl bg-white p-0 text-ink sm:m-auto sm:max-w-lg sm:rounded-3xl dark:bg-neutral-900 dark:text-neutral-100">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave(paidNum, rows.filter((r) => r.amount > 0));
        }}
        className="space-y-4 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold">{t.finishTitle(STORE_NAMES[store])}</h2>
          <button type="button" onClick={onClose} aria-label={t.cancel} className="flex size-11 items-center justify-center rounded-full bg-shelf dark:bg-neutral-800">
            <X size={20} />
          </button>
        </div>

        <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-digital font-bold text-white has-[:disabled]:opacity-50">
          <Camera size={20} aria-hidden /> {busy ? t.readingReceipt : t.scanReceipt}
          <input type="file" accept="image/*" capture="environment" disabled={busy} className="sr-only" onChange={(e) => e.target.files?.[0] && readReceipt(e.target.files[0])} />
        </label>
        {note && <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-950">{note}</p>}

        <label className="block font-semibold">
          {t.whatPaid}
          <div className="mt-1 flex items-center gap-3">
            <input type="number" inputMode="decimal" step="0.01" min="0" required value={paid} onChange={(e) => setPaid(e.target.value)} className={`${field} text-2xl font-black`} />
            <span className="shrink-0 text-sm text-ink/60 dark:text-neutral-400">{t.expected(money(expectedOop))}</span>
          </div>
        </label>

        {diff > 0.01 && (
          <div className="rounded-xl bg-amber-100 p-3 text-amber-950">
            <p className="flex items-start gap-2 font-bold">
              <TriangleAlert size={18} className="mt-0.5 shrink-0" aria-hidden /> {t.paidMore(money(diff))}
            </p>
            <ul className="mt-1 list-disc pl-8 text-sm">
              {suspects.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}
        {diff < -0.01 && <p className="rounded-xl bg-price/10 p-3 font-bold text-price dark:text-emerald-400">{t.paidLess(money(-diff))}</p>}

        <div>
          <p className="font-semibold">{t.rewardsPrinted}</p>
          {rows.length === 0 && <p className="mt-1 text-sm text-ink/60 dark:text-neutral-400">{t.noRewardsExpected}</p>}
          <div className="mt-2 space-y-2">
            {rows.map((r, i) => (
              <div key={i} className="rounded-xl p-2 ring-1 ring-ink/10 dark:ring-neutral-700">
                <div className="grid grid-cols-[1fr_6rem] gap-2">
                  <input aria-label={t.couponName} value={r.label} onChange={(e) => setRow(i, { label: e.target.value })} className={field} />
                  <input aria-label={t.amountBack} type="number" inputMode="decimal" step="0.01" min="0" value={r.amount || ""} onChange={(e) => setRow(i, { amount: Math.max(0, +e.target.value) })} className={field} />
                </div>
                <div className="mt-2 grid grid-cols-2 items-center gap-2">
                  <input aria-label={t.expires} type="date" value={r.expires_at} onChange={(e) => setRow(i, { expires_at: e.target.value })} className={field} />
                  <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
                    <input type="checkbox" checked={r.save} onChange={(e) => setRow(i, { save: e.target.checked })} className="size-6 accent-[#0a7d4f]" />
                    {t.addToCoupons}
                  </label>
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setRows((rs) => [...rs, { label: store === "cvs" ? "ExtraBucks" : store === "walgreens" ? "Register Rewards" : "", amount: 0, expires_at: addDays(14), save: true }])}
            className="mt-2 flex min-h-11 items-center gap-1.5 text-sm font-bold text-digital dark:text-blue-400"
          >
            <Plus size={16} aria-hidden /> {t.addReward}
          </button>
        </div>

        <button type="submit" className="min-h-12 w-full rounded-xl bg-ink font-bold text-white dark:bg-tag dark:text-ink">
          {t.saveTrip}
        </button>
      </form>
    </dialog>
  );
}
