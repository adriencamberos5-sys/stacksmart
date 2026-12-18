import type { Store } from "@/lib/deals";

/** Minimal stacked-tag brand emblem for StackSmart. */
export function BrandLogo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" className="shrink-0">
      <rect width="36" height="36" rx="10" className="fill-ink dark:fill-tag" />
      {/* Back stacked coupon layer */}
      <rect x="8.5" y="9" width="17" height="11" rx="3" className="fill-white/25 dark:fill-ink/25" />
      {/* Front stacked coupon/tag card */}
      <rect x="10.5" y="14" width="17" height="13" rx="3.2" className="fill-tag dark:fill-ink" />
      {/* Minimal price notch / hole */}
      <circle cx="15" cy="20.5" r="2" className="fill-ink dark:fill-tag" />
      <rect x="19" y="19.3" width="5.5" height="2.4" rx="1.2" className="fill-ink/80 dark:fill-tag/90" />
    </svg>
  );
}

/** Crisp, recognizable minimal vector icons for each supported store. */
export function StoreMark({ store, size = 16 }: { store: Store; size?: number }) {
  switch (store) {
    case "target":
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0">
          <circle cx="10" cy="10" r="8" stroke="#CC0000" strokeWidth="2.6" />
          <circle cx="10" cy="10" r="3" fill="#CC0000" />
        </svg>
      );
    case "walmart":
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0">
          <g stroke="#F59E0B" strokeWidth="2.3" strokeLinecap="round">
            <line x1="10" y1="2.5" x2="10" y2="6.2" />
            <line x1="10" y1="13.8" x2="10" y2="17.5" />
            <line x1="3.5" y1="6.2" x2="6.7" y2="8.1" />
            <line x1="13.3" y1="11.9" x2="16.5" y2="13.8" />
            <line x1="16.5" y1="6.2" x2="13.3" y2="8.1" />
            <line x1="6.7" y1="11.9" x2="3.5" y2="13.8" />
          </g>
        </svg>
      );
    case "cvs":
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0">
          <path
            d="M10 16.5s-6.2-3.9-6.2-8.2A3.6 3.6 0 0 1 10 5.9a3.6 3.6 0 0 1 6.2 2.4c0 4.3-6.2 8.2-6.2 8.2Z"
            fill="#CC0000"
          />
        </svg>
      );
    case "walgreens":
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0">
          <rect width="20" height="20" rx="6" fill="#E31837" />
          <path d="M4.8 6.5 7 13.8 10 8.5l3 5.3 2.2-7.3" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "heb":
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0">
          <rect x="1.5" y="4" width="17" height="12" rx="6" fill="#EE2E24" />
          <path d="M5.5 7.5v5M5.5 10h2.5M8 7.5v5M10.5 7.5h2.2M10.5 10h1.8M10.5 12.5h2.2M10.5 7.5v5M14.5 7.5v5" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case "dollar-general":
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0">
          <rect width="20" height="20" rx="5.5" fill="#18181B" />
          <rect x="2.5" y="2.5" width="15" height="15" rx="3.5" fill="#FACC15" />
          <path d="M6.2 7v6h1.6a2.6 2.6 0 0 0 0-6H6.2ZM14 9.8h-2.1v1.3h1a1.5 1.5 0 1 1-.3-2.5" stroke="#18181B" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "family-dollar":
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0">
          <rect width="20" height="20" rx="5.5" fill="#EF4444" />
          <path d="M6 13.5V6.8h4.2M6 10.2h3.4M12.2 6.8v6.7h1.4a2.7 2.7 0 0 0 0-6.7h-1.4Z" stroke="#FEF08A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "dollar-tree":
      return (
        <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0">
          <rect width="20" height="20" rx="5.5" fill="#15803D" />
          <path d="M10 4.5 5.5 11h9L10 4.5ZM10 11v4.5M7.5 11l-1.5 2.5h8L12.5 11" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}
