import Link from "next/link";
import { requireOversight } from "@/lib/auth";
import {
  OVERSIGHT_BACKLOGS,
  OVERSIGHT_BACKLOG_LABELS,
  isOversightBacklog,
  loadOversight,
  oversightHref,
  type OversightFilters,
} from "@/lib/oversight";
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

export default async function OversightPage({ searchParams }: PageProps<"/adviser/admin/oversight">) {
  await requireOversight();
  const sp = await searchParams;
  const staffIds = new Set<string>();
  const filters: OversightFilters = {
    staff: typeof sp.staff === "string" ? sp.staff : "",
    year: typeof sp.year === "string" ? sp.year : "",
    backlog: typeof sp.backlog === "string" && isOversightBacklog(sp.backlog) ? sp.backlog : "",
    q: typeof sp.q === "string" ? sp.q.trim() : "",
  };
  const data = await loadOversight(filters);
  for (const person of data.staff) staffIds.add(person.id);
  if (filters.staff && !staffIds.has(filters.staff)) filters.staff = "";
  if (filters.year && !data.years.includes(filters.year)) filters.year = "";

  return (
    <>
      <PageHeader
        back={{ href: "/adviser/admin", label: "Admin" }}
        title="Oversight"
        subtitle="Coordinator and admin view of every OJT staff account, the sections they handle, student counts, and class backlogs. Advisers still manage only their own classes."
        actions={
          <Link href="/adviser/admin/logs" className="btn-secondary">
            Process log
          </Link>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">Staff</div>
          <div className="mt-1 text-xl font-semibold">{data.staffCount}</div>
          <div className="text-xs text-stone-500">
            {data.coordinatorCount} coordinator · {data.adminCount} admin · {data.adviserCount} adviser
          </div>
        </div>
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">Sections</div>
          <div className="mt-1 text-xl font-semibold">{data.totals.activeSections}</div>
          <div className="text-xs text-stone-500">{data.totals.archivedSections} archived</div>
        </div>
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">Students</div>
          <div className="mt-1 text-xl font-semibold">{data.totals.students}</div>
          <div className="text-xs text-stone-500">
            {data.totals.ongoing} on-going · {data.totals.completed} completed
          </div>
        </div>
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">Need follow-up</div>
          <div className="mt-1 text-xl font-semibold text-amber-800">{data.totals.backlog}</div>
          <div className="text-xs text-stone-500">
            {data.totals.missingCoc} missing COC · {data.totals.missingHte} HTE not confirmed
          </div>
        </div>
      </div>

      <form method="get" className="card mb-6 grid gap-3 md:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="label" htmlFor="q">
            Search
          </label>
          <input id="q" name="q" className="input" placeholder="Staff, section, or program" defaultValue={filters.q} />
        </div>
        <div>
          <label className="label" htmlFor="staff">
            Staff account
          </label>
          <select id="staff" name="staff" className="input" defaultValue={filters.staff}>
            <option value="">All staff</option>
            {data.staff.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name} · {person.roleLabel}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="year">
            Academic year
          </label>
          <select id="year" name="year" className="input" defaultValue={filters.year}>
            <option value="">All years</option>
            {data.years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="backlog">
            Backlog
          </label>
          <select id="backlog" name="backlog" className="input" defaultValue={filters.backlog}>
            <option value="">All sections</option>
            {OVERSIGHT_BACKLOGS.map((key) => (
              <option key={key} value={key}>
                {OVERSIGHT_BACKLOG_LABELS[key]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end gap-2">
          <button className="btn-primary">Filter</button>
          <Link href="/adviser/admin/oversight" className="btn-secondary">
            Clear
          </Link>
        </div>
      </form>

      <div className="card mb-6 overflow-x-auto p-0">
        <div className="border-b border-stone-200 px-4 py-3">
          <h2 className="font-semibold">Staff accounts ({data.visibleStaff.length})</h2>
          <p className="text-sm text-stone-600">Coordinators oversee the program. Admins can manage accounts. Advisers handle their own sections.</p>
        </div>
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3 font-medium">Staff</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Sections</th>
              <th className="px-4 py-3 font-medium">Students</th>
              <th className="px-4 py-3 font-medium">Follow-up</th>
              <th className="px-4 py-3 font-medium">Last login</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {data.visibleStaff.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-stone-500">
                  No staff accounts match this filter.
                </td>
              </tr>
            )}
            {data.visibleStaff.map((person) => (
              <tr key={person.id} className="hover:bg-stone-50">
                <td className="px-4 py-3">
                  <Link href={`/adviser/admin/oversight/staff/${person.id}`} className="font-medium link">
                    {person.name}
                  </Link>
                  <div className="text-xs text-stone-500">{person.username}</div>
                </td>
                <td className="px-4 py-3">
                  <Pill tone={roleTone(person.roleLabel)}>{person.roleLabel}</Pill>
                  {person.mustChangePassword && <div className="mt-1 text-xs text-amber-700">Must set password</div>}
                </td>
                <td className="px-4 py-3">
                  {person.counts.activeSections}
                  {person.counts.archivedSections > 0 && (
                    <span className="text-xs text-stone-500"> + {person.counts.archivedSections} archived</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {person.counts.students}
                  <div className="text-xs text-stone-500">
                    {person.counts.notStarted} not started · {person.counts.ongoing} on-going
                  </div>
                </td>
                <td className="px-4 py-3">
                  {person.counts.backlog > 0 ? (
                    <span className="font-medium text-amber-800">{person.counts.backlog}</span>
                  ) : (
                    <span className="text-stone-500">0</span>
                  )}
                  <div className="text-xs text-stone-500">
                    {person.counts.missingCoc} COC · {person.counts.missingHte} HTE · {person.counts.missingSigned} signed
                  </div>
                </td>
                <td className="px-4 py-3 text-xs text-stone-600">{when(person.lastLoginAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card overflow-x-auto p-0">
        <div className="border-b border-stone-200 px-4 py-3">
          <h2 className="font-semibold">Sections ({data.visibleSections.length})</h2>
          <p className="text-sm text-stone-600">Open a section to review student status without changing the adviser’s class records.</p>
        </div>
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3 font-medium">Section</th>
              <th className="px-4 py-3 font-medium">Handled by</th>
              <th className="px-4 py-3 font-medium">Term</th>
              <th className="px-4 py-3 font-medium">Students</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Follow-up</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {data.visibleSections.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-stone-500">
                  No sections match this filter.
                </td>
              </tr>
            )}
            {data.visibleSections.map((section) => (
              <tr key={section.id} className="hover:bg-stone-50">
                <td className="px-4 py-3">
                  <Link href={`/adviser/admin/oversight/sections/${section.id}`} className="font-medium link">
                    {section.name}
                  </Link>
                  <div className="text-xs text-stone-500">{section.program}</div>
                  {section.archived && <Pill>Archived</Pill>}
                </td>
                <td className="px-4 py-3">
                  <Link href={`/adviser/admin/oversight/staff/${section.ownerId}`} className="link">
                    {section.ownerName}
                  </Link>
                  <div className="text-xs text-stone-500">{section.ownerRoleLabel}</div>
                </td>
                <td className="px-4 py-3 text-stone-700">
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
                <td className="px-4 py-3">
                  {section.counts.backlog > 0 ? (
                    <span className="font-medium text-amber-800">{section.counts.backlog}</span>
                  ) : (
                    <span className="text-stone-500">0</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(filters.staff || filters.year || filters.backlog || filters.q) && (
        <p className="mt-3 text-xs text-stone-500">
          Filtered view.{" "}
          <Link href={oversightHref()} className="link">
            Show all staff and sections
          </Link>
        </p>
      )}
    </>
  );
}
