import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { listName } from "@/lib/data";
import {
  PROCESS_LOG_CATEGORIES,
  PROCESS_LOG_CATEGORY_LABELS,
  isProcessLogCategory,
  loadProcessLogs,
  processLogActionLabel,
  processLogHref,
  processLogRoleLabel,
  type ProcessLogFilters,
} from "@/lib/process-log";
import { PageHeader, Pill } from "@/components/ui";

const PAGE_SIZE = 50;

function when(d: Date) {
  return d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export default async function ProcessLogPage({ searchParams }: PageProps<"/adviser/admin/logs">) {
  await requireAdmin();
  const sp = await searchParams;
  const advisers = await db.user.findMany({
    where: { role: "ADVISER" },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    select: { username: true, firstName: true, middleName: true, lastName: true },
  });
  const adviserUsernames = new Set(advisers.map((adviser) => adviser.username));
  const filters: ProcessLogFilters = {
    from: typeof sp.from === "string" ? sp.from : "",
    to: typeof sp.to === "string" ? sp.to : "",
    category: typeof sp.category === "string" && isProcessLogCategory(sp.category) ? sp.category : "",
    actor: typeof sp.actor === "string" ? sp.actor.trim() : "",
    adviser: typeof sp.adviser === "string" && adviserUsernames.has(sp.adviser) ? sp.adviser : "",
    q: typeof sp.q === "string" ? sp.q.trim() : "",
  };
  const rawPage = typeof sp.page === "string" ? parseInt(sp.page, 10) : 1;
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const { total, rows } = await loadProcessLogs(filters, page, PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = currentPage === page ? rows : (await loadProcessLogs(filters, currentPage, PAGE_SIZE)).rows;
  const start = total === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;

  return (
    <>
      <PageHeader
        back={{ href: "/adviser/admin", label: "Admin" }}
        title="Process log"
        subtitle="Admin-only history across every OJT adviser. Each row names the adviser who owns the section, even when a student or supervisor did the action. Student work stays on the Submissions page."
      />

      <form method="get" className="card mb-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label" htmlFor="from">
            From
          </label>
          <input id="from" name="from" type="date" className="input" defaultValue={filters.from} />
        </div>
        <div>
          <label className="label" htmlFor="to">
            To
          </label>
          <input id="to" name="to" type="date" className="input" defaultValue={filters.to} />
        </div>
        <div>
          <label className="label" htmlFor="category">
            Action type
          </label>
          <select id="category" name="category" className="input" defaultValue={filters.category}>
            <option value="">All types</option>
            {PROCESS_LOG_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {PROCESS_LOG_CATEGORY_LABELS[category]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="adviser">
            OJT adviser
          </label>
          <select id="adviser" name="adviser" className="input" defaultValue={filters.adviser}>
            <option value="">All advisers</option>
            {advisers.map((adviser) => (
              <option key={adviser.username} value={adviser.username}>
                {listName(adviser)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="actor">
            Actor
          </label>
          <input id="actor" name="actor" className="input" placeholder="Name or username" defaultValue={filters.actor} />
        </div>
        <div>
          <label className="label" htmlFor="q">
            Student or section
          </label>
          <input id="q" name="q" className="input" placeholder="Student number, section, or target" defaultValue={filters.q} />
        </div>
        <div className="flex items-end gap-2">
          <button className="btn-primary">Filter</button>
          <Link href="/adviser/admin/logs" className="btn-secondary">
            Clear
          </Link>
        </div>
      </form>

      <p className="mb-3 text-xs text-stone-600">
        {total === 0 ? "0 log entries" : `Showing ${start}–${Math.min(currentPage * PAGE_SIZE, total)} of ${total} log entr${total === 1 ? "y" : "ies"}`}
      </p>

      {visible.length === 0 ? (
        <div className="card text-sm text-stone-600">
          No process log entries yet. Login, account, enrollment, certificate, HTE, evaluation, grade, and delete actions will appear here.
        </div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-4 py-3 font-medium">Time</th>
                <th className="px-4 py-3 font-medium">Actor</th>
                <th className="px-4 py-3 font-medium">OJT adviser</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Target</th>
                <th className="px-4 py-3 font-medium">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {visible.map((row) => (
                <tr key={row.id} className={row.success ? "" : "bg-red-50/60"}>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-stone-500">{when(row.createdAt)}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-stone-900">{row.actorName}</div>
                    <div className="text-xs text-stone-500">
                      {row.actorUsername} · {processLogRoleLabel(row.actorRole)}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-stone-900">{row.adviserName ?? "—"}</div>
                    {row.adviserUsername && <div className="text-xs text-stone-500">{row.adviserUsername}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Pill tone={row.success ? "stone" : "red"}>{PROCESS_LOG_CATEGORY_LABELS[row.category as keyof typeof PROCESS_LOG_CATEGORY_LABELS] ?? row.category}</Pill>
                      <span className="font-medium text-stone-800">{processLogActionLabel(row.action)}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-stone-800">{row.targetLabel ?? "—"}</div>
                    {(row.studentNumber || row.sectionName) && (
                      <div className="text-xs text-stone-500">
                        {[row.studentNumber, row.sectionName].filter(Boolean).join(" · ")}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-stone-600">{row.detail ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between gap-2 text-sm">
          {currentPage > 1 ? (
            <Link href={processLogHref(currentPage - 1, filters)} className="btn-secondary btn-sm">
              ← Previous
            </Link>
          ) : (
            <span className="btn-secondary btn-sm cursor-not-allowed opacity-50">← Previous</span>
          )}
          <span className="text-xs text-stone-600">
            Page {currentPage} of {totalPages}
          </span>
          {currentPage < totalPages ? (
            <Link href={processLogHref(currentPage + 1, filters)} className="btn-secondary btn-sm">
              Next →
            </Link>
          ) : (
            <span className="btn-secondary btn-sm cursor-not-allowed opacity-50">Next →</span>
          )}
        </div>
      )}
    </>
  );
}
