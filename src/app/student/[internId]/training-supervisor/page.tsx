import Link from "next/link";
import { redirect } from "next/navigation";
import { getMyIntern } from "@/lib/student-access";
import { AGREE_SCALE, TRAINING_SUPERVISOR_SECTIONS, parseJson } from "@/lib/forms";
import { submitSupervisorEval } from "@/app/actions/student";
import { ActionForm } from "@/components/action-form";
import { ScaleLegend, ScaleTable } from "@/components/scale-table";
import { PageHeader } from "@/components/ui";

export default async function TrainingSupervisorForm({ params }: PageProps<"/student/[internId]/training-supervisor">) {
  const { internId } = await params;
  const intern = await getMyIntern(internId);
  if (intern.uploads.some((u) => u.form === "TRAINING_SUPERVISOR")) redirect("/student");
  const ev = intern.supervisorEval;

  return (
    <>
      <PageHeader
        back={{ href: "/student", label: "My evaluations" }}
        title="Evaluation Instrument for Training Supervisor"
        subtitle={`Evaluate ${intern.supervisorName ?? "your training supervisor"}${intern.hte ? ` at ${intern.hte.name}` : ""}.`}
      />
      {!intern.hte && (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Your HTE details are missing. Complete them on{" "}
          <Link href="/student" className="underline">
            My evaluations
          </Link>{" "}
          so they appear on the printed form.
        </p>
      )}
      <ActionForm action={submitSupervisorEval.bind(null, intern.id)} className="space-y-6">
        <div className="card space-y-4">
          <ScaleLegend scale={AGREE_SCALE} />
          <ScaleTable
            sections={TRAINING_SUPERVISOR_SECTIONS}
            scale={AGREE_SCALE}
            ratings={parseJson<number[]>(ev?.ratings, [])}
            remarks={parseJson<string[]>(ev?.remarks, [])}
          />
        </div>
        <div className="card space-y-4">
          <div className="max-w-xs">
            <label className="label" htmlFor="evaluationDate">
              Date of evaluation
            </label>
            <input
              id="evaluationDate"
              name="evaluationDate"
              type="date"
              defaultValue={(ev?.evaluationDate ?? new Date()).toISOString().slice(0, 10)}
              className="input"
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="comments">
              Comment/s
            </label>
            <textarea id="comments" name="comments" rows={5} className="input" defaultValue={ev?.comments ?? ""} />
          </div>
        </div>
        <button className="btn-primary px-6 py-2.5">Save evaluation</button>
      </ActionForm>
    </>
  );
}
