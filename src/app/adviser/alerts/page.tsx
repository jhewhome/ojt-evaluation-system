import Link from "next/link";
import { requireAdviser } from "@/lib/auth";
import { ensureAlertsFromAt, loadAdviserAlerts } from "@/lib/activity";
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

export default async function AdviserAlertsPage() {
  const user = await requireAdviser();
  const alertsFromAt = await ensureAlertsFromAt(user.id, user.alertsFromAt);
  const alerts = await loadAdviserAlerts(user.id, alertsFromAt);

  return (
    <>
      <PageHeader
        back={{ href: "/adviser", label: "Sections" }}
        title="Alerts"
        subtitle="New evaluations, signed copies, HTE updates, and student messages. Opening the student’s page marks that intern’s updates as seen."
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
