type ProgramOption = { id: string; name: string; shortName: string | null; collegeId: string };
type CollegeOption = { id: string; name: string; shortName: string };

function CourseChecks({
  programs,
  colleges,
  name,
  selected,
}: {
  programs: ProgramOption[];
  colleges: CollegeOption[];
  name: string;
  selected: Set<string>;
}) {
  return (
    <div className="max-h-64 space-y-3 overflow-y-auto rounded-md border border-stone-100 p-2">
      {colleges.map((college) => {
        const collegePrograms = programs.filter((p) => p.collegeId === college.id);
        if (collegePrograms.length === 0) return null;
        return (
          <div key={`${name}-${college.id}`}>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-stone-500">
              {college.shortName} — {college.name}
            </p>
            <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {collegePrograms.map((p) => (
                <label key={`${name}-${p.id}`} className="flex items-start gap-2 text-sm text-stone-700">
                  <input type="checkbox" name={name} value={p.id} defaultChecked={selected.has(p.id)} className="mt-0.5" />
                  <span>
                    {p.shortName ? `${p.shortName} · ` : ""}
                    {p.name}
                  </span>
                </label>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function HteVisibilityFields({
  programs,
  colleges,
  assignedProgramIds = [],
  visibleProgramIds = [],
  visibleCollegeIds = [],
  visibleToAll = false,
}: {
  programs: ProgramOption[];
  colleges: CollegeOption[];
  assignedProgramIds?: string[];
  visibleProgramIds?: string[];
  visibleCollegeIds?: string[];
  visibleToAll?: boolean;
}) {
  const assigned = new Set(assignedProgramIds);
  const extraPrograms = new Set(visibleProgramIds);
  const extraColleges = new Set(visibleCollegeIds);

  return (
    <div className="space-y-3 rounded-lg border border-stone-200 bg-white p-3">
      <div>
        <p className="text-sm font-medium text-stone-800">Course assignment</p>
        <p className="hint">Assign this HTE to one or more courses. Students in those courses will see it in the HTE list.</p>
      </div>
      <CourseChecks programs={programs} colleges={colleges} name="assignedProgramIds" selected={assigned} />

      <label className="flex items-start gap-2 text-sm text-stone-800">
        <input type="checkbox" name="visibleToAll" defaultChecked={visibleToAll} className="mt-0.5" />
        <span>
          Visible to all courses and departments
          <span className="block text-xs font-normal text-stone-500">Turn this on if every program should see this HTE.</span>
        </span>
      </label>

      <div>
        <p className="text-sm font-medium text-stone-800">Also visible for other courses</p>
        <p className="hint">Use this when the HTE is assigned to one course but another course may still use it.</p>
        <div className="mt-1.5">
          <CourseChecks programs={programs} colleges={colleges} name="visibleProgramIds" selected={extraPrograms} />
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-stone-800">Also visible for other departments</p>
        <p className="hint">A department can see this HTE even when it is assigned to a course in another college.</p>
        <div className="mt-1.5 grid max-h-48 gap-1.5 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
          {colleges.map((c) => (
            <label key={c.id} className="flex items-start gap-2 text-sm text-stone-700">
              <input
                type="checkbox"
                name="visibleCollegeIds"
                value={c.id}
                defaultChecked={extraColleges.has(c.id)}
                className="mt-0.5"
              />
              <span>
                {c.shortName} — {c.name}
              </span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
