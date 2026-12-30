import { getSessionUser } from "@/lib/auth";
import { ensureAlertsFromAt, loadAdviserAlerts, loadStudentAlerts } from "@/lib/activity";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const alertsFromAt = await ensureAlertsFromAt(user.id, user.alertsFromAt);
  if (user.role === "ADVISER") {
    const alerts = await loadAdviserAlerts(user.id, alertsFromAt);
    return Response.json({ count: alerts.count, items: alerts.items.slice(0, 8) });
  }
  const alerts = await loadStudentAlerts(user.id, alertsFromAt);
  return Response.json({ count: alerts.count, items: alerts.items.slice(0, 8) });
}
