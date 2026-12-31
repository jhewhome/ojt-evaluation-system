import Link from "next/link";
import { requireAdviser } from "@/lib/auth";
import { ensureAlertsFromAt, loadAdviserSubmissions, type SubmissionGroup } from "@/lib/activity";
import { PageHeader, Pill } from "@/components/ui";

const FILTERS: { id: "all" | SubmissionGroup; label: string }[] = [
  { id: "all", label: "All submissions" },
  { id: "eval", label: "Evaluations" },
  { id: "signed", label: "Signed copies" },
  { id: "hte", label: "HTE / documents" },
];

function when(d: Date) {
  return d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export default async function SubmissionsPage({ searchParams }: PageProps<"/adviser/submissions">) {
  const user = await requireAdviser();
  const { show } = await searchParams;
  const filter = FILTERS.some((item) => item.id === show) ? (show as "all" | SubmissionGroup) : "all";
  const alertsFromAt = await ensureAlertsFromAt(user.id, user.alertsFromAt);
  const submissions = await loadAdviserSubmissions(user.id, alertsFromAt);
  const visible = filter === "all" ? submissions : submissions.filter((row) => row.group === filter);
  const newCount = submissions.filter((row) => row.isNew).length;

  return (
    <>
      <PageHeader
        back={{ href: "/adviser", label: "Sections" }}
        title="Student Submissions"
        subtitle="Each item names the exact evaluation, signed copy, Certificate of Enrollment, or HTE update. New items stay marked until you open the student’s page."
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((item) => {
          const count = item.id === "all" ? submissions.length : submissions.filter((row) => row.group === item.id).length;
          const active = filter === item.id;
          return (
            <Link
              key={item.id}
              href={item.id === "all" ? "/adviser/submissions" : `/adviser/submissions?show=${item.id}`}
              className={`rounded-full px-3 py-1.5 text-sm ${
                active ? "bg-brand text-white" : "border border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              {item.label} ({count})
            </Link>
          );
        })}
      </div>

      {newCount > 0 && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {newCount} new submission{newCount === 1 ? "" : "s"} waiting. Open the student’s page to mark them as seen.
        </div>
      )}

      {visible.length === 0 ? (
        <div className="card text-sm text-stone-600">
          {filter === "eval"
            ? "No evaluations submitted yet."
            : filter === "signed"
              ? "No signed copies uploaded yet."
              : filter === "hte"
                ? "No HTE or MOA updates yet."
                : "No student submissions yet."}
        </div>
      ) : (
        <div className="card divide-y divide-stone-100 p-0">
          {visible.map((row) => (
            <Link
              key={row.id}
              href={row.href}
              className={`block px-5 py-4 transition hover:bg-stone-50 ${row.isNew ? "bg-amber-50/40" : ""}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-stone-900">{row.studentName}</span>
                  <span className="text-xs text-stone-500">
                    {row.studentNumber} · {row.sectionName}
                  </span>
                  {row.isNew && <Pill tone="amber">New</Pill>}
                  {row.signedCopy === true && <Pill tone="emerald">Signed copy uploaded</Pill>}
                  {row.signedCopy === false && <Pill>No signed copy yet</Pill>}
                </div>
                <span className="text-xs text-stone-500">{when(row.at)}</span>
              </div>
              <p className="mt-1 text-sm font-medium text-stone-800">{row.title}</p>
              <p className="mt-0.5 text-sm text-stone-600">{row.detail}</p>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
