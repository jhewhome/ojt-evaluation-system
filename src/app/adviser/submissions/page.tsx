import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdviser } from "@/lib/auth";
import { listName } from "@/lib/data";
import { PageHeader, Pill } from "@/components/ui";

function when(d: Date) {
  return d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export default async function SubmissionsPage() {
  const user = await requireAdviser();
  const evaluations = await db.studentInternEvaluation.findMany({
    where: { intern: { section: { ownerId: user.id } } },
    orderBy: { submittedAt: "desc" },
    include: {
      intern: { include: { user: true, section: true, uploads: true, hte: true } },
    },
  });

  return (
    <>
      <PageHeader
        back={{ href: "/adviser", label: "Sections" }}
        title="Supervisor Evaluations"
        subtitle="Student-Intern evaluations submitted by training supervisors. New ones are marked until you open the student’s page."
      />

      {evaluations.length === 0 ? (
        <div className="card text-sm text-stone-600">No supervisor evaluations submitted yet.</div>
      ) : (
        <div className="card divide-y divide-stone-100 p-0">
          {evaluations.map((ev) => {
            const { intern } = ev;
            const isNew = !intern.adviserSeenAt || ev.submittedAt > intern.adviserSeenAt;
            const signed = intern.uploads.some((u) => u.form === "STUDENT_INTERN");
            return (
              <Link
                key={ev.id}
                href={`/adviser/interns/${intern.id}`}
                className={`block px-5 py-4 transition hover:bg-stone-50 ${isNew ? "bg-amber-50/40" : ""}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-stone-900">{listName(intern.user)}</span>
                    <span className="text-xs text-stone-500">
                      {intern.user.username} · {intern.section.name}
                    </span>
                    {isNew && <Pill tone="amber">New</Pill>}
                    {signed ? <Pill tone="emerald">Signed copy uploaded</Pill> : <Pill>No signed copy yet</Pill>}
                  </div>
                  <span className="text-xs text-stone-500">Submitted {when(ev.submittedAt)}</span>
                </div>
                <p className="mt-1 text-sm text-stone-600">
                  Evaluator: {ev.evaluatorName}
                  {intern.hte?.name ? ` · ${intern.hte.name}` : ""}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
