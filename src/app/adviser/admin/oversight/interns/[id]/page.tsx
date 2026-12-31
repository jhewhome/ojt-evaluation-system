import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOversight } from "@/lib/auth";
import {
  formStatus,
  internEvaluationsReady,
  internNeedsCoc,
  internNeedsHteConfirm,
  internOjtStatusLabel,
  internOjtStatusTone,
  isCleared,
  listName,
} from "@/lib/data";
import { FORM_LABELS, type FormKey } from "@/lib/forms";
import { internBacklogLabels, loadOversightIntern } from "@/lib/oversight";
import { PageHeader, Pill, StatusBadge } from "@/components/ui";

const FORMS: FormKey[] = ["STUDENT_INTERN", "TRAINING_SUPERVISOR", "HTE"];

function when(d: Date | null | undefined) {
  if (!d) return "—";
  return d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export default async function OversightInternPage({ params }: PageProps<"/adviser/admin/oversight/interns/[id]">) {
  const me = await requireOversight();
  const { id } = await params;
  const intern = await loadOversightIntern(id);
  if (!intern) notFound();
  const labels = internBacklogLabels({
    ...intern,
    user: intern.user,
    hte: intern.hte ? { name: intern.hte.name } : null,
  });
  const ownsSection = intern.section.ownerId === me.id;

  return (
    <>
      <PageHeader
        back={{ href: `/adviser/admin/oversight/sections/${intern.sectionId}`, label: intern.section.name }}
        title={listName(intern.user)}
        subtitle={
          <div className="space-y-1">
            <div>
              {intern.user.username} · {intern.section.program}
            </div>
            <div>
              Handled by{" "}
              <Link href={`/adviser/admin/oversight/staff/${intern.section.owner.id}`} className="link">
                {listName(intern.section.owner)}
              </Link>
            </div>
            <div>View only. Opening this page does not mark the adviser’s messages or alerts as seen.</div>
          </div>
        }
        actions={
          ownsSection ? (
            <Link href={`/adviser/interns/${intern.id}`} className="btn-secondary">
              Open as adviser
            </Link>
          ) : undefined
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">OJT status</div>
          <div className="mt-2">
            <Pill tone={internOjtStatusTone(intern.status)}>{internOjtStatusLabel(intern.status)}</Pill>
          </div>
        </div>
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">Certificate of Enrollment</div>
          <div className="mt-2 text-sm font-medium text-stone-800">{intern.cocStoredName ? "Uploaded" : internNeedsCoc(intern) ? "Missing" : "Not required"}</div>
          <div className="text-xs text-stone-500">{when(intern.cocUploadedAt)}</div>
        </div>
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">HTE</div>
          <div className="mt-2 text-sm font-medium text-stone-800">
            {intern.hte?.name ?? (intern.hteNotPlacedYet ? "Not yet placed" : "No HTE yet")}
          </div>
          <div className="text-xs text-stone-500">
            {internNeedsHteConfirm(intern) ? "Confirmation still needed" : intern.hteMoaConfirmedAt ? `Confirmed ${when(intern.hteMoaConfirmedAt)}` : "—"}
          </div>
        </div>
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">Clearance</div>
          <div className="mt-2 text-sm font-medium text-stone-800">{isCleared(intern) ? "Cleared" : "Not yet cleared"}</div>
          <div className="text-xs text-stone-500">
            {internEvaluationsReady(intern) ? "Evaluations are open" : "Evaluations still locked"}
          </div>
        </div>
      </div>

      <div className="mb-6 card">
        <h2 className="font-semibold">Follow-up</h2>
        <p className="mt-1 text-sm text-stone-600">{labels.length > 0 ? labels.join(" · ") : "No current backlog on this student."}</p>
        {intern.user.mustChangePassword && <p className="mt-2 text-sm text-amber-800">This student has not set their own password yet.</p>}
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3 font-medium">Evaluation</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {FORMS.map((form) => (
              <tr key={form}>
                <td className="px-4 py-3 font-medium text-stone-800">{FORM_LABELS[form]}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={formStatus(intern, form)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
