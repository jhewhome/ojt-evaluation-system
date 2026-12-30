"use client";

import { useRouter } from "next/navigation";

type CollegeOption = { id: string; name: string; shortName: string };
type ProgramOption = { name: string; collegeId: string; shortName?: string | null };

export function HteFilters({
  colleges,
  programs,
  collegeId,
  program,
  status,
  q,
}: {
  colleges: CollegeOption[];
  programs: ProgramOption[];
  collegeId: string;
  program: string;
  status: string;
  q: string;
}) {
  const router = useRouter();
  const visibleColleges = collegeId ? colleges.filter((c) => c.id === collegeId) : colleges;

  function go(nextCollege: string, nextProgram: string, nextStatus = status) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (nextCollege) params.set("college", nextCollege);
    if (nextProgram) params.set("program", nextProgram);
    if (nextStatus) params.set("status", nextStatus);
    const qs = params.toString();
    router.push(qs ? `/adviser/htes?${qs}` : "/adviser/htes");
  }

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div>
        <label className="label">College / department</label>
        <select
          className="input"
          value={collegeId}
          onChange={(e) => {
            const next = e.target.value;
            const stillValid = programs.some((p) => p.name === program && (!next || p.collegeId === next));
            go(next, stillValid ? program : "");
          }}
        >
          <option value="">All colleges</option>
          {colleges.map((c) => (
            <option key={c.id} value={c.id}>
              {c.shortName} — {c.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Course</label>
        <select className="input" value={program} onChange={(e) => go(collegeId, e.target.value)}>
          <option value="">All courses</option>
          {visibleColleges.map((college) => {
            const collegePrograms = programs.filter((p) => p.collegeId === college.id);
            if (collegePrograms.length === 0) return null;
            return (
              <optgroup key={college.id} label={`${college.shortName} — ${college.name}`}>
                {collegePrograms.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.shortName ? `${p.shortName} · ` : ""}
                    {p.name}
                  </option>
                ))}
              </optgroup>
            );
          })}
        </select>
      </div>
      <div>
        <label className="label">MOA status</label>
        <select className="input" value={status} onChange={(e) => go(collegeId, program, e.target.value)}>
          <option value="">All HTEs</option>
          <option value="active">Active (MOA notarized and valid)</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>
    </div>
  );
}
