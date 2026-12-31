"use client";

import { useMemo, useState } from "react";
import { ActionForm } from "@/components/action-form";
import type { ActionResult } from "@/components/action-form";

export type ConfirmHteOption = {
  name: string;
  address: string | null;
  natureOfBusiness: string | null;
  active: boolean;
  reason: string | null;
  dateNotarized: string;
  hasDirectoryPdf: boolean;
};

export function StudentHteConfirmForm({
  action,
  htes,
  currentName,
  currentFileName,
}: {
  action: (fd: FormData) => Promise<ActionResult>;
  htes: ConfirmHteOption[];
  currentName?: string | null;
  currentFileName?: string | null;
}) {
  const [name, setName] = useState(currentName ?? "");
  const [query, setQuery] = useState(currentName ?? "");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const selected = useMemo(() => htes.find((h) => h.name === name) ?? null, [htes, name]);
  const selectable = useMemo(() => htes.filter((h) => h.active), [htes]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = q
      ? selectable.filter(
          (h) =>
            h.name.toLowerCase().includes(q) ||
            (h.address ?? "").toLowerCase().includes(q) ||
            (h.natureOfBusiness ?? "").toLowerCase().includes(q),
        )
      : selectable;
    return pool.slice(0, 12);
  }, [query, selectable]);

  function pick(hte: ConfirmHteOption) {
    setName(hte.name);
    setQuery(hte.name);
    setOpen(false);
    setActiveIndex(-1);
  }

  return (
    <div className="space-y-4">
      <ActionForm action={action} className="space-y-4">
        <div>
          <label className="label" htmlFor="hte-search">
            Host Training Establishment (HTE)
          </label>
          <input type="hidden" name="hteName" value={name} />
          <div className="relative">
            <input
              id="hte-search"
              type="search"
              className="input"
              value={query}
              autoComplete="off"
              placeholder="Search company name, address, or nature of business…"
              onChange={(e) => {
                const next = e.target.value;
                setQuery(next);
                setOpen(true);
                setActiveIndex(-1);
                if (name && next !== name) setName("");
              }}
              onFocus={() => setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 150)}
              onKeyDown={(e) => {
                if (!open || matches.length === 0) return;
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActiveIndex((i) => (i + 1) % matches.length);
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActiveIndex((i) => (i <= 0 ? matches.length - 1 : i - 1));
                } else if (e.key === "Enter" && activeIndex >= 0 && matches[activeIndex]) {
                  e.preventDefault();
                  pick(matches[activeIndex]);
                } else if (e.key === "Escape") {
                  setOpen(false);
                }
              }}
            />
            {open && (
              <ul className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-lg border border-stone-200 bg-white py-1 shadow-lg">
                {selectable.length === 0 ? (
                  <li className="px-3 py-2 text-sm text-stone-500">
                    No HTE has an active MOA yet. Ask your internship adviser to fill Date Notarized in the HTE Directory.
                  </li>
                ) : matches.length === 0 ? (
                  <li className="px-3 py-2 text-sm text-stone-500">No matching HTEs with an active MOA</li>
                ) : (
                  matches.map((h, i) => (
                    <li key={h.name}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          pick(h);
                        }}
                        onMouseEnter={() => setActiveIndex(i)}
                        className={`w-full px-3 py-2 text-left ${i === activeIndex ? "bg-stone-100" : ""}`}
                      >
                        <div className="truncate text-sm font-medium text-stone-900">{h.name}</div>
                        {(h.natureOfBusiness || h.address) && (
                          <div className="truncate text-xs text-stone-500">
                            {[h.natureOfBusiness, h.address].filter(Boolean).join(" · ")}
                          </div>
                        )}
                      </button>
                    </li>
                  ))
                )}
              </ul>
            )}
          </div>
          <p className="hint">
            Type to search, then choose the company. Only HTEs with an active MOA are listed. An HTE is active when Date
            Notarized is filled and the MOA has not expired.
          </p>
          {!name && <p className="hint">Choose an HTE from the search results before saving.</p>}
        </div>

        {selected && (
          <div
            className={`rounded-lg border px-3 py-2 text-sm ${selected.active ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-800"}`}
          >
            {selected.active ? (
              <>
                MOA is active{selected.dateNotarized ? ` · notarized ${selected.dateNotarized}` : ""}.
                {selected.hasDirectoryPdf ? " The directory already has an MOA PDF for comparison." : " The directory has no MOA PDF yet."}
              </>
            ) : (
              selected.reason ?? "This HTE’s MOA is inactive."
            )}
          </div>
        )}

        <div>
          <label className="label">MOA PDF</label>
          <input
            name="moaPdf"
            type="file"
            accept=".pdf,application/pdf"
            required={!currentFileName}
            className="w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-stone-100 file:px-3 file:py-1.5 file:text-sm"
          />
          {currentFileName ? (
            <p className="hint">Current file: {currentFileName}. Upload a new PDF to replace it.</p>
          ) : (
            <p className="hint">Upload the MOA PDF given to you for this HTE.</p>
          )}
        </div>

        <button className="btn-primary" disabled={!name}>
          Save HTE and MOA
        </button>
      </ActionForm>

      <ActionForm action={action} confirm="Continue without an HTE for now? Your OJT status will stay Not yet started, and your adviser will see that you are not yet placed.">
        <input type="hidden" name="notPlaced" value="on" />
        <button className="btn-secondary">I have not started OJT / not been placed yet</button>
      </ActionForm>
    </div>
  );
}
