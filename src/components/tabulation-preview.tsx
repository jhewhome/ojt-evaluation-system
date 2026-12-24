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
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 border-b border-stone-200 pb-3">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={
              tab === t.key
                ? "rounded-md bg-[#7b1113] px-3.5 py-1.5 text-sm font-medium text-white"
                : "rounded-md border border-stone-300 bg-white px-3.5 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50"
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="card overflow-x-auto p-4">
        <div className="mb-3 text-center">
          <div className="text-sm font-bold tracking-wide text-stone-900">{current.title}</div>
          <div className="mt-1 text-xs text-stone-600">
            <span className="font-semibold">Section:</span> {sectionName} &nbsp;·&nbsp;{" "}
            <span className="font-semibold">Adviser:</span> {adviserNames.toUpperCase()}
          </div>
        </div>

        {tab === "studentIntern" && (
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#b80000] text-white">
                <th rowSpan={2} className="border border-stone-800 px-2 py-1.5 text-center">No.</th>
                <th rowSpan={2} className="border border-stone-800 px-2 py-1.5 text-left">Name of Interns</th>
                <th rowSpan={2} className="border border-stone-800 px-2 py-1.5 text-left">HTE</th>
                <th colSpan={5} className="border border-stone-800 px-2 py-1 text-center text-yellow-300">Character (10%)</th>
                <th colSpan={6} className="border border-stone-800 px-2 py-1 text-center text-yellow-300">Competence (5%)</th>
                <th rowSpan={2} className="border border-stone-800 px-2 py-1.5 text-left">Comment</th>
              </tr>
              <tr className="bg-[#b80000] text-white">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => (
                  <th key={n} className="border border-stone-800 px-2 py-1 text-center">{n}</th>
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
                  <tr key={idx} className="odd:bg-white even:bg-stone-50/60">
                    <td className="border border-stone-400 px-2 py-1.5 text-center">{r[0]}</td>
                    <td className="border border-stone-400 px-2 py-1.5 whitespace-nowrap">{r[1]}</td>
                    <td className="border border-stone-400 px-2 py-1.5">{r[2]}</td>
                    {r.slice(3, 14).map((v, k) => (
                      <td key={k} className="border border-stone-400 px-1.5 py-1.5 text-center whitespace-nowrap">
                        {fmtPercent(v)}
                      </td>
                    ))}
                    <td className="min-w-52 border border-stone-400 px-2 py-1.5">{r[14] ?? ""}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {tab === "trainingSupervisor" && (
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#b80000] text-white">
                <th rowSpan={2} className="border border-stone-800 px-2 py-1.5 text-center">No.</th>
                <th rowSpan={2} className="border border-stone-800 px-2 py-1.5 text-left">Name of Interns</th>
                <th rowSpan={2} className="border border-stone-800 px-2 py-1.5 text-left">HTE</th>
                <th rowSpan={2} className="border border-stone-800 px-2 py-1.5 text-left">Training Supervisor&apos;s Name</th>
                <th colSpan={6} className="border border-stone-800 px-1.5 py-1 text-center text-yellow-300">Mentoring/Coaching</th>
                <th colSpan={4} className="border border-stone-800 px-1.5 py-1 text-center text-yellow-300">Interpersonal Skills</th>
                <th colSpan={5} className="border border-stone-800 px-1.5 py-1 text-center text-yellow-300">Work Ethics</th>
                <th colSpan={7} className="border border-stone-800 px-1.5 py-1 text-center text-yellow-300">Support &amp; Assistance</th>
                <th colSpan={5} className="border border-stone-800 px-1.5 py-1 text-center text-yellow-300">Feedback Mechanism</th>
                <th rowSpan={2} className="border border-stone-800 px-2 py-1.5 text-left">Comments</th>
              </tr>
              <tr className="bg-[#b80000] text-white">
                {["A","B","C","D","E","F","A","B","C","D","A","B","C","D","E","A","B","C","D","E","F","G","A","B","C","D","E"].map(
                  (l, i) => (
                    <th key={i} className="border border-stone-800 px-1.5 py-1 text-center">{l}</th>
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
                  <tr key={idx} className="odd:bg-white even:bg-stone-50/60">
                    <td className="border border-stone-400 px-2 py-1.5 text-center">{r[0]}</td>
                    <td className="border border-stone-400 px-2 py-1.5 whitespace-nowrap">{r[1]}</td>
                    <td className="border border-stone-400 px-2 py-1.5 whitespace-nowrap">{r[2]}</td>
                    <td className="border border-stone-400 px-2 py-1.5 whitespace-nowrap">{r[3]}</td>
                    {r.slice(4, 31).map((v, k) => (
                      <td key={k} className="border border-stone-400 px-1.5 py-1.5 text-center">
                        {v ?? ""}
                      </td>
                    ))}
                    <td className="min-w-52 border border-stone-400 px-2 py-1.5">{r[31] ?? ""}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {tab === "hte" && (
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#b80000] text-white">
                <th rowSpan={2} className="border border-stone-800 px-2 py-1.5 text-center">No.</th>
                <th rowSpan={2} className="border border-stone-800 px-2 py-1.5 text-left">Name of Interns</th>
                <th rowSpan={2} className="border border-stone-800 px-2 py-1.5 text-left">Name of HTE</th>
                <th colSpan={9} className="border border-stone-800 px-2 py-1 text-center text-yellow-300">Performance Indicator</th>
                <th rowSpan={2} className="border border-stone-800 px-2 py-1.5 text-left">Strength/s</th>
                <th rowSpan={2} className="border border-stone-800 px-2 py-1.5 text-left">Area/s Needing Improvement</th>
                <th rowSpan={2} className="border border-stone-800 px-2 py-1.5 text-left">Recommendation/s</th>
              </tr>
              <tr className="bg-[#b80000] text-white">
                {["A", "B", "C", "D", "E", "F", "G", "H", "I"].map((l) => (
                  <th key={l} className="border border-stone-800 px-2 py-1 text-center">{l}</th>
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
                  <tr key={idx} className="odd:bg-white even:bg-stone-50/60">
                    <td className="border border-stone-400 px-2 py-1.5 text-center">{r[0]}</td>
                    <td className="border border-stone-400 px-2 py-1.5 whitespace-nowrap">{r[1]}</td>
                    <td className="border border-stone-400 px-2 py-1.5">{r[2]}</td>
                    {r.slice(3, 12).map((v, k) => (
                      <td key={k} className="border border-stone-400 px-1.5 py-1.5 text-center">
                        {v ?? ""}
                      </td>
                    ))}
                    <td className="min-w-44 border border-stone-400 px-2 py-1.5">{r[12] ?? ""}</td>
                    <td className="min-w-44 border border-stone-400 px-2 py-1.5">{r[13] ?? ""}</td>
                    <td className="min-w-44 border border-stone-400 px-2 py-1.5">{r[14] ?? ""}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
