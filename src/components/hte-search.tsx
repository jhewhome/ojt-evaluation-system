"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

export type HteSuggestion = {
  id: string;
  name: string;
  address: string | null;
  natureOfBusiness: string | null;
};

export function HteSearch({
  items,
  initialQuery,
  collegeId = "",
  program = "",
  status = "",
}: {
  items: HteSuggestion[];
  initialQuery: string;
  collegeId?: string;
  program?: string;
  status?: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const suggestions = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return [];
    return items
      .filter(
        (h) =>
          h.name.toLowerCase().includes(q) ||
          (h.address ?? "").toLowerCase().includes(q) ||
          (h.natureOfBusiness ?? "").toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [items, value]);

  function submit(q: string) {
    const trimmed = q.trim();
    setOpen(false);
    setActive(-1);
    const params = new URLSearchParams();
    if (trimmed) params.set("q", trimmed);
    if (collegeId) params.set("college", collegeId);
    if (program) params.set("program", program);
    if (status) params.set("status", status);
    const qs = params.toString();
    router.push(qs ? `/adviser/htes?${qs}` : "/adviser/htes");
  }

  function pick(s: HteSuggestion) {
    setValue(s.name);
    submit(s.name);
  }

  const showList = open && value.trim() !== "";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (showList && active >= 0 && suggestions[active]) pick(suggestions[active]);
        else submit(value);
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <div className="relative min-w-0 flex-1 basis-56">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400">⌕</span>
        <input
          type="search"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (!showList || suggestions.length === 0) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((i) => (i + 1) % suggestions.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          placeholder="Search by company name, address, or nature of business…"
          autoComplete="off"
          className="input pl-8"
        />
        {showList && (
          <ul className="absolute left-0 right-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-lg border border-stone-200 bg-white py-1 shadow-lg">
            {suggestions.length === 0 ? (
              <li className="px-3 py-2 text-sm text-stone-500">No matching HTEs</li>
            ) : (
              suggestions.map((s, i) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pick(s);
                    }}
                    onMouseEnter={() => setActive(i)}
                    className={`w-full px-3 py-2 text-left ${i === active ? "bg-stone-100" : ""}`}
                  >
                    <div className="truncate text-sm font-medium text-stone-900">{s.name}</div>
                    {(s.address || s.natureOfBusiness) && (
                      <div className="truncate text-xs text-stone-500">
                        {[s.natureOfBusiness, s.address].filter(Boolean).join(" · ")}
                      </div>
                    )}
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
      <button type="submit" className="btn-primary">
        Search
      </button>
      {initialQuery && (
        <button
          type="button"
          onClick={() => {
            setValue("");
            submit("");
          }}
          className="btn-secondary"
        >
          Clear
        </button>
      )}
    </form>
  );
}
