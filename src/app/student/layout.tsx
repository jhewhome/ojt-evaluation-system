import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { AppShell } from "@/components/ui";
import { STUDENT_NAV } from "@/lib/nav";

export default async function StudentLayout({ children }: LayoutProps<"/student">) {
  const user = await requireStudent();
  if (user.mustChangePassword) redirect("/account");
  return (
    <AppShell user={user} nav={STUDENT_NAV}>
      {children}
    </AppShell>
  );
}
