import { redirect } from "next/navigation";
import { requireAdviser } from "@/lib/auth";
import { ensureDefaultCatalog } from "@/lib/catalog";
import { db } from "@/lib/db";
import { AppShell } from "@/components/ui";
import { ADVISER_NAV } from "@/lib/nav";

export default async function AdviserLayout({ children }: LayoutProps<"/adviser">) {
  const sessionUser = await requireAdviser();
  if (sessionUser.mustChangePassword) redirect("/account");
  await ensureDefaultCatalog();
  const [user, unreadMessages, newSubmissions] = await Promise.all([
    db.user.findUnique({ where: { id: sessionUser.id } }).then((u) => u ?? sessionUser),
    db.internMessage.count({
      where: {
        fromRole: "STUDENT",
        readAt: null,
        intern: { section: { ownerId: sessionUser.id } },
      },
    }),
    db.studentInternEvaluation.findMany({
      where: { intern: { section: { ownerId: sessionUser.id } } },
      select: { submittedAt: true, intern: { select: { adviserSeenAt: true } } },
    }),
  ]);
  const newEvaluations = newSubmissions.filter(
    (s) => !s.intern.adviserSeenAt || s.submittedAt > s.intern.adviserSeenAt,
  ).length;
  const nav = user.isAdmin ? [...ADVISER_NAV, { href: "/adviser/admin", label: "Admin" }] : ADVISER_NAV;
  return (
    <AppShell
      user={user}
      nav={nav}
      unreadMessages={unreadMessages}
      messagesHref="/adviser/messages"
      newEvaluations={newEvaluations}
      submissionsHref="/adviser/submissions"
    >
      {children}
    </AppShell>
  );
}
