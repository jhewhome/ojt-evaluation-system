import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdviser } from "@/lib/auth";
import { ensureAlertsFromAt, loadAdviserAlerts } from "@/lib/activity";
import { getProgramGroups } from "@/lib/catalog";
import { formStatus, internInclude, isCleared } from "@/lib/data";
import { createSection } from "@/app/actions/adviser";
import { ActionForm } from "@/components/action-form";
import { SectionFields } from "@/components/section-fields";
import { PageHeader, Pill } from "@/components/ui";

export default async function AdviserHome() {
  const user = await requireAdviser();
  const [sections, programGroups, alertsFromAt] = await Promise.all([
    db.section.findMany({
      where: { ownerId: user.id },
      include: { interns: { include: internInclude } },
      orderBy: [{ archived: "asc" }, { createdAt: "desc" }],
    }),
    getProgramGroups(),
    ensureAlertsFromAt(user.id, user.alertsFromAt),
  ]);
  const alerts = await loadAdviserAlerts(user.id, alertsFromAt);

  return (
    <>
      <PageHeader title="Sections" subtitle="Each section is one OJT class you handle for a term." />

      {alerts.count > 0 && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          You have {alerts.count} new update{alerts.count === 1 ? "" : "s"}
          {alerts.newSubmissions ? ` · ${alerts.newSubmissions} submission${alerts.newSubmissions === 1 ? "" : "s"}` : ""}
          {alerts.unreadMessages ? ` · ${alerts.unreadMessages} unread message${alerts.unreadMessages === 1 ? "" : "s"}` : ""}
          .{" "}
          <Link href="/adviser/alerts" className="font-medium underline">
            View alerts
          </Link>
        </div>
      )}

      <div className="mb-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {sections.length === 0 && (
          <p className="text-sm text-stone-600">No sections yet. Create your first one below.</p>
        )}
        {sections.map((s) => {
          const total = s.interns.length;
          const evals = s.interns.flatMap((i) => (["STUDENT_INTERN", "TRAINING_SUPERVISOR", "HTE"] as const).map((f) => formStatus(i, f)));
          const submitted = evals.filter((e) => e !== "NOT_STARTED").length;
          const cleared = s.interns.filter(isCleared).length;
          return (
            <Link key={s.id} href={`/adviser/sections/${s.id}`} className="card block transition hover:border-brand/40 hover:shadow">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold">{s.name}</h2>
                  <p className="text-sm text-stone-600">
                    {s.schoolTerm}, AY {s.academicYear}
                  </p>
                </div>
                {s.archived && <Pill>Archived</Pill>}
              </div>
              <p className="mt-1 truncate text-xs text-stone-500">{s.program}</p>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-stone-50 py-2">
                  <div className="text-lg font-semibold">{total}</div>
                  <div className="text-xs text-stone-500">Students</div>
                </div>
                <div className="rounded-lg bg-sky-50 py-2">
                  <div className="text-lg font-semibold text-sky-800">
                    {submitted}/{total * 3}
                  </div>
                  <div className="text-xs text-stone-500">Evaluations in</div>
                </div>
                <div className="rounded-lg bg-emerald-50 py-2">
                  <div className="text-lg font-semibold text-emerald-800">{cleared}</div>
                  <div className="text-xs text-stone-500">Cleared</div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="card max-w-3xl">
        <h2 className="mb-4 font-semibold">Create a section</h2>
        <ActionForm action={createSection} className="space-y-4">
          <SectionFields
            defaultAdviser={[user.firstName, user.middleName, user.lastName].filter(Boolean).join(" ")}
            programGroups={programGroups}
          />
          <button className="btn-primary">Create section</button>
        </ActionForm>
      </div>
    </>
  );
}
