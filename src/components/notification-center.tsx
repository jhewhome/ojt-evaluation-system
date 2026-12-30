"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

export type ClientAlert = {
  id: string;
  title: string;
  detail: string;
  href: string;
  at: string;
};

function when(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function NotificationCenter({
  initialCount,
  initialItems,
  alertsHref,
}: {
  initialCount: number;
  initialItems: ClientAlert[];
  alertsHref: string;
}) {
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(initialCount);
  const [items, setItems] = useState(initialItems);
  const [toast, setToast] = useState<ClientAlert | null>(null);
  const knownIds = useRef(new Set(initialItems.map((item) => item.id)));
  const ready = useRef(false);

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      try {
        const res = await fetch("/api/notifications", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { count: number; items: ClientAlert[] };
        const fresh = data.items.find((item) => !knownIds.current.has(item.id));
        if (ready.current && fresh) setToast(fresh);
        knownIds.current = new Set(data.items.map((item) => item.id));
        setCount(data.count);
        setItems(data.items.slice(0, 8));
        ready.current = true;
      } catch {
        /* keep the last known alerts if a poll fails */
      }
    }

    const start = window.setTimeout(() => {
      ready.current = true;
      void poll();
    }, 1500);
    const timer = window.setInterval(() => void poll(), 20000);
    return () => {
      cancelled = true;
      window.clearTimeout(start);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 8000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function onPointer(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  const badge = count > 99 ? "99+" : String(count);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-md bg-white/10 text-white hover:bg-white/20"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={count > 0 ? `Alerts, ${count} new` : "Alerts"}
        title={count > 0 ? `Alerts (${count} new)` : "Alerts"}
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5m6 0a3 3 0 1 1-6 0m6 0H9"
          />
        </svg>
        {count > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold leading-none text-stone-900">
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div
          id={menuId}
          className="absolute right-0 z-30 mt-2 w-80 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-xl border border-stone-200 bg-white text-stone-900 shadow-lg"
        >
          <div className="flex items-center justify-between border-b border-stone-100 px-3 py-2">
            <p className="text-sm font-semibold">New updates</p>
            <Link href={alertsHref} className="text-xs font-medium text-brand hover:underline" onClick={() => setOpen(false)}>
              View all
            </Link>
          </div>
          {items.length === 0 ? (
            <p className="px-3 py-4 text-sm text-stone-600">No new evaluations, messages, or other updates.</p>
          ) : (
            <ul className="max-h-80 divide-y divide-stone-100 overflow-y-auto">
              {items.map((item) => (
                <li key={item.id}>
                  <Link href={item.href} className="block px-3 py-2.5 hover:bg-stone-50" onClick={() => setOpen(false)}>
                    <p className="text-sm font-medium text-stone-900">{item.title}</p>
                    <p className="mt-0.5 text-xs text-stone-600">{item.detail}</p>
                    <p className="mt-0.5 text-[11px] text-stone-500">{when(item.at)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed right-3 bottom-3 z-40 w-80 max-w-[calc(100vw-1.5rem)] rounded-xl border border-amber-200 bg-amber-50 p-3 text-stone-900 shadow-lg"
        >
          <p className="text-sm font-semibold">{toast.title}</p>
          <p className="mt-1 text-xs text-stone-700">{toast.detail}</p>
          <div className="mt-2 flex gap-2">
            <Link href={toast.href} className="btn-primary btn-sm" onClick={() => setToast(null)}>
              Open
            </Link>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setToast(null)}>
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
