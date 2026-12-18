"use client";
import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { useLocal } from "@/lib/useLocal";
import type { Dict } from "@/lib/i18n";

type InstallEvent = Event & { prompt: () => Promise<void> };

/** Android/Chrome get a real Install button; iPhone gets the Share → Add to Home Screen hint. */
export default function InstallTip({ t }: { t: Dict }) {
  const [dismissed, setDismissed, loaded] = useLocal("ss-install-dismissed", false);
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    if (standalone) return;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (ios) setShow(true);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallEvent);
      setShow(true);
    };
    addEventListener("beforeinstallprompt", onPrompt);
    return () => removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!loaded || dismissed || !show) return null;

  return (
    <div className="mx-4 mt-3 flex items-center gap-3 rounded-2xl bg-emerald-50 p-3 text-sm ring-1 ring-emerald-200 dark:bg-emerald-950/50 dark:ring-emerald-900">
      <Download size={20} className="shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
      <p className="flex-1">{t.install}</p>
      {prompt && (
        <button
          onClick={() => prompt.prompt().then(() => setDismissed(true))}
          className="min-h-10 rounded-lg bg-ink px-3 font-bold text-white"
        >
          {t.installBtn}
        </button>
      )}
      <button onClick={() => setDismissed(true)} aria-label={t.dismiss} className="flex size-10 items-center justify-center text-neutral-500">
        <X size={18} />
      </button>
    </div>
  );
}
