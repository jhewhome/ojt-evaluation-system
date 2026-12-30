import type { Metadata } from "next";
import { db } from "@/lib/db";
import { EVALUATIONS_LOCKED_MESSAGE, fullName, internEvaluationsReady, internInclude } from "@/lib/data";
import { STUDENT_INTERN_GROUPS, parseJson } from "@/lib/forms";
import { submitStudentInternEval } from "@/app/actions/supervisor";
import { ActionForm } from "@/components/action-form";
import { SignaturePad, WeightedRatings } from "@/components/client-widgets";
import { ClearDraft, FormDraft } from "@/components/form-draft";
import { PublicShell } from "@/components/public-shell";

export const metadata: Metadata = { title: "Evaluation Instrument for Student-Intern", robots: { index: false } };

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default async function EvaluatePage({ params, searchParams }: PageProps<"/evaluate/[token]">) {
  const { token } = await params;
  const { done } = await searchParams;
  const intern = await db.intern.findUnique({ where: { supervisorToken: token }, include: internInclude });

  if (!intern) {
    return (
      <PublicShell>
        <div className="card text-center">
          <h1 className="text-xl font-semibold">This link is no longer valid</h1>
          <p className="mt-2 text-sm text-stone-600">Please contact the student’s internship adviser for a new evaluation link.</p>
        </div>
      </PublicShell>
    );
  }

  const ev = intern.studentInternEval;
  const student = fullName(intern.user);
  if (!internEvaluationsReady(intern) && !ev) {
    return (
      <PublicShell>
        <div className="card text-center">
          <h1 className="text-xl font-semibold">This evaluation is not open yet</h1>
          <p className="mt-2 text-sm text-stone-600">{EVALUATIONS_LOCKED_MESSAGE}</p>
        </div>
      </PublicShell>
    );
  }
  const locked = !intern.supervisorEditable || intern.uploads.some((u) => u.form === "STUDENT_INTERN");

  if (locked || done) {
    return (
      <PublicShell>
        <ClearDraft storageKey={`ojt-supervisor-draft:${token}`} />
        <div className="card text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-700">✓</div>
          <h1 className="text-xl font-semibold">Thank you! Your evaluation of {student} has been submitted.</h1>
          <p className="mt-2 text-sm text-stone-600">
            The internship adviser can now see it in the system. The student will print the evaluation
            {ev?.signature ? " (already bearing your e-signature)" : " and bring it to you for signing"}.
          </p>
          {ev && (
            <a href={`/api/pdf/${intern.id}/student-intern?token=${token}`} target="_blank" className="btn-secondary mt-5">
              View a copy (PDF)
            </a>
          )}
          <p className="mt-4 text-xs text-stone-500">Need to change something? Contact the internship adviser, who can reopen this form.</p>
        </div>
      </PublicShell>
    );
  }

  const ratings = parseJson<(number | null)[]>(ev?.ratings, []);
  const skills = parseJson<string[]>(ev?.technicalSkills, []);
  const items = STUDENT_INTERN_GROUPS.flatMap((g) => g.items.map((item) => ({ ...item, group: g.title })));
  const evaluationDate = ev ? new Date(ev.evaluationDate).toISOString().slice(0, 10) : today();

  return (
    <PublicShell>
      <div className="mb-6">
        <p className="text-xs font-semibold tracking-widest text-brand uppercase">For the HTE Training Supervisor</p>
        <h1 className="mt-1 text-2xl font-semibold">Evaluation Instrument for Student-Intern</h1>
        <p className="mt-2 text-sm text-stone-600">
          Please evaluate the on-the-job training performance of the student below. Your answers are printed on the official PUP evaluation form.
        </p>
      </div>

      <div className="card mb-6 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <div className="text-xs text-stone-500">Intern’s name</div>
          <div className="font-medium">{student}</div>
        </div>
        <div>
          <div className="text-xs text-stone-500">Academic program / Section</div>
          <div className="font-medium">
            {intern.section.program} · {intern.section.name}
          </div>
        </div>
        <div>
          <div className="text-xs text-stone-500">Host Training Establishment</div>
          <div className="font-medium">{intern.hte?.name ?? "—"}</div>
        </div>
        <div>
          <div className="text-xs text-stone-500">Term</div>
          <div className="font-medium">
            {intern.section.schoolTerm}, AY {intern.section.academicYear}
          </div>
        </div>
      </div>

      <ActionForm action={submitStudentInternEval.bind(null, token)} className="space-y-6">
        <div className="card space-y-3">
          <h2 className="font-semibold">Evaluator</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Your name</label>
              <input name="evaluatorName" className="input" defaultValue={ev?.evaluatorName ?? intern.supervisorName ?? ""} required />
            </div>
            <div>
              <label className="label">Position / Designation</label>
              <input name="evaluatorPosition" className="input" defaultValue={ev?.evaluatorPosition ?? intern.supervisorPosition ?? ""} required />
            </div>
            <div>
              <label className="label">E-mail address</label>
              <input name="evaluatorEmail" type="email" className="input" defaultValue={ev?.evaluatorEmail ?? intern.supervisorEmail ?? ""} required />
            </div>
            <div>
              <label className="label">Date of evaluation</label>
              <input name="evaluationDate" type="date" className="input" defaultValue={evaluationDate} required />
            </div>
          </div>
          <div>
            <label className="label">Intern’s job description</label>
            <textarea name="jobDescription" rows={3} className="input" defaultValue={ev?.jobDescription ?? intern.jobDescription ?? ""} />
          </div>
        </div>

        <div className="card space-y-4">
          <div>
            <h2 className="font-semibold">Ratings</h2>
            <p className="text-sm text-stone-600">
              Give a rating up to the maximum for each criterion (for example, 8 out of 10%). Half points such as 4.5 are allowed.
            </p>
          </div>
          <WeightedRatings items={items} initial={ratings} skills={skills} />
        </div>

        <div className="card space-y-3">
          <label className="label" htmlFor="recommendation">
            Further recommendation for the student-intern’s growth
          </label>
          <textarea id="recommendation" name="recommendation" rows={4} className="input" defaultValue={ev?.recommendation ?? ""} />
        </div>

        <div className="card space-y-3">
          <h2 className="font-semibold">Evaluator’s signature (optional)</h2>
          <p className="text-sm text-stone-600">Sign with your mouse or finger to place your signature on the printed form.</p>
          <SignaturePad name="signature" initial={ev?.signature} />
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn-primary px-6 py-2.5">Submit evaluation</button>
            <span className="text-xs text-stone-500">After submitting, the form is locked. The adviser can reopen it if you need changes.</span>
          </div>
          <FormDraft storageKey={`ojt-supervisor-draft:${token}`} exclude={["signature"]} />
        </div>
      </ActionForm>
    </PublicShell>
  );
}
