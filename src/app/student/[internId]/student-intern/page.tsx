import { redirect } from "next/navigation";
import { getMyIntern } from "@/lib/student-access";
import { STUDENT_INTERN_GROUPS, parseJson } from "@/lib/forms";
import { submitStudentInternEvalByStudent } from "@/app/actions/student";
import { ActionForm } from "@/components/action-form";
import { WeightedRatings } from "@/components/client-widgets";
import { PageHeader } from "@/components/ui";

export default async function StudentEncodeInternEvalPage({
  params,
}: PageProps<"/student/[internId]/student-intern">) {
  const { internId } = await params;
  const intern = await getMyIntern(internId);
  if (!intern.section.allowStudentSelfEncode || intern.uploads.some((u) => u.form === "STUDENT_INTERN")) {
    redirect("/student");
  }

  const ev = intern.studentInternEval;
  const ratings = parseJson<(number | null)[]>(ev?.ratings, []);
  const skills = parseJson<string[]>(ev?.technicalSkills, []);
  const evalDate = (ev?.evaluationDate ?? new Date()).toISOString().slice(0, 10);
  const items = STUDENT_INTERN_GROUPS.flatMap((g) => g.items.map((item) => ({ ...item, group: g.title })));

  return (
    <>
      <PageHeader
        back={{ href: "/student", label: "My evaluations" }}
        title="Evaluation Instrument for Student-Intern"
        subtitle="Copy the exact ratings and comments from your signed evaluation in your OJT portfolio."
      />
      <ActionForm action={submitStudentInternEvalByStudent.bind(null, intern.id)} className="space-y-6">
        <div className="card space-y-4">
          <h2 className="font-semibold">Evaluator (your training supervisor)</h2>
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
          <WeightedRatings items={items} initial={ratings} skills={skills} />
        </div>

        <div className="card">
          <label className="label">Further recommendation for the student-intern&apos;s growth</label>
          <textarea name="recommendation" rows={4} defaultValue={ev?.recommendation ?? ""} className="input" />
        </div>

        <button className="btn-primary px-6 py-2.5">Save evaluation</button>
      </ActionForm>
    </>
  );
}
