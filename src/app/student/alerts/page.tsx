import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { internNeedsCoc } from "@/lib/data";
import { ensureAlertsFromAt, loadStudentAlerts } from "@/lib/activity";
import { PageHeader } from "@/components/ui";

function when(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default async function StudentAlertsPage() {
  const user = await requireStudent();
  const interns = await db.intern.findMany({ where: { userId: user.id } });
  if (interns.some(internNeedsCoc)) redirect("/student/upload-coc");
  const alertsFromAt = await ensureAlertsFromAt(user.id, user.alertsFromAt);
  const alerts = await loadStudentAlerts(user.id, alertsFromAt);

  return (
    <>
      <PageHeader
        back={{ href: "/student", label: "My Evaluations" }}
        title="Alerts"
        subtitle="New adviser replies and Student-Intern evaluations submitted by your training supervisor."
      />

      {alerts.items.length === 0 ? (
        <div className="card text-sm text-stone-600">No new updates right now.</div>
      ) : (
        <div className="card divide-y divide-stone-100 p-0">
          {alerts.items.map((item) => (
            <Link key={item.id} href={item.href} className="block bg-amber-50/40 px-5 py-4 transition hover:bg-amber-50">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-stone-900">{item.title}</p>
                  <p className="mt-0.5 text-sm text-stone-600">{item.detail}</p>
                </div>
                <span className="text-xs text-stone-500">{when(item.at)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
