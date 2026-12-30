import { redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { setupAdviser } from "@/app/actions/auth";
import { ActionForm } from "@/components/action-form";
import { AuthCard } from "@/components/auth-card";

export default async function SetupPage() {
  await connection();
  if ((await db.user.count({ where: { role: "ADVISER" } })) > 0) redirect("/login");

  return (
    <AuthCard title="Create the adviser account" subtitle="This is a one-time setup. You will log in with this email.">
      <ActionForm action={setupAdviser} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="label">First name</label>
            <input name="firstName" className="input" required />
          </div>
          <div>
            <label className="label">Last name</label>
            <input name="lastName" className="input" required />
          </div>
        </div>
        <div>
          <label className="label">Email</label>
          <input name="email" type="email" className="input" required />
        </div>
        {process.env.SETUP_TOKEN && (
          <div>
            <label className="label">Setup code</label>
            <input name="setupToken" type="password" className="input" autoComplete="off" required />
            <p className="hint">The SETUP_TOKEN value configured on the server.</p>
          </div>
        )}
        <div>
          <label className="label">Password</label>
          <input name="password" type="password" minLength={8} className="input" required />
          <p className="hint">At least 8 characters.</p>
        </div>
        <button className="btn-primary w-full">Create account</button>
      </ActionForm>
    </AuthCard>
  );
}
