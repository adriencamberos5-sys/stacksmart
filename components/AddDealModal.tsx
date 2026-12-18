"use client";
import { useEffect, useRef, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { CATEGORIES, STORES, STORE_NAMES, money, round2, type Category, type Deal, type Store } from "@/lib/deals";
import { draftToDeal, parseDealText, type Draft } from "@/lib/parse";
import type { Dict } from "@/lib/i18n";

const EMPTY: Draft = { title: "", store: "", category: "household", size: "", retail_price: 0, coupons_total: 0, rewards_back: 0, rewards_type: "", steps: [], is_digital_only: true, expires_at: "" };
type Es = { title: string; size: string; steps: string[] } | undefined;

const REWARD_SUGGESTIONS = ["ExtraBucks", "Walgreens Cash", "Register Rewards", "Walmart Cash", "Ibotta", "Fetch", "Aisle", "Gift card"];
const field = "mt-1 w-full rounded-xl bg-shelf/60 px-3 py-2.5 ring-1 ring-ink/15 dark:bg-neutral-800 dark:ring-neutral-700";

export default function AddDealModal({ open, onClose, onSave, t }: { open: boolean; onClose: () => void; onSave: (d: Deal) => void; t: Dict }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [es, setEs] = useState<Es>();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);

  async function read() {
    setBusy(true);
    try {
      const res = await fetch("/api/parse-deal", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      setDraft({ ...EMPTY, ...data.draft });
      setEs(data.es);
      setNote(data.source === "ai" ? t.readByAi : t.readByRules);
    } catch {
      setDraft(parseDealText(text)); // offline or server down: read it on the phone
      setEs(undefined);
      setNote(t.readByRules);
    }
    setBusy(false);
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    onSave(draftToDeal(draft, es));
    setText("");
    setDraft(EMPTY);
    setEs(undefined);
    setNote("");
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    // Clear stale AI Spanish copy if user manually edits the English text fields
    if (k === "title" || k === "size" || k === "steps") setEs(undefined);
  };

  const num = (k: "retail_price" | "coupons_total" | "rewards_back") => (
    <input
      type="number"
      inputMode="decimal"
      step="0.01"
      min="0"
      value={draft[k] || ""}
      onChange={(e) => {
        const v = Number(e.target.value);
        set(k, Number.isFinite(v) ? Math.max(0, v) : 0);
      }}
      className={field}
    />
  );

  const previewOop = round2(Math.max(0, draft.retail_price - draft.coupons_total));
  const previewNet = round2(previewOop - draft.rewards_back);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-3xl bg-white p-0 text-ink sm:m-auto sm:max-w-lg sm:rounded-3xl dark:bg-neutral-900 dark:text-neutral-100"
    >
      <form onSubmit={save} className="space-y-3 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black">{t.addCustom}</h2>
          <button type="button" onClick={onClose} aria-label={t.cancel} className="flex size-11 items-center justify-center rounded-full bg-shelf dark:bg-neutral-800">
            <X size={20} />
          </button>
        </div>

        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder={t.pasteHint} className={field} />
        <button
          type="button"
          onClick={read}
          disabled={!text.trim() || busy}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-digital font-bold text-white disabled:opacity-40"
        >
          <Sparkles size={18} aria-hidden /> {busy ? t.reading : t.readIt}
        </button>
        {note && <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-950">{note}</p>}

        <label className="block text-sm font-semibold">
          {t.title}
          <input required value={draft.title} onChange={(e) => set("title", e.target.value)} className={field} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-semibold">
            {t.store}
            <select required value={draft.store} onChange={(e) => set("store", e.target.value as Store)} className={field}>
              <option value="" disabled>
                —
              </option>
              {STORES.map((s) => (
                <option key={s} value={s}>
                  {STORE_NAMES[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            {t.category}
            <select value={draft.category} onChange={(e) => set("category", e.target.value as Category)} className={field}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t[c]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block text-sm font-semibold">
          {t.size}
          <input value={draft.size} onChange={(e) => set("size", e.target.value)} className={field} />
        </label>
        <div className="grid grid-cols-3 gap-3">
          <label className="block text-sm font-semibold">
            {t.retail}
            {num("retail_price")}
          </label>
          <label className="block text-sm font-semibold">
            {t.coupons}
            {num("coupons_total")}
          </label>
          <label className="block text-sm font-semibold">
            {t.rewards}
            {num("rewards_back")}
          </label>
        </div>
        {draft.rewards_back > 0 && (
          <label className="block text-sm font-semibold">
            {t.rewardsType}
            <input
              list="reward-types"
              value={draft.rewards_type}
              onChange={(e) => set("rewards_type", e.target.value)}
              placeholder="ExtraBucks, Ibotta, Fetch…"
              className={field}
            />
            <datalist id="reward-types">
              {REWARD_SUGGESTIONS.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </label>
        )}
        <label className="block text-sm font-semibold">
          {t.stepsOne}
          <textarea rows={3} value={draft.steps.join("\n")} onChange={(e) => set("steps", e.target.value.split("\n"))} className={field} />
        </label>
        <div className="grid grid-cols-2 items-end gap-3">
          <label className="block text-sm font-semibold">
            {t.expires}
            <input type="date" value={draft.expires_at} onChange={(e) => set("expires_at", e.target.value)} className={field} />
          </label>
          <label className="flex min-h-12 items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={draft.is_digital_only} onChange={(e) => set("is_digital_only", e.target.checked)} className="size-6 accent-blue-600" />
            {t.digitalOnly}
          </label>
        </div>
        {draft.retail_price > 0 && (
          <div className="flex items-center justify-between rounded-xl bg-shelf px-3 py-2 text-sm font-bold dark:bg-neutral-800">
            <span>
              {t.oop}: {money(previewOop)}
            </span>
            <span className="rounded-md bg-tag px-2 py-0.5 text-ink">
              {t.netPreview}: {previewNet < 0 ? "+" + money(-previewNet) : previewNet === 0 ? t.free : money(previewNet)}
            </span>
          </div>
        )}
        <button type="submit" className="min-h-12 w-full rounded-xl bg-ink font-bold text-white dark:bg-tag dark:text-ink">
          {t.saveAdd}
        </button>
      </form>
    </dialog>
  );
}
