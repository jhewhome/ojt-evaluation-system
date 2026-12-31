import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { changePassword, updateMyName } from "@/app/actions/auth";
import { ActionForm } from "@/components/action-form";
import { AppShell, PageHeader } from "@/components/ui";
import { ADVISER_NAV, STUDENT_NAV } from "@/lib/nav";

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return (
    <AppShell user={user} nav={user.mustChangePassword ? [] : user.role === "ADVISER" ? ADVISER_NAV : STUDENT_NAV}>
      <PageHeader
        title={user.mustChangePassword ? "Set your password" : "My account"}
        subtitle={`Logged in as ${user.username}`}
      />
      {user.mustChangePassword && (
        <div className="mb-4 max-w-md rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          For your security, please set your own password first. After that, upload your Certificate of Enrollment PDF, then confirm your HTE and MOA. Enter your temporary password as your current password.
        </div>
      )}
      {!user.mustChangePassword && user.role === "STUDENT" && (
        <div className="card mb-6 max-w-md space-y-3">
          <h2 className="font-semibold">Student details</h2>
          <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-stone-500">Student number</dt>
              <dd className="font-medium text-stone-900">{user.username}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">Last name</dt>
              <dd className="font-medium text-stone-900">{user.lastName}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">First name</dt>
              <dd className="font-medium text-stone-900">{user.firstName}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone-500">Middle name</dt>
              <dd className="font-medium text-stone-900">{user.middleName || "—"}</dd>
            </div>
          </dl>
          <p className="hint">If your official name needs correction, please inform your Internship Adviser.</p>
        </div>
      )}
      {!user.mustChangePassword && user.role === "ADVISER" && (
        <div className="card mb-6 max-w-md">
          <h2 className="mb-4 font-semibold">Full name</h2>
          <ActionForm action={updateMyName} className="space-y-4">
            <div>
              <label className="label">First name</label>
              <input name="firstName" className="input" defaultValue={user.firstName} required />
            </div>
            <div>
              <label className="label">Middle name (optional)</label>
              <input name="middleName" className="input" defaultValue={user.middleName ?? ""} />
            </div>
            <div>
              <label className="label">Last name</label>
              <input name="lastName" className="input" defaultValue={user.lastName} required />
            </div>
            <div className="pt-1">
              <button className="btn-primary">Save name</button>
            </div>
          </ActionForm>
        </div>
      )}
      <div className="card max-w-md">
        <h2 className="mb-4 font-semibold">Change password</h2>
        <ActionForm action={changePassword} className="space-y-3" resetOnSuccess>
          <div>
            <label className="label">Current password</label>
            <input name="current" type="password" className="input" required />
          </div>
          <div>
            <label className="label">New password</label>
            <input name="next" type="password" minLength={8} className="input" required />
          </div>
          <div>
            <label className="label">Confirm new password</label>
            <input name="confirm" type="password" minLength={8} className="input" required />
          </div>
          <button className="btn-primary">Update password</button>
        </ActionForm>
      </div>
    </AppShell>
  );
}
