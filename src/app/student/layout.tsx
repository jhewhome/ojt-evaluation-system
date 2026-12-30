import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { db } from "@/lib/db";
import { ensureAlertsFromAt, loadStudentAlerts } from "@/lib/activity";
import { AppShell } from "@/components/ui";
import { STUDENT_NAV } from "@/lib/nav";

export default async function StudentLayout({ children }: LayoutProps<"/student">) {
  const sessionUser = await requireStudent();
  if (sessionUser.mustChangePassword) redirect("/account");
  const user = (await db.user.findUnique({ where: { id: sessionUser.id } })) ?? sessionUser;
  const alertsFromAt = await ensureAlertsFromAt(user.id, user.alertsFromAt);
  const alerts = await loadStudentAlerts(user.id, alertsFromAt);
  return (
    <AppShell
      user={user}
      nav={STUDENT_NAV}
      unreadMessages={alerts.unreadMessages}
      alertCount={alerts.count}
      alertItems={alerts.items.slice(0, 8)}
      alertsHref="/student/alerts"
    >
      {children}
    </AppShell>
  );
}
