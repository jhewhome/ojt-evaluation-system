type Values = {
  hteName?: string | null;
  hteAddress?: string | null;
  hteNature?: string | null;
  jobDescription?: string | null;
  supervisorName?: string | null;
  supervisorPosition?: string | null;
  supervisorEmail?: string | null;
};

/** HTE, job description, and training supervisor fields shared by the adviser and student pages. */
export function InternshipFields({ values, hteNames }: { values: Values; hteNames: string[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className="label">Host Training Establishment (HTE)</label>
        <input name="hteName" list="hte-names" className="input" defaultValue={values.hteName ?? ""} placeholder="Company name" />
        <datalist id="hte-names">
          {hteNames.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <p className="hint">The list shows active HTEs assigned or opened to this course. An HTE is active when its MOA Date Notarized is filled and the MOA has not expired.</p>
      </div>
      <div className="sm:col-span-2">
        <label className="label">HTE address</label>
        <input name="hteAddress" className="input" defaultValue={values.hteAddress ?? ""} />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Nature of business / industry</label>
        <input name="hteNature" className="input" defaultValue={values.hteNature ?? ""} placeholder="e.g. Manufacturing, BPO, Software" />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Intern’s job description</label>
        <textarea name="jobDescription" rows={3} className="input" defaultValue={values.jobDescription ?? ""} />
      </div>
      <div>
        <label className="label">Training supervisor’s name</label>
        <input name="supervisorName" className="input" defaultValue={values.supervisorName ?? ""} />
      </div>
      <div>
        <label className="label">Supervisor’s position</label>
        <input name="supervisorPosition" className="input" defaultValue={values.supervisorPosition ?? ""} />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Supervisor’s email</label>
        <input name="supervisorEmail" type="email" className="input" defaultValue={values.supervisorEmail ?? ""} />
      </div>
    </div>
  );
}
