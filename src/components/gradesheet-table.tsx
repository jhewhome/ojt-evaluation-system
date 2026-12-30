"use client";

import { useEffect, useRef, useState } from "react";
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

function fmt(n: number | null) {
  return n === null ? "—" : n.toFixed(2);
}

function fmtPct(n: number) {
  return Number.isInteger(n) ? `${n}%` : `${n.toFixed(1)}%`;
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
  const didMount = useRef(false);

  const wCs = Number(csWeight) || 0;
  const wPf = Number(pfWeight) || 0;
  const wSup = Number(supWeight) || 0;
  const wTotal = wCs + wPf + wSup;
  const weightsValid = Math.abs(wTotal - 100) <= 0.01;

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    setDirty(true);
  }, [csWeight, pfWeight, supWeight, cs, pf, sup]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  async function handleAction(fd: FormData) {
    const res = await action(fd);
    if (!res || !("error" in res) || !res.error) {
      setDirty(false);
    }
    return res;
  }

  function compute(r: GradeRow) {
    const csNum = cs[r.id] === "" ? null : Number(cs[r.id]);
    const pfNum = pf[r.id] === "" ? null : Number(pf[r.id]);
    const manualSup = sup[r.id] === "" ? null : Number(sup[r.id]);

    // All three are entered as Grade Obtained points (e.g. 27.4 of 30, 36.6 of 40)
    const csW = csNum !== null && Number.isFinite(csNum) ? csNum : null;
    const pfW = pfNum !== null && Number.isFinite(pfNum) ? pfNum : null;
    const supW =
      manualSup !== null && Number.isFinite(manualSup)
        ? manualSup
        : r.supervisorTotal !== null
          ? (r.supervisorTotal * wSup) / 100
          : null;
    // Training Supervisor TOTAL RATING (100%), used in the Summary of Grade
    const effectiveSup = supW !== null && wSup > 0 ? (supW / wSup) * 100 : null;

    // FINAL GRADE (to be given by the Internship Adviser) = CS% + PF% + Sup%
    const adviserFinal = csW !== null && pfW !== null && supW !== null ? csW + pfW + supW : null;

    // SUMMARY OF GRADE = (Training Supervisor + Internship Adviser) / 2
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

  return (
    <ActionForm action={handleAction} className="space-y-4" messagePosition="top">
      <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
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
              onChange={(e) => setCsWeight(e.target.value)}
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
              onChange={(e) => setPfWeight(e.target.value)}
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
              onChange={(e) => setSupWeight(e.target.value)}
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

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-stone-600">
          Enter the <b>Grade Obtained</b> points from the Final Grade table (e.g. 27.4 of {wCs}, 30 of {wPf}, 36.6 of{" "}
          {wSup}). Leave <b>Training Supervisor</b> blank to compute it from the encoded Student-Intern evaluation.
        </p>
        <div className="flex w-full max-w-full flex-wrap items-center gap-2">
          {dirty && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
              Unsaved changes
            </span>
          )}
          {dirty ? (
            <button
              type="button"
              disabled
              title="Save all grades first before downloading Excel"
              className="btn cursor-not-allowed bg-emerald-700 text-white opacity-50"
            >
              Download Excel (.xlsx)
            </button>
          ) : (
            <a href={excelUrl} className="btn bg-emerald-700 text-white hover:bg-emerald-800">
              Download Excel (.xlsx)
            </a>
          )}
          <button
            type="button"
            onClick={downloadCsv}
            className="btn border border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100"
          >
            Download CSV
          </button>
          <button type="submit" disabled={!weightsValid} className="btn-primary">
            Save all grades
          </button>
        </div>
      </div>

      <div className="card mt-6 overflow-x-auto p-0">
        <p className="px-3 pt-3 text-xs text-stone-500 md:hidden">Swipe sideways to enter every grade.</p>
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
                const isManualSup = sup[r.id] !== "";
                return (
                  <tr key={r.id}>
                    <td className="text-stone-500">{i + 1}</td>
                    <td className="whitespace-nowrap">
                      <div className="font-medium text-stone-900">{r.name}</div>
                      <div className="text-[11px] text-stone-500">
                        {r.studentNumber}
                        {r.hte ? ` · ${r.hte}` : ""}
                      </div>
                    </td>
                    <td className="align-middle">
                      <div className="flex items-center gap-1 whitespace-nowrap">
                        <input
                          name={`cs_${r.id}`}
                          type="number"
                          min={0}
                          max={wCs}
                          step="0.01"
                          value={cs[r.id]}
                          onChange={(e) => setCs((prev) => ({ ...prev, [r.id]: e.target.value }))}
                          placeholder={`0-${wCs}`}
                          className="input !w-16 shrink-0 px-2 py-1 text-right text-xs"
                        />
                        <span className="shrink-0 text-stone-500">/ {wCs}</span>
                      </div>
                    </td>
                    <td className="align-middle">
                      <div className="flex items-center gap-1 whitespace-nowrap">
                        <input
                          name={`pf_${r.id}`}
                          type="number"
                          min={0}
                          max={wPf}
                          step="0.01"
                          value={pf[r.id]}
                          onChange={(e) => setPf((prev) => ({ ...prev, [r.id]: e.target.value }))}
                          placeholder={`0-${wPf}`}
                          className="input !w-16 shrink-0 px-2 py-1 text-right text-xs"
                        />
                        <span className="shrink-0 text-stone-500">/ {wPf}</span>
                      </div>
                    </td>
                    <td className="align-middle">
                      <div className="flex items-center gap-1 whitespace-nowrap">
                        <input
                          name={`sup_${r.id}`}
                          type="number"
                          min={0}
                          max={wSup}
                          step="0.01"
                          value={sup[r.id]}
                          onChange={(e) => setSup((prev) => ({ ...prev, [r.id]: e.target.value }))}
                          placeholder={
                            r.supervisorTotal !== null ? ((r.supervisorTotal * wSup) / 100).toFixed(2) : `0-${wSup}`
                          }
                          className="input !w-16 shrink-0 px-2 py-1 text-right text-xs"
                        />
                        <span className="shrink-0 text-stone-500">/ {wSup}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-stone-500">
                        {isManualSup ? (() => {
                          const evalPts = r.supervisorTotal !== null ? (r.supervisorTotal * wSup) / 100 : null;
                          const mismatch =
                            evalPts !== null && g.supW !== null && Math.abs(g.supW - evalPts) > 0.05;
                          return (
                            <span>
                              Manual
                              {mismatch && (
                                <span className="ml-1 font-medium text-amber-700">· differs from eval</span>
                              )}
                              {r.supervisorTotal !== null && evalPts !== null && (
                                <>
                                  {" · "}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (
                                        window.confirm(
                                          `Replace manual score (${sup[r.id]} / ${wSup}) with the Student-Intern evaluation score (${evalPts.toFixed(2)} / ${wSup}, from ${r.supervisorTotal!.toFixed(1)}%)?`,
                                        )
                                      ) {
                                        setSup((prev) => ({ ...prev, [r.id]: "" }));
                                      }
                                    }}
                                    className="text-brand underline"
                                  >
                                    Use eval ({r.supervisorTotal.toFixed(1)}%)
                                  </button>
                                </>
                              )}
                            </span>
                          );
                        })() : r.supervisorTotal !== null ? (
                          <span>From eval ({r.supervisorTotal.toFixed(1)}%)</span>
                        ) : (
                          <span className="text-stone-400">No eval yet</span>
                        )}
                      </div>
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
    </ActionForm>
  );
}
