"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActionForm, type ActionResult } from "./action-form";

export type GradeRow = {
  id: string;
  studentNumber: string;
  name: string;
  hte: string;
  status: string;
  supervisorTotal: number | null; // 0-100 from Student-Intern evaluation form
  supervisorGrade: number | null; // optional manual override (0-100)
  classStandingGrade: number | null;
  portfolioGrade: number | null;
};

export type GradeWeights = {
  classStanding: number;
  portfolio: number;
  supervisor: number;
};

type ComputedGrade = {
  csNum: number | null;
  pfNum: number | null;
  manualSup: number | null;
  effectiveSup: number | null;
  csW: number | null;
  pfW: number | null;
  supW: number | null;
  adviserFinal: number | null;
  summaryAvg: number | null;
};

function fmt(n: number | null) {
  return n === null ? "—" : n.toFixed(2);
}

function fmtPct(n: number) {
  return Number.isInteger(n) ? `${n}%` : `${n.toFixed(1)}%`;
}

function GradeInput({
  value,
  max,
  placeholder,
  onChange,
}: {
  value: string;
  max: number;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <input
        type="number"
        min={0}
        max={max}
        step="0.01"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="input !w-20 shrink-0 px-2 py-1.5 text-right text-sm lg:!w-16 lg:py-1 lg:text-xs"
      />
      <span className="shrink-0 text-stone-500">/ {max}</span>
    </div>
  );
}

function SupervisorNote({
  row,
  manualValue,
  max,
  computed,
  onUseEval,
}: {
  row: GradeRow;
  manualValue: string;
  max: number;
  computed: ComputedGrade;
  onUseEval: () => void;
}) {
  const isManualSup = manualValue !== "";
  if (isManualSup) {
    const evalPts = row.supervisorTotal !== null ? (row.supervisorTotal * max) / 100 : null;
    const mismatch = evalPts !== null && computed.supW !== null && Math.abs(computed.supW - evalPts) > 0.05;
    return (
      <div className="mt-1 text-[11px] text-stone-500">
        Manual
        {mismatch && <span className="ml-1 font-medium text-amber-700">· differs from eval</span>}
        {row.supervisorTotal !== null && evalPts !== null && (
          <>
            {" · "}
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    `Replace manual score (${manualValue} / ${max}) with the Student-Intern evaluation score (${evalPts.toFixed(2)} / ${max}, from ${row.supervisorTotal!.toFixed(1)}%)?`,
                  )
                ) {
                  onUseEval();
                }
              }}
              className="text-brand underline"
            >
              Use eval ({row.supervisorTotal.toFixed(1)}%)
            </button>
          </>
        )}
      </div>
    );
  }
  if (row.supervisorTotal !== null) {
    return <div className="mt-1 text-[11px] text-stone-500">From eval ({row.supervisorTotal.toFixed(1)}%)</div>;
  }
  return <div className="mt-1 text-[11px] text-stone-400">No eval yet</div>;
}

function ScoreBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-[11px] font-semibold tracking-wide text-stone-500 uppercase">{label}</div>
      {children}
    </div>
  );
}

export function GradesheetTable({
  sectionName,
  excelUrl,
  initialWeights,
  rows,
  action,
}: {
  sectionName: string;
  excelUrl: string;
  initialWeights: GradeWeights;
  rows: GradeRow[];
  action: (fd: FormData) => Promise<ActionResult>;
}) {
  const [csWeight, setCsWeight] = useState(String(initialWeights.classStanding));
  const [pfWeight, setPfWeight] = useState(String(initialWeights.portfolio));
  const [supWeight, setSupWeight] = useState(String(initialWeights.supervisor));

  const [cs, setCs] = useState<Record<string, string>>(
    Object.fromEntries(rows.map((r) => [r.id, r.classStandingGrade === null ? "" : String(r.classStandingGrade)])),
  );
  const [pf, setPf] = useState<Record<string, string>>(
    Object.fromEntries(rows.map((r) => [r.id, r.portfolioGrade === null ? "" : String(r.portfolioGrade)])),
  );
  const [sup, setSup] = useState<Record<string, string>>(
    Object.fromEntries(rows.map((r) => [r.id, r.supervisorGrade === null ? "" : String(r.supervisorGrade)])),
  );
  const [dirty, setDirty] = useState(false);
  const saveCardRef = useRef<HTMLDivElement>(null);
  const [saveCardInView, setSaveCardInView] = useState(true);
  const showFloatingSave = dirty && !saveCardInView;

  const wCs = Number(csWeight) || 0;
  const wPf = Number(pfWeight) || 0;
  const wSup = Number(supWeight) || 0;
  const wTotal = wCs + wPf + wSup;
  const weightsValid = Math.abs(wTotal - 100) <= 0.01;

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    const node = saveCardRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => {
      setSaveCardInView(entry.isIntersecting);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  async function handleAction(fd: FormData) {
    const res = await action(fd);
    if (!res || !("error" in res) || !res.error) {
      setDirty(false);
    }
    return res;
  }

  function compute(r: GradeRow): ComputedGrade {
    const csNum = cs[r.id] === "" ? null : Number(cs[r.id]);
    const pfNum = pf[r.id] === "" ? null : Number(pf[r.id]);
    const manualSup = sup[r.id] === "" ? null : Number(sup[r.id]);

    const csW = csNum !== null && Number.isFinite(csNum) ? csNum : null;
    const pfW = pfNum !== null && Number.isFinite(pfNum) ? pfNum : null;
    const supW =
      manualSup !== null && Number.isFinite(manualSup)
        ? manualSup
        : r.supervisorTotal !== null
          ? (r.supervisorTotal * wSup) / 100
          : null;
    const effectiveSup = supW !== null && wSup > 0 ? (supW / wSup) * 100 : null;
    const adviserFinal = csW !== null && pfW !== null && supW !== null ? csW + pfW + supW : null;
    const summaryAvg =
      effectiveSup !== null && adviserFinal !== null ? (effectiveSup + adviserFinal) / 2 : null;

    return { csNum, pfNum, manualSup, effectiveSup, csW, pfW, supW, adviserFinal, summaryAvg };
  }

  function downloadCsv() {
    const header = [
      "No.",
      "Student Number",
      "Name of Intern",
      "HTE",
      `Class Standing (${fmtPct(wCs)})`,
      `Portfolio (${fmtPct(wPf)})`,
      `Training Supervisor (${fmtPct(wSup)})`,
      "Training Supervisor Total Rating (100%)",
      "Final Grade — Internship Adviser (100%)",
      "Summary of Grade (Average)",
    ];
    const lines = [
      header.join(","),
      ...rows.map((r, i) => {
        const g = compute(r);
        const cells = [
          i + 1,
          r.studentNumber,
          r.name,
          r.hte,
          g.csW !== null ? g.csW.toFixed(2) : "",
          g.pfW !== null ? g.pfW.toFixed(2) : "",
          g.supW !== null ? g.supW.toFixed(2) : "",
          g.effectiveSup !== null ? g.effectiveSup.toFixed(2) : "",
          g.adviserFinal !== null ? g.adviserFinal.toFixed(2) : "",
          g.summaryAvg !== null ? g.summaryAvg.toFixed(2) : "",
        ];
        return cells.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",");
      }),
    ];
    const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `OJT-Gradesheet_${sectionName.replace(/[^A-Za-z0-9]+/g, "_")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const downloadButtons = (
    <>
      {dirty ? (
        <button
          type="button"
          disabled
          title="Save all grades first before downloading Excel"
          className="btn w-full cursor-not-allowed bg-emerald-700 text-white opacity-50 sm:w-auto"
        >
          Download Excel (.xlsx)
        </button>
      ) : (
        <a href={excelUrl} className="btn w-full bg-emerald-700 text-white hover:bg-emerald-800 sm:w-auto">
          Download Excel (.xlsx)
        </a>
      )}
      <button
        type="button"
        onClick={downloadCsv}
        className="btn w-full border border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100 sm:w-auto"
      >
        Download CSV
      </button>
      <button type="submit" disabled={!weightsValid} className="btn-primary w-full sm:w-auto">
        Save all grades
      </button>
    </>
  );

  return (
    <ActionForm
      action={handleAction}
      className={`space-y-4 ${showFloatingSave ? "pb-24" : ""}`}
      messagePosition="top"
    >
      {rows.map((r) => (
        <span key={r.id} className="hidden">
          <input type="hidden" name={`cs_${r.id}`} value={cs[r.id] ?? ""} />
          <input type="hidden" name={`pf_${r.id}`} value={pf[r.id] ?? ""} />
          <input type="hidden" name={`sup_${r.id}`} value={sup[r.id] ?? ""} />
        </span>
      ))}

      <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-stone-900">Grade Weights (%)</h2>
            <p className="text-xs text-stone-500">
              Adjust the percentage breakdown for the Adviser&apos;s Final Grade. The three weights must total 100%.
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              weightsValid ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"
            }`}
          >
            Total: {fmtPct(wTotal)}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <label className="label text-xs">Class Standing (%)</label>
            <input
              name="classStandingWeight"
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={csWeight}
              onChange={(e) => {
                setCsWeight(e.target.value);
                setDirty(true);
              }}
              className="input py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="label text-xs">Portfolio (%)</label>
            <input
              name="portfolioWeight"
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={pfWeight}
              onChange={(e) => {
                setPfWeight(e.target.value);
                setDirty(true);
              }}
              className="input py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="label text-xs">Training Supervisor (%)</label>
            <input
              name="supervisorWeight"
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={supWeight}
              onChange={(e) => {
                setSupWeight(e.target.value);
                setDirty(true);
              }}
              className="input py-1.5 text-sm"
            />
          </div>
          <div className="flex flex-col justify-end">
            <div className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs text-stone-700">
              <div>
                Final Grade (Adviser): <b>{fmtPct(wTotal)}</b>
              </div>
              <div>
                Summary: <b>(Sup + Adviser) ÷ 2</b>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <p className="text-sm text-stone-600">
          Enter the <b>Grade Obtained</b> points from the Final Grade table (e.g. 27.4 of {wCs}, 30 of {wPf}, 36.6 of{" "}
          {wSup}). Leave <b>Training Supervisor</b> blank to compute it from the encoded Student-Intern evaluation.
        </p>
      </div>

      <div ref={saveCardRef} className="card">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-stone-900">Save and download</h2>
            <p className="text-xs text-stone-500">Save all grades first before downloading the Excel file.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            {dirty && (
              <span className="self-start rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 sm:self-auto">
                Unsaved changes
              </span>
            )}
            {downloadButtons}
          </div>
        </div>
      </div>

      <div className="hidden overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm lg:block">
        <table className="table min-w-[860px] text-xs">
          <thead>
            <tr>
              <th>No.</th>
              <th>Student</th>
              <th>Class Standing ({fmtPct(wCs)})</th>
              <th>Portfolio ({fmtPct(wPf)})</th>
              <th>Training Supervisor ({fmtPct(wSup)})</th>
              <th className="text-right">Training Supervisor (100%)</th>
              <th className="text-right">Final Grade (Adviser)</th>
              <th className="text-right">Summary of Grade</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-6 text-center text-stone-500">
                  No students in this section yet.
                </td>
              </tr>
            ) : (
              rows.map((r, i) => {
                const g = compute(r);
                return (
                  <tr key={r.id}>
                    <td className="text-stone-500">{i + 1}</td>
                    <td>
                      <div className="font-medium text-stone-900">{r.name}</div>
                      <div className="text-[11px] text-stone-500">
                        {r.studentNumber}
                        {r.hte ? ` · ${r.hte}` : ""}
                      </div>
                    </td>
                    <td className="align-middle">
                      <GradeInput
                        value={cs[r.id]}
                        max={wCs}
                        placeholder={`0-${wCs}`}
                        onChange={(value) => {
                          setCs((prev) => ({ ...prev, [r.id]: value }));
                          setDirty(true);
                        }}
                      />
                    </td>
                    <td className="align-middle">
                      <GradeInput
                        value={pf[r.id]}
                        max={wPf}
                        placeholder={`0-${wPf}`}
                        onChange={(value) => {
                          setPf((prev) => ({ ...prev, [r.id]: value }));
                          setDirty(true);
                        }}
                      />
                    </td>
                    <td className="align-middle">
                      <GradeInput
                        value={sup[r.id]}
                        max={wSup}
                        placeholder={
                          r.supervisorTotal !== null ? ((r.supervisorTotal * wSup) / 100).toFixed(2) : `0-${wSup}`
                        }
                        onChange={(value) => {
                          setSup((prev) => ({ ...prev, [r.id]: value }));
                          setDirty(true);
                        }}
                      />
                      <SupervisorNote
                        row={r}
                        manualValue={sup[r.id]}
                        max={wSup}
                        computed={g}
                        onUseEval={() => {
                          setSup((prev) => ({ ...prev, [r.id]: "" }));
                          setDirty(true);
                        }}
                      />
                    </td>
                    <td className="text-right font-medium text-stone-800">{fmt(g.effectiveSup)}</td>
                    <td className="text-right font-medium text-stone-800">{fmt(g.adviserFinal)}</td>
                    <td className="text-right">
                      <div className="text-sm font-semibold text-brand">{fmt(g.summaryAvg)}</div>
                      {g.effectiveSup !== null && g.adviserFinal !== null && (
                        <div className="text-[11px] text-stone-500">
                          ({g.effectiveSup.toFixed(1)} + {g.adviserFinal.toFixed(1)}) ÷ 2
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 lg:hidden">
        {rows.length === 0 ? (
          <div className="card text-sm text-stone-500">No students in this section yet.</div>
        ) : (
          rows.map((r, i) => {
            const g = compute(r);
            return (
              <article key={r.id} className="card space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-stone-500">#{i + 1}</div>
                    <h3 className="break-words font-semibold text-stone-900">{r.name}</h3>
                    <p className="break-words text-xs text-stone-500">
                      {r.studentNumber}
                      {r.hte ? ` · ${r.hte}` : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[11px] font-semibold tracking-wide text-stone-500 uppercase">Summary</div>
                    <div className="text-lg font-semibold text-brand">{fmt(g.summaryAvg)}</div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <ScoreBlock label={`Class Standing (${fmtPct(wCs)})`}>
                    <GradeInput
                      value={cs[r.id]}
                      max={wCs}
                      placeholder={`0-${wCs}`}
                      onChange={(value) => {
                        setCs((prev) => ({ ...prev, [r.id]: value }));
                        setDirty(true);
                      }}
                    />
                  </ScoreBlock>
                  <ScoreBlock label={`Portfolio (${fmtPct(wPf)})`}>
                    <GradeInput
                      value={pf[r.id]}
                      max={wPf}
                      placeholder={`0-${wPf}`}
                      onChange={(value) => {
                        setPf((prev) => ({ ...prev, [r.id]: value }));
                        setDirty(true);
                      }}
                    />
                  </ScoreBlock>
                  <ScoreBlock label={`Training Supervisor (${fmtPct(wSup)})`}>
                    <GradeInput
                      value={sup[r.id]}
                      max={wSup}
                      placeholder={
                        r.supervisorTotal !== null ? ((r.supervisorTotal * wSup) / 100).toFixed(2) : `0-${wSup}`
                      }
                      onChange={(value) => {
                        setSup((prev) => ({ ...prev, [r.id]: value }));
                        setDirty(true);
                      }}
                    />
                    <SupervisorNote
                      row={r}
                      manualValue={sup[r.id]}
                      max={wSup}
                      computed={g}
                      onUseEval={() => {
                        setSup((prev) => ({ ...prev, [r.id]: "" }));
                        setDirty(true);
                      }}
                    />
                  </ScoreBlock>
                </div>

                <dl className="grid grid-cols-3 gap-2 rounded-lg bg-stone-50 px-3 py-2 text-center text-xs">
                  <div>
                    <dt className="text-stone-500">Supervisor 100%</dt>
                    <dd className="mt-0.5 font-medium text-stone-800">{fmt(g.effectiveSup)}</dd>
                  </div>
                  <div>
                    <dt className="text-stone-500">Final Grade</dt>
                    <dd className="mt-0.5 font-medium text-stone-800">{fmt(g.adviserFinal)}</dd>
                  </div>
                  <div>
                    <dt className="text-stone-500">Summary</dt>
                    <dd className="mt-0.5 font-semibold text-brand">{fmt(g.summaryAvg)}</dd>
                  </div>
                </dl>
              </article>
            );
          })
        )}
      </div>

      {showFloatingSave && (
        <div
          data-floating-save
          className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur sm:px-4"
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
              Unsaved changes
            </span>
            <button type="submit" disabled={!weightsValid} className="btn-primary shrink-0">
              Save all grades
            </button>
          </div>
        </div>
      )}
    </ActionForm>
  );
}
