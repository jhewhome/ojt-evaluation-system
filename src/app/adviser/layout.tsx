import { redirect } from "next/navigation";
import { hasAdminAccess, requireAdviser } from "@/lib/auth";
import { ensureDefaultCatalog } from "@/lib/catalog";
import { db } from "@/lib/db";
import { ensureAlertsFromAt, loadAdviserAlerts } from "@/lib/activity";
import { AppShell } from "@/components/ui";
import { ADVISER_NAV } from "@/lib/nav";

export default async function AdviserLayout({ children }: LayoutProps<"/adviser">) {
  const sessionUser = await requireAdviser();
  if (sessionUser.mustChangePassword) redirect("/account");
  await ensureDefaultCatalog();
  const user = (await db.user.findUnique({ where: { id: sessionUser.id } })) ?? sessionUser;
  const alertsFromAt = await ensureAlertsFromAt(user.id, user.alertsFromAt);
  const alerts = await loadAdviserAlerts(user.id, alertsFromAt);
  const nav = hasAdminAccess(user)
    ? [
        ...ADVISER_NAV,
        { href: "/adviser/admin", label: "Admin" },
        { href: "/adviser/admin/oversight", label: "Oversight" },
        { href: "/adviser/admin/logs", label: "Process log" },
      ]
    : ADVISER_NAV;
  return (
    <AppShell
      user={user}
      nav={nav}
      unreadMessages={alerts.unreadMessages}
      messagesHref="/adviser/messages"
      newEvaluations={alerts.newSubmissions}
      submissionsHref="/adviser/submissions"
      alertCount={alerts.count}
      alertItems={alerts.items.slice(0, 8)}
      alertsHref="/adviser/alerts"
    >
      {children}
    </AppShell>
  );
}
