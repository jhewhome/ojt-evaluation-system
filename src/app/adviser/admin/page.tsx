import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getCollegesWithPrograms } from "@/lib/catalog";
import {
  createAdviser,
  createCollege,
  createProgram,
  deleteCollege,
  deleteProgram,
  resetAdviserPassword,
  toggleAdviserAdmin,
  updateAdviserName,
} from "@/app/actions/admin";
import { ActionForm } from "@/components/action-form";
import { ActionButton } from "@/components/action-button";
import { PageHeader, Pill } from "@/components/ui";

export default async function AdminPage() {
  const me = await requireAdmin();
  const [advisers, colleges] = await Promise.all([
    db.user.findMany({
      where: { role: "ADVISER" },
      orderBy: [{ isAdmin: "desc" }, { lastName: "asc" }],
      include: { _count: { select: { sections: true } } },
    }),
    getCollegesWithPrograms(),
  ]);

  return (
    <>
      <PageHeader
        title="Admin"
        subtitle="Manage OJT adviser accounts, PUP colleges (printed on PDF letterheads), and academic programs. Use the process log to review login and class actions across every adviser."
        actions={
          <Link href="/adviser/admin/logs" className="btn-secondary">
            Process log
          </Link>
        }
      />

      <div className="mb-8 grid gap-6 lg:grid-cols-2">
        <div className="card space-y-4">
          <div>
            <h2 className="font-semibold">Invite an OJT adviser</h2>
            <p className="text-sm text-stone-600">
              Create an account for another adviser. They will be asked to set their own password on first login.
            </p>
          </div>
          <ActionForm action={createAdviser} className="space-y-4" resetOnSuccess>
            <div className="grid gap-4 sm:grid-cols-2">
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
              <label className="label">Email (username)</label>
              <input name="email" type="email" className="input" placeholder="adviser@pup.edu.ph" required />
            </div>
            <div>
              <label className="label">Temporary password</label>
              <input name="password" type="password" minLength={8} className="input" placeholder="At least 8 characters" required />
            </div>
            <label className="flex items-center gap-2 pt-1 text-sm">
              <input type="checkbox" name="isAdmin" className="h-4 w-4 accent-[#7b1113]" />
              Grant Admin access (can invite advisers and manage colleges/programs)
            </label>
            <div className="pt-2">
              <button className="btn-primary">Create adviser account</button>
            </div>
          </ActionForm>
        </div>

        <div className="card space-y-4">
          <div>
            <h2 className="font-semibold">Adviser accounts ({advisers.length})</h2>
            <p className="text-sm text-stone-600">Each adviser only sees their own sections and students.</p>
          </div>
          <div className="divide-y divide-stone-100">
            {advisers.map((a) => (
              <div key={a.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-medium">
                      {a.firstName} {a.middleName ? `${a.middleName} ` : ""}{a.lastName}{" "}
                      {a.isAdmin && <Pill tone="emerald">Admin</Pill>}
                      {a.id === me.id && <span className="ml-1 text-xs text-stone-500">(you)</span>}
                    </div>
                    <div className="text-xs text-stone-500">
                      {a.username} · {a._count.sections} section{a._count.sections === 1 ? "" : "s"}
                    </div>
                  </div>
                  {a.id !== me.id && (
                    <ActionButton action={toggleAdviserAdmin.bind(null, a.id)} className="btn-secondary btn-sm">
                      {a.isAdmin ? "Remove admin" : "Make admin"}
                    </ActionButton>
                  )}
                </div>
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs text-stone-500 hover:text-stone-800">Edit name</summary>
                  <ActionForm action={updateAdviserName.bind(null, a.id)} className="mt-2 space-y-2">
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input name="firstName" className="input py-1 text-xs" defaultValue={a.firstName} placeholder="First name" required />
                      <input name="middleName" className="input py-1 text-xs" defaultValue={a.middleName ?? ""} placeholder="Middle name" />
                      <input name="lastName" className="input py-1 text-xs" defaultValue={a.lastName} placeholder="Last name" required />
                    </div>
                    <button className="btn-secondary btn-sm">Save name</button>
                  </ActionForm>
                </details>
                {a.id !== me.id && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs text-stone-500 hover:text-stone-800">Reset password</summary>
                    <ActionForm action={resetAdviserPassword.bind(null, a.id)} className="mt-2 flex flex-wrap gap-2" resetOnSuccess>
                      <input
                        name="password"
                        type="password"
                        minLength={8}
                        className="input max-w-xs py-1 text-xs"
                        placeholder="New temporary password (8+ chars)"
                        required
                      />
                      <button className="btn-secondary btn-sm">Set password</button>
                    </ActionForm>
                  </details>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-5">
          <div>
            <h2 className="font-semibold">Add a college</h2>
            <p className="text-sm text-stone-600">
              The full college name is printed on the official PUP letterhead of generated PDFs.
            </p>
            <ActionForm action={createCollege} className="mt-4 space-y-4" resetOnSuccess>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="label">College / Institute name</label>
                  <input name="name" className="input" placeholder="College of Engineering" required />
                </div>
                <div>
                  <label className="label">Short name</label>
                  <input name="shortName" className="input" placeholder="CE" required />
                </div>
              </div>
              <div className="pt-2">
                <button className="btn-primary">Add college</button>
              </div>
            </ActionForm>
          </div>

          <div className="border-t border-stone-200 pt-5">
            <h2 className="font-semibold">Add an academic program</h2>
            <p className="text-sm text-stone-600">Programs appear in the dropdown when creating or editing a section.</p>
            <ActionForm action={createProgram} className="mt-4 space-y-4" resetOnSuccess>
              <div>
                <label className="label">College</label>
                <select name="collegeId" className="input" required>
                  {colleges.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.shortName})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="label">Full program name</label>
                  <input name="name" className="input" placeholder="Diploma in Mechanical Engineering Technology" required />
                </div>
                <div>
                  <label className="label">Short code</label>
                  <input name="shortName" className="input" placeholder="DMET" />
                </div>
              </div>
              <div className="pt-2">
                <button className="btn-primary">Add program</button>
              </div>
            </ActionForm>
          </div>
        </div>

        <div className="card space-y-4">
          <h2 className="font-semibold">Colleges &amp; programs</h2>
          <div className="space-y-4">
            {colleges.map((c) => (
              <div key={c.id} className="rounded-lg border border-stone-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-medium">
                      {c.name} <span className="text-xs text-stone-500">({c.shortName})</span>
                    </div>
                    <div className="text-xs text-stone-500">
                      {c.programs.length} program{c.programs.length === 1 ? "" : "s"} · {c._count.sections} section
                      {c._count.sections === 1 ? "" : "s"}
                    </div>
                  </div>
                  {colleges.length > 1 && (
                    <ActionButton
                      action={deleteCollege.bind(null, c.id)}
                      className="btn-danger btn-sm"
                      confirm={`Remove ${c.name} and its programs from the dropdown? Existing sections will keep their saved text.`}
                    >
                      Remove
                    </ActionButton>
                  )}
                </div>
                {c.programs.length > 0 && (
                  <ul className="mt-2 divide-y divide-stone-100 border-t border-stone-100 text-sm">
                    {c.programs.map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-2 py-1.5">
                        <span>
                          {p.name}
                          {p.shortName && <span className="ml-1.5 text-xs text-stone-500">({p.shortName})</span>}
                        </span>
                        <ActionButton
                          action={deleteProgram.bind(null, p.id)}
                          className="btn-danger btn-sm"
                          confirm={`Remove ${p.name} from the program list?`}
                        >
                          Remove
                        </ActionButton>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
