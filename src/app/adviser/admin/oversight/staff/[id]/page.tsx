import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOversight } from "@/lib/auth";
import { loadOversightStaff } from "@/lib/oversight";
import { processLogHref } from "@/lib/process-log";
import { PageHeader, Pill } from "@/components/ui";

function when(d: Date | null) {
  if (!d) return "No login recorded yet";
  return d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

function roleTone(label: string): "amber" | "emerald" | "stone" {
  if (label === "Coordinator") return "amber";
  if (label === "Admin") return "emerald";
  return "stone";
}

export default async function OversightStaffPage({ params }: PageProps<"/adviser/admin/oversight/staff/[id]">) {
  await requireOversight();
  const { id } = await params;
  const staff = await loadOversightStaff(id);
  if (!staff) notFound();

  return (
    <>
      <PageHeader
        back={{ href: "/adviser/admin/oversight", label: "Oversight" }}
        title={staff.fullName}
        subtitle={`${staff.roleLabel} account. Review the sections they handle, student counts, and class follow-up.`}
        actions={
          <Link href={processLogHref(1, { adviser: staff.username })} className="btn-secondary">
            Process log
          </Link>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">Account</div>
          <div className="mt-1">
            <Pill tone={roleTone(staff.roleLabel)}>{staff.roleLabel}</Pill>
          </div>
          <div className="mt-2 text-sm text-stone-700">{staff.username}</div>
          {staff.mustChangePassword && <div className="text-xs text-amber-700">Must set password on next login</div>}
        </div>
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">Sections</div>
          <div className="mt-1 text-xl font-semibold">{staff.counts.activeSections}</div>
          <div className="text-xs text-stone-500">{staff.counts.archivedSections} archived</div>
        </div>
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">Students</div>
          <div className="mt-1 text-xl font-semibold">{staff.counts.students}</div>
          <div className="text-xs text-stone-500">
            {staff.counts.notStarted} not started · {staff.counts.ongoing} on-going · {staff.counts.completed} completed
          </div>
        </div>
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">Need follow-up</div>
          <div className="mt-1 text-xl font-semibold text-amber-800">{staff.counts.backlog}</div>
          <div className="text-xs text-stone-500">
            {staff.counts.missingCoc} COC · {staff.counts.missingHte} HTE · {staff.counts.evalsOpen} evaluations
          </div>
        </div>
      </div>

      <div className="card mb-6 text-sm text-stone-600">
        Last login: <span className="font-medium text-stone-800">{when(staff.lastLoginAt)}</span>
        <span className="mx-2">·</span>
        Account created: <span className="font-medium text-stone-800">{when(staff.createdAt)}</span>
      </div>

      <div className="card overflow-x-auto p-0">
        <div className="border-b border-stone-200 px-4 py-3">
          <h2 className="font-semibold">Sections handled ({staff.sections.length})</h2>
        </div>
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3 font-medium">Section</th>
              <th className="px-4 py-3 font-medium">Term</th>
              <th className="px-4 py-3 font-medium">Students</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Follow-up</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {staff.sections.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-stone-500">
                  This account does not handle a section yet.
                </td>
              </tr>
            )}
            {staff.sections.map((section) => (
              <tr key={section.id} className="hover:bg-stone-50">
                <td className="px-4 py-3">
                  <Link href={`/adviser/admin/oversight/sections/${section.id}`} className="font-medium link">
                    {section.name}
                  </Link>
                  <div className="text-xs text-stone-500">{section.program}</div>
                  {section.archived && <Pill>Archived</Pill>}
                </td>
                <td className="px-4 py-3">
                  {section.schoolTerm}
                  <div className="text-xs text-stone-500">AY {section.academicYear}</div>
                </td>
                <td className="px-4 py-3">
                  {section.counts.students}
                  <div className="text-xs text-stone-500">{section.counts.cleared} cleared</div>
                </td>
                <td className="px-4 py-3 text-xs text-stone-600">
                  {section.counts.notStarted} not started · {section.counts.ongoing} on-going · {section.counts.completed} completed
                </td>
                <td className="px-4 py-3 font-medium text-amber-800">{section.counts.backlog}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
