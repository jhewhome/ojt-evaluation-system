import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOversight } from "@/lib/auth";
import { formStatus, internOjtStatusLabel, internOjtStatusTone, isCleared, listName } from "@/lib/data";
import { FORM_SHORT, type FormKey } from "@/lib/forms";
import { internBacklogLabels, loadOversightSection } from "@/lib/oversight";
import { PageHeader, Pill, StatusBadge } from "@/components/ui";

const FORMS: FormKey[] = ["STUDENT_INTERN", "TRAINING_SUPERVISOR", "HTE"];

export default async function OversightSectionPage({ params }: PageProps<"/adviser/admin/oversight/sections/[id]">) {
  const me = await requireOversight();
  const { id } = await params;
  const data = await loadOversightSection(id);
  if (!data) notFound();
  const { section, owner, interns, counts } = data;
  const ownsSection = owner.id === me.id;

  return (
    <>
      <PageHeader
        back={{ href: "/adviser/admin/oversight", label: "Oversight" }}
        title={section.name}
        subtitle={
          <div className="space-y-1">
            <div className="font-medium text-stone-800">{section.program}</div>
            <div>
              {section.schoolTerm}, AY {section.academicYear} · handled by{" "}
              <Link href={`/adviser/admin/oversight/staff/${owner.id}`} className="link">
                {listName(owner)}
              </Link>
            </div>
            <div>View only. The owning adviser manages enrollment, grades, and class actions.</div>
          </div>
        }
        actions={
          ownsSection ? (
            <Link href={`/adviser/sections/${section.id}`} className="btn-secondary">
              Open as adviser
            </Link>
          ) : undefined
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">Students</div>
          <div className="mt-1 text-xl font-semibold">{counts.students}</div>
          <div className="text-xs text-stone-500">{counts.cleared} cleared</div>
        </div>
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">OJT status</div>
          <div className="mt-1 text-sm text-stone-700">
            {counts.notStarted} not started · {counts.ongoing} on-going
          </div>
          <div className="text-xs text-stone-500">
            {counts.completed} completed · {counts.dropped} dropped
          </div>
        </div>
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">Need follow-up</div>
          <div className="mt-1 text-xl font-semibold text-amber-800">{counts.backlog}</div>
        </div>
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">Class</div>
          <div className="mt-2">{section.archived ? <Pill>Archived</Pill> : <Pill tone="emerald">Active</Pill>}</div>
        </div>
      </div>

      <div className="card overflow-x-auto p-0">
        <p className="px-3 pt-3 text-xs text-stone-500 md:hidden">Swipe sideways to see every column.</p>
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3 font-medium">Student</th>
              <th className="px-4 py-3 font-medium">OJT status</th>
              <th className="px-4 py-3 font-medium">HTE</th>
              {FORMS.map((form) => (
                <th key={form} className="px-4 py-3 font-medium">
                  {FORM_SHORT[form]}
                </th>
              ))}
              <th className="px-4 py-3 font-medium">Follow-up</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {interns.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-stone-500">
                  No students in this section.
                </td>
              </tr>
            )}
            {interns.map((intern) => {
              const labels = internBacklogLabels({
                ...intern,
                user: intern.user,
                hte: intern.hte ? { name: intern.hte.name } : null,
              });
              return (
                <tr key={intern.id} className="hover:bg-stone-50">
                  <td className="px-4 py-3">
                    <Link href={`/adviser/admin/oversight/interns/${intern.id}`} className="font-medium link">
                      {listName(intern.user)}
                    </Link>
                    <div className="text-xs text-stone-500">{intern.user.username}</div>
                  </td>
                  <td className="px-4 py-3">
                    <Pill tone={internOjtStatusTone(intern.status)}>{internOjtStatusLabel(intern.status)}</Pill>
                    {isCleared(intern) && <div className="mt-1 text-xs text-emerald-700">Cleared</div>}
                  </td>
                  <td className="px-4 py-3 text-stone-700">{intern.hte?.name ?? (intern.hteNotPlacedYet ? "Not yet placed" : "No HTE yet")}</td>
                  {FORMS.map((form) => (
                    <td key={form} className="px-4 py-3">
                      <StatusBadge status={formStatus(intern, form)} />
                    </td>
                  ))}
                  <td className="px-4 py-3 text-xs text-stone-600">{labels.length > 0 ? labels.join(" · ") : "None"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
