import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdviser } from "@/lib/auth";
import { fullName, internInclude } from "@/lib/data";
import {
  AGREE_SCALE,
  COMPLIANCE_SCALE,
  FORM_LABELS,
  FORM_SLUGS,
  HTE_ITEMS,
  STUDENT_INTERN_GROUPS,
  TRAINING_SUPERVISOR_SECTIONS,
  parseJson,
} from "@/lib/forms";
import {
  adviserSaveHteEval,
  adviserSaveStudentInternEval,
  adviserSaveSupervisorEval,
} from "@/app/actions/adviser";
import { ActionForm } from "@/components/action-form";
import { WeightedRatings } from "@/components/client-widgets";
import { ScaleLegend, ScaleTable } from "@/components/scale-table";
import { PageHeader } from "@/components/ui";

export default async function AdviserEnterEvaluationPage({
  params,
}: PageProps<"/adviser/interns/[id]/enter/[form]">) {
  const user = await requireAdviser();
  const { id, form: slug } = await params;
  const formKey = FORM_SLUGS[slug];
  if (!formKey) notFound();

  const intern = await db.intern.findUnique({ where: { id }, include: internInclude });
  if (!intern || intern.section.ownerId !== user.id) notFound();

  const student = fullName(intern.user);

  return (
    <>
      <PageHeader
        back={{ href: `/adviser/interns/${intern.id}`, label: student }}
        title={FORM_LABELS[formKey]}
        subtitle={`Manual entry by adviser · ${student} (${intern.section.name})`}
      />

      {formKey === "STUDENT_INTERN" && (() => {
        const ev = intern.studentInternEval;
        const ratings = parseJson<(number | null)[]>(ev?.ratings, []);
        const skills = parseJson<string[]>(ev?.technicalSkills, []);
        const evalDate = (ev?.evaluationDate ?? new Date()).toISOString().slice(0, 10);
        return (
          <ActionForm action={adviserSaveStudentInternEval.bind(null, intern.id)} className="space-y-6">
            <div className="card space-y-4">
              <h2 className="font-semibold">Evaluator</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">Evaluator&apos;s name</label>
                  <input name="evaluatorName" defaultValue={ev?.evaluatorName ?? intern.supervisorName ?? ""} className="input" required />
                </div>
                <div>
                  <label className="label">Position / Designation</label>
                  <input name="evaluatorPosition" defaultValue={ev?.evaluatorPosition ?? intern.supervisorPosition ?? ""} className="input" required />
                </div>
                <div>
                  <label className="label">E-mail address</label>
                  <input name="evaluatorEmail" type="email" defaultValue={ev?.evaluatorEmail ?? intern.supervisorEmail ?? ""} className="input" required />
                </div>
                <div>
                  <label className="label">Date of evaluation</label>
                  <input name="evaluationDate" type="date" defaultValue={evalDate} className="input" required />
                </div>
              </div>
              <div>
                <label className="label">Intern&apos;s job description</label>
                <textarea name="jobDescription" rows={2} defaultValue={ev?.jobDescription ?? intern.jobDescription ?? ""} className="input" />
              </div>
            </div>

            <div className="card space-y-4">
              <h2 className="font-semibold">Ratings</h2>
              <WeightedRatings
                items={STUDENT_INTERN_GROUPS.flatMap((g) => g.items.map((item) => ({ ...item, group: g.title })))}
                initial={ratings}
                skills={skills}
              />
            </div>

            <div className="card">
              <label className="label">Further recommendation for the student-intern&apos;s growth</label>
              <textarea name="recommendation" rows={4} defaultValue={ev?.recommendation ?? ""} className="input" />
            </div>

            <button className="btn-primary">Save evaluation</button>
          </ActionForm>
        );
      })()}

      {formKey === "TRAINING_SUPERVISOR" && (() => {
        const ev = intern.supervisorEval;
        const ratings = parseJson<number[]>(ev?.ratings, []);
        const remarks = parseJson<string[]>(ev?.remarks, []);
        return (
          <ActionForm action={adviserSaveSupervisorEval.bind(null, intern.id)} className="space-y-5">
            <ScaleLegend scale={AGREE_SCALE} />
            <ScaleTable sections={TRAINING_SUPERVISOR_SECTIONS} scale={AGREE_SCALE} ratings={ratings} remarks={remarks} />
            <div className="card space-y-4">
              <div className="max-w-xs">
                <label className="label">Date of evaluation</label>
                <input
                  name="evaluationDate"
                  type="date"
                  defaultValue={(ev?.evaluationDate ?? new Date()).toISOString().slice(0, 10)}
                  className="input"
                  required
                />
              </div>
              <div>
                <label className="label">Comment/s</label>
                <textarea name="comments" rows={4} defaultValue={ev?.comments ?? ""} className="input" />
              </div>
            </div>
            <button className="btn-primary">Save evaluation</button>
          </ActionForm>
        );
      })()}

      {formKey === "HTE" && (() => {
        const ev = intern.hteEval;
        const ratings = parseJson<number[]>(ev?.ratings, []);
        const remarks = parseJson<string[]>(ev?.remarks, []);
        return (
          <ActionForm action={adviserSaveHteEval.bind(null, intern.id)} className="space-y-5">
            <div className="card space-y-4">
              <h2 className="font-semibold">Host Training Establishment Details</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label">Name of Host Training Establishment (HTE)</label>
                  <input name="hteName" className="input" defaultValue={intern.hte?.name ?? ""} required />
                </div>
                <div>
                  <label className="label">Nature of Business</label>
                  <input name="hteNatureOfBusiness" className="input" defaultValue={intern.hte?.natureOfBusiness ?? ""} />
                </div>
              </div>
              <div>
                <label className="label">Address of HTE</label>
                <input name="hteAddress" className="input" defaultValue={intern.hte?.address ?? ""} />
              </div>
            </div>
            <ScaleLegend scale={COMPLIANCE_SCALE} />
            <ScaleTable
              sections={[{ title: "Performance Indicators", items: HTE_ITEMS }]}
              scale={COMPLIANCE_SCALE}
              ratings={ratings}
              remarks={remarks}
            />
            <div className="card space-y-4">
              <div>
                <label className="label">Strength/s</label>
                <textarea name="strengths" rows={3} defaultValue={ev?.strengths ?? ""} className="input" />
              </div>
              <div>
                <label className="label">Area/s Needing Improvement</label>
                <textarea name="improvements" rows={3} defaultValue={ev?.improvements ?? ""} className="input" />
              </div>
              <div>
                <label className="label">Recommendation/s</label>
                <textarea name="recommendations" rows={3} defaultValue={ev?.recommendations ?? ""} className="input" />
              </div>
            </div>
            <button className="btn-primary">Save evaluation</button>
          </ActionForm>
        );
      })()}
    </>
  );
}
