import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { login } from "@/app/actions/auth";
import { ActionForm } from "@/components/action-form";
import { AuthCard } from "@/components/auth-card";

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect(user.role === "ADVISER" ? "/adviser" : "/student");
  const hasAdviser = (await db.user.count({ where: { role: "ADVISER" } })) > 0;

  return (
    <AuthCard title="OJT Evaluation System" subtitle="Log in to fill out and download your evaluation instruments.">
      {!hasAdviser && (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          No adviser account yet.{" "}
          <Link href="/setup" className="font-medium underline">
            Set up the adviser account
          </Link>
          .
        </p>
      )}
      <ActionForm action={login} className="space-y-4">
        <div>
          <label className="label" htmlFor="username">
            Student number or email
          </label>
          <input id="username" name="username" className="input" autoComplete="username" required />
        </div>
        <div>
          <label className="label" htmlFor="password">
            Password
          </label>
          <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
          <p className="hint">Students: use the temporary password given by your Internship Adviser.</p>
        </div>
        <button className="btn-primary w-full">Log in</button>
      </ActionForm>
    </AuthCard>
  );
}
