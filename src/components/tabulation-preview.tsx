"use client";

import { useState } from "react";
import type { TabulationData } from "@/lib/tabulation";

type SheetKey = "studentIntern" | "trainingSupervisor" | "hte";

const TABS: { key: SheetKey; label: string; title: string }[] = [
  { key: "studentIntern", label: "Student Intern", title: "OJT STUDENT - INTERN EVALUATION INSTRUMENT" },
  { key: "trainingSupervisor", label: "Training Supervisor", title: "OJT TRAINING SUPERVISOR'S EVALUATION INSTRUMENT" },
  { key: "hte", label: "HTE Evaluation", title: "OJT HTE EVALUATION INSTRUMENT" },
];

function fmtPercent(v: string | number | null) {
  if (typeof v !== "number") return "";
  const pct = Math.round(v * 10000) / 100;
  return `${Number.isInteger(pct) ? pct : pct.toFixed(1)}%`;
}

function stickyHead(extra = "") {
  return `sticky z-20 border border-stone-800 bg-[#b80000] px-2 py-1.5 ${extra}`;
}

function stickyCell(idx: number, extra = "") {
  return `sticky z-10 border border-stone-400 px-2 py-1.5 ${idx % 2 === 0 ? "bg-white" : "bg-stone-50"} ${extra}`;
}

const TABLE = "w-full border-separate border-spacing-0 text-xs";
const HEAD = "border border-stone-800 px-2 py-1.5";
const CELL = "border border-stone-400 px-2 py-1.5";
const NO_COL = "left-0 w-12 min-w-12";
const NAME_COL = "left-12 max-w-[9.5rem] sm:max-w-none";

export function TabulationPreview({
  sectionName,
  adviserNames,
  data,
}: {
  sectionName: string;
  adviserNames: string;
  data: TabulationData;
}) {
  const [tab, setTab] = useState<SheetKey>("studentIntern");
  const current = TABS.find((t) => t.key === tab)!;

  return (
    <div className="min-w-0 space-y-4">
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-3">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={
              tab === t.key
                ? "shrink-0 rounded-md bg-[#7b1113] px-3.5 py-1.5 text-sm font-medium text-white"
                : "shrink-0 rounded-md border border-stone-300 bg-white px-3.5 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50"
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="card min-w-0 overflow-hidden p-0">
        <div className="border-b border-stone-100 px-3 py-3 text-center sm:px-4">
          <div className="break-words text-sm font-bold tracking-wide text-stone-900">{current.title}</div>
          <div className="mt-1 break-words text-xs text-stone-600">
            <span className="font-semibold">Section:</span> {sectionName}
            <span className="mx-1">·</span>
            <span className="font-semibold">Adviser:</span> {adviserNames.toUpperCase()}
          </div>
        </div>
        <p className="px-3 pt-3 text-xs text-stone-500 lg:hidden">Swipe sideways to see every column. The intern name stays in view.</p>

        {tab === "studentIntern" && (
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[980px]`}>
              <thead>
                <tr className="bg-[#b80000] text-white">
                  <th rowSpan={2} className={stickyHead(`${NO_COL} text-center`)}>No.</th>
                  <th rowSpan={2} className={stickyHead(`${NAME_COL} text-left`)}>Name of Interns</th>
                  <th rowSpan={2} className={`${HEAD} text-left`}>HTE</th>
                  <th colSpan={5} className={`${HEAD} text-center text-yellow-300`}>Character (10%)</th>
                  <th colSpan={6} className={`${HEAD} text-center text-yellow-300`}>Competence (5%)</th>
                  <th rowSpan={2} className={`${HEAD} text-left`}>Comment</th>
                </tr>
                <tr className="bg-[#b80000] text-white">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => (
                    <th key={n} className={`${HEAD} text-center`}>{n}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.studentIntern.length === 0 ? (
                  <tr>
                    <td colSpan={15} className="border border-stone-300 px-4 py-6 text-center text-stone-500">
                      No students in this section yet.
                    </td>
                  </tr>
                ) : (
                  data.studentIntern.map((r, idx) => (
                    <tr key={idx} className="odd:bg-white even:bg-stone-50">
                      <td className={stickyCell(idx, `${NO_COL} text-center`)}>{r[0]}</td>
                      <td className={stickyCell(idx, `${NAME_COL} truncate sm:whitespace-nowrap sm:overflow-visible`)} title={String(r[1] ?? "")}>{r[1]}</td>
                      <td className={CELL}>{r[2]}</td>
                      {r.slice(3, 14).map((v, k) => (
                        <td key={k} className={`${CELL} text-center whitespace-nowrap`}>
                          {fmtPercent(v)}
                        </td>
                      ))}
                      <td className={`${CELL} min-w-52`}>{r[14] ?? ""}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === "trainingSupervisor" && (
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[1600px]`}>
              <thead>
                <tr className="bg-[#b80000] text-white">
                  <th rowSpan={2} className={stickyHead(`${NO_COL} text-center`)}>No.</th>
                  <th rowSpan={2} className={stickyHead(`${NAME_COL} text-left`)}>Name of Interns</th>
                  <th rowSpan={2} className={`${HEAD} text-left`}>HTE</th>
                  <th rowSpan={2} className={`${HEAD} text-left`}>Training Supervisor&apos;s Name</th>
                  <th colSpan={6} className={`${HEAD} text-center text-yellow-300`}>Mentoring/Coaching</th>
                  <th colSpan={4} className={`${HEAD} text-center text-yellow-300`}>Interpersonal Skills</th>
                  <th colSpan={5} className={`${HEAD} text-center text-yellow-300`}>Work Ethics</th>
                  <th colSpan={7} className={`${HEAD} text-center text-yellow-300`}>Support &amp; Assistance</th>
                  <th colSpan={5} className={`${HEAD} text-center text-yellow-300`}>Feedback Mechanism</th>
                  <th rowSpan={2} className={`${HEAD} text-left`}>Comments</th>
                </tr>
                <tr className="bg-[#b80000] text-white">
                  {["A","B","C","D","E","F","A","B","C","D","A","B","C","D","E","A","B","C","D","E","F","G","A","B","C","D","E"].map(
                    (l, i) => (
                      <th key={i} className={`${HEAD} text-center`}>{l}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {data.trainingSupervisor.length === 0 ? (
                  <tr>
                    <td colSpan={32} className="border border-stone-300 px-4 py-6 text-center text-stone-500">
                      No students in this section yet.
                    </td>
                  </tr>
                ) : (
                  data.trainingSupervisor.map((r, idx) => (
                    <tr key={idx} className="odd:bg-white even:bg-stone-50">
                      <td className={stickyCell(idx, `${NO_COL} text-center`)}>{r[0]}</td>
                      <td className={stickyCell(idx, `${NAME_COL} truncate sm:whitespace-nowrap sm:overflow-visible`)} title={String(r[1] ?? "")}>{r[1]}</td>
                      <td className={`${CELL} whitespace-nowrap`}>{r[2]}</td>
                      <td className={`${CELL} whitespace-nowrap`}>{r[3]}</td>
                      {r.slice(4, 31).map((v, k) => (
                        <td key={k} className={`${CELL} text-center`}>
                          {v ?? ""}
                        </td>
                      ))}
                      <td className={`${CELL} min-w-52`}>{r[31] ?? ""}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === "hte" && (
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[1100px]`}>
              <thead>
                <tr className="bg-[#b80000] text-white">
                  <th rowSpan={2} className={stickyHead(`${NO_COL} text-center`)}>No.</th>
                  <th rowSpan={2} className={stickyHead(`${NAME_COL} text-left`)}>Name of Interns</th>
                  <th rowSpan={2} className={`${HEAD} text-left`}>Name of HTE</th>
                  <th colSpan={9} className={`${HEAD} text-center text-yellow-300`}>Performance Indicator</th>
                  <th rowSpan={2} className={`${HEAD} text-left`}>Strength/s</th>
                  <th rowSpan={2} className={`${HEAD} text-left`}>Area/s Needing Improvement</th>
                  <th rowSpan={2} className={`${HEAD} text-left`}>Recommendation/s</th>
                </tr>
                <tr className="bg-[#b80000] text-white">
                  {["A", "B", "C", "D", "E", "F", "G", "H", "I"].map((l) => (
                    <th key={l} className={`${HEAD} text-center`}>{l}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.hte.length === 0 ? (
                  <tr>
                    <td colSpan={15} className="border border-stone-300 px-4 py-6 text-center text-stone-500">
                      No students in this section yet.
                    </td>
                  </tr>
                ) : (
                  data.hte.map((r, idx) => (
                    <tr key={idx} className="odd:bg-white even:bg-stone-50">
                      <td className={stickyCell(idx, `${NO_COL} text-center`)}>{r[0]}</td>
                      <td className={stickyCell(idx, `${NAME_COL} truncate sm:whitespace-nowrap sm:overflow-visible`)} title={String(r[1] ?? "")}>{r[1]}</td>
                      <td className={CELL}>{r[2]}</td>
                      {r.slice(3, 12).map((v, k) => (
                        <td key={k} className={`${CELL} text-center`}>
                          {v ?? ""}
                        </td>
                      ))}
                      <td className={`${CELL} min-w-44`}>{r[12] ?? ""}</td>
                      <td className={`${CELL} min-w-44`}>{r[13] ?? ""}</td>
                      <td className={`${CELL} min-w-44`}>{r[14] ?? ""}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
