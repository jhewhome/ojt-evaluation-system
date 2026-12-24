type SectionValues = {
  name?: string;
  subjectCode?: string | null;
  program?: string;
  schoolTerm?: string;
  academicYear?: string;
  adviserNames?: string;
  coordinatorName?: string | null;
};

export type ProgramGroup = {
  collegeId: string;
  collegeName: string;
  shortName: string;
  programs: { id: string; name: string; shortName: string | null }[];
};

const FALLBACK_PROGRAMS = [
  "Diploma in Computer Engineering Technology",
  "Diploma in Electronics Engineering Technology",
  "Diploma in Information Technology",
];

const SCHOOL_TERMS = ["1st Semester", "2nd Semester", "Summer"];

function getAcademicYears() {
  const startYear = 2024;
  const currentYear = new Date().getFullYear();
  const endYear = Math.max(currentYear + 1, startYear + 2);
  const years: string[] = [];
  for (let y = startYear; y <= endYear; y++) {
    years.push(`${y}-${y + 1}`);
  }
  return years;
}

export function SectionFields({
  values = {},
  defaultAdviser,
  programGroups,
}: {
  values?: SectionValues;
  defaultAdviser?: string;
  programGroups?: ProgramGroup[];
}) {
  const allNames = programGroups
    ? programGroups.flatMap((g) => g.programs.map((p) => p.name))
    : FALLBACK_PROGRAMS;
  const academicYears = getAcademicYears();
  const hasCustom = Boolean(values.program && !allNames.includes(values.program));
  const hasCustomTerm = Boolean(values.schoolTerm && !SCHOOL_TERMS.includes(values.schoolTerm));
  const hasCustomYear = Boolean(values.academicYear && !academicYears.includes(values.academicYear));
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <label className="label">Section</label>
        <input name="name" className="input" placeholder="DCPET 2-2" defaultValue={values.name} required />
      </div>
      <div>
        <label className="label">Subject code (optional)</label>
        <input name="subjectCode" className="input" placeholder="COMP 023" defaultValue={values.subjectCode ?? ""} />
      </div>
      <div>
        <label className="label">Academic program</label>
        <select name="program" className="input" defaultValue={values.program ?? ""} required>
          <option value="" disabled>
            Select a program…
          </option>
          {hasCustom && <option value={values.program}>{values.program}</option>}
          {programGroups ? (
            programGroups.map((g) => (
              <optgroup key={g.collegeId} label={`${g.collegeName} (${g.shortName})`}>
                {g.programs.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                    {p.shortName ? ` (${p.shortName})` : ""}
                  </option>
                ))}
              </optgroup>
            ))
          ) : (
            FALLBACK_PROGRAMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))
          )}
        </select>
      </div>
      <div>
        <label className="label">School term</label>
        <select name="schoolTerm" className="input" defaultValue={values.schoolTerm ?? ""} required>
          <option value="" disabled>
            Select a term…
          </option>
          {hasCustomTerm && <option value={values.schoolTerm}>{values.schoolTerm}</option>}
          {SCHOOL_TERMS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Academic year</label>
        <select name="academicYear" className="input" defaultValue={values.academicYear ?? ""} required>
          <option value="" disabled>
            Select an academic year…
          </option>
          {hasCustomYear && <option value={values.academicYear}>{values.academicYear}</option>}
          {academicYears.map((ay) => (
            <option key={ay} value={ay}>
              {ay}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Internship adviser(s)</label>
        <input
          name="adviserNames"
          className="input"
          placeholder="Jerome De Guzman / Jomar Ruiz"
          defaultValue={values.adviserNames ?? defaultAdviser}
          required
        />
        <p className="hint">Printed on the tabulation header and the HTE evaluation’s “Submitted by”.</p>
      </div>
      <div>
        <label className="label">OJT coordinator (optional)</label>
        <input name="coordinatorName" className="input" defaultValue={values.coordinatorName ?? ""} />
        <p className="hint">Printed above “Noted by” on the HTE evaluation.</p>
      </div>
    </div>
  );
}
