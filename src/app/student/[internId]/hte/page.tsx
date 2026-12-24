import Link from "next/link";
import { redirect } from "next/navigation";
import { getMyIntern } from "@/lib/student-access";
import { COMPLIANCE_SCALE, HTE_ITEMS, parseJson } from "@/lib/forms";
import { submitHteEval } from "@/app/actions/student";
import { ActionForm } from "@/components/action-form";
import { ScaleLegend, ScaleTable } from "@/components/scale-table";
import { PageHeader } from "@/components/ui";

export default async function HteForm({ params }: PageProps<"/student/[internId]/hte">) {
  const { internId } = await params;
  const intern = await getMyIntern(internId);
  if (intern.uploads.some((u) => u.form === "HTE")) redirect("/student");
  const ev = intern.hteEval;

  return (
    <>
      <PageHeader
        back={{ href: "/student", label: "My evaluations" }}
        title="Evaluation Instrument for Host Training Establishment"
        subtitle={intern.hte ? `Evaluate ${intern.hte.name}.` : "Evaluate your host training establishment."}
      />
      <ActionForm action={submitHteEval.bind(null, intern.id)} className="space-y-6">
        <div className="card space-y-4">
          <h2 className="font-semibold">Host Training Establishment Details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="hteName">
                Name of Host Training Establishment (HTE)
              </label>
              <input id="hteName" name="hteName" className="input" defaultValue={intern.hte?.name ?? ""} required />
            </div>
            <div>
              <label className="label" htmlFor="hteNatureOfBusiness">
                Nature of Business
              </label>
              <input
                id="hteNatureOfBusiness"
                name="hteNatureOfBusiness"
                className="input"
                defaultValue={intern.hte?.natureOfBusiness ?? ""}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="hteAddress">
              Address of HTE
            </label>
            <input id="hteAddress" name="hteAddress" className="input" defaultValue={intern.hte?.address ?? ""} />
          </div>
        </div>
        <div className="card space-y-4">
          <ScaleLegend scale={COMPLIANCE_SCALE} />
          <ScaleTable
            sections={[{ title: "Performance Indicators", items: HTE_ITEMS }]}
            scale={COMPLIANCE_SCALE}
            ratings={parseJson<number[]>(ev?.ratings, [])}
            remarks={parseJson<string[]>(ev?.remarks, [])}
          />
        </div>
        <div className="card space-y-4">
          <div>
            <label className="label" htmlFor="strengths">
              Strength/s
            </label>
            <textarea id="strengths" name="strengths" rows={3} className="input" defaultValue={ev?.strengths ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="improvements">
              Area/s needing improvement
            </label>
            <textarea id="improvements" name="improvements" rows={3} className="input" defaultValue={ev?.improvements ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="recommendations">
              Recommendation/s
            </label>
            <textarea id="recommendations" name="recommendations" rows={3} className="input" defaultValue={ev?.recommendations ?? ""} />
          </div>
        </div>
        <button className="btn-primary px-6 py-2.5">Save evaluation</button>
      </ActionForm>
    </>
  );
}
