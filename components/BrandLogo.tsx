import type { Store } from "@/lib/deals";

/** Minimal stacked-tag brand emblem for StackSmart. */
export function BrandLogo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" className="shrink-0">
      <rect width="36" height="36" rx="10" className="fill-ink dark:fill-tag" />
      <rect x="8.5" y="9" width="17" height="11" rx="3" className="fill-white/25 dark:fill-ink/25" />
      <rect x="10.5" y="14" width="17" height="13" rx="3.2" className="fill-tag dark:fill-ink" />
      <circle cx="15" cy="20.5" r="2" className="fill-ink dark:fill-tag" />
      <rect x="19" y="19.3" width="5.5" height="2.4" rx="1.2" className="fill-ink/80 dark:fill-tag/90" />
    </svg>
  );
}

const STORE_BADGE: Record<Store, { label: string; bg: string; fg: string }> = {
  cvs: { label: "C", bg: "#dc2626", fg: "#ffffff" },
  "dollar-general": { label: "DG", bg: "#facc15", fg: "#111915" },
  "family-dollar": { label: "FD", bg: "#ea580c", fg: "#ffffff" },
  "dollar-tree": { label: "DT", bg: "#15803d", fg: "#ffffff" },
  walgreens: { label: "W", bg: "#e11d48", fg: "#ffffff" },
  heb: { label: "H", bg: "#b91c1c", fg: "#ffffff" },
  target: { label: "T", bg: "#ef4444", fg: "#ffffff" },
  walmart: { label: "WM", bg: "#2563eb", fg: "#ffffff" },
};

/** Trademark-safe minimal monogram badges for quick visual scanning. */
export function StoreMark({ store, size = 16 }: { store: Store; size?: number }) {
  const { label, bg, fg } = STORE_BADGE[store];
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, backgroundColor: bg, color: fg, fontSize: Math.max(8, Math.round(size * (label.length > 1 ? 0.5 : 0.62))) }}
      className="inline-flex shrink-0 items-center justify-center rounded-[5px] leading-none font-black tracking-tighter select-none"
    >
      {label}
    </span>
  );
}
