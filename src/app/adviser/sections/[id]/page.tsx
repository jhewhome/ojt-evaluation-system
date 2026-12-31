import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdviser } from "@/lib/auth";
import { getProgramGroups } from "@/lib/catalog";
import { formStatus, hasAllSignedCopies, internInclude, internOjtStatusLabel, internOjtStatusTone, isCleared, listName } from "@/lib/data";
import { FORM_SHORT, SLUG_OF, type FormKey } from "@/lib/forms";
import { addStudent, bulkAddStudents, deleteSection, importStudentsFile, sendAllSectionLoginEmails, updateSection } from "@/app/actions/adviser";
import { ActionForm } from "@/components/action-form";
import { ActionButton } from "@/components/action-button";
import { SectionFields } from "@/components/section-fields";
import { PageHeader, Pill, StatusBadge } from "@/components/ui";

const FORMS: FormKey[] = ["STUDENT_INTERN", "TRAINING_SUPERVISOR", "HTE"];
type Tab = "students" | "add" | "import" | "settings";

export default async function SectionPage({ params, searchParams }: PageProps<"/adviser/sections/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const tab: Tab =
    sp.tab === "add" || sp.tab === "import" || sp.tab === "settings" ? sp.tab : "students";
  const user = await requireAdviser();
  const [section, programGroups] = await Promise.all([
    db.section.findUnique({ where: { id }, include: { interns: { include: internInclude } } }),
    getProgramGroups(),
  ]);
  if (!section || section.ownerId !== user.id) notFound();

  const interns = [...section.interns].sort((a, b) => listName(a.user).localeCompare(listName(b.user)));
  const unreadGroups = interns.length
    ? await db.internMessage.groupBy({
        by: ["internId"],
        where: { internId: { in: interns.map((i) => i.id) }, fromRole: "STUDENT", readAt: null },
        _count: { _all: true },
      })
    : [];
  const unreadByIntern = new Map(unreadGroups.map((g) => [g.internId, g._count._all]));
  const counts = FORMS.map((f) => ({
    form: f,
    submitted: interns.filter((i) => formStatus(i, f) !== "NOT_STARTED").length,
    signed: interns.filter((i) => formStatus(i, f) === "SIGNED").length,
  }));
  const portfolios = interns.filter(hasAllSignedCopies).length;
  const cleared = interns.filter(isCleared).length;
  const pendingEmailCount = interns.filter((i) => (i.user.tempPassword || i.user.mustChangePassword) && i.user.email).length;

  const base = `/adviser/sections/${section.id}`;
  const tabs: { id: Tab; label: string; href: string }[] = [
    { id: "students", label: `Students (${interns.length})`, href: base },
    { id: "add", label: "Add student", href: `${base}?tab=add` },
    { id: "import", label: "Import class list", href: `${base}?tab=import` },
    { id: "settings", label: "Section settings", href: `${base}?tab=settings` },
  ];

  return (
    <>
      <PageHeader
        back={{ href: "/adviser", label: "All sections" }}
        title={section.name}
        subtitle={
          <div className="space-y-1">
            <div className="font-medium text-stone-800">{section.program}</div>
            <div className="text-sm text-stone-600">
              {section.schoolTerm}, AY {section.academicYear} · {section.adviserNames}
            </div>
          </div>
        }
        actions={
          <div className="flex flex-wrap justify-end gap-2">
            <ActionButton
              action={sendAllSectionLoginEmails.bind(null, section.id)}
              confirm={
                pendingEmailCount > 0
                  ? `Send login details to all ${pendingEmailCount} student${pendingEmailCount === 1 ? "" : "s"} in ${section.name} who haven't set their own password yet? Students without a saved temporary password get a new one.`
                  : `No student in ${section.name} still needs a temporary password. Send anyway?`
              }
              className="btn border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
            >
              Send login emails{pendingEmailCount > 0 ? ` (${pendingEmailCount})` : ""}
            </ActionButton>
            <Link
              href={`/adviser/sections/${section.id}/grades`}
              className="btn border border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100"
            >
              Gradesheet
            </Link>
            <Link
              href={`/adviser/sections/${section.id}/tabulation`}
              className="btn border border-indigo-300 bg-indigo-50 text-indigo-900 hover:bg-indigo-100"
            >
              Preview tabulation
            </Link>
            <a
              href={`/api/tabulation/${section.id}`}
              className="btn bg-emerald-700 text-white hover:bg-emerald-800"
            >
              Download tabulation (.xlsx)
            </a>
          </div>
        }
      />

      <nav className="mb-6 flex flex-wrap gap-1 border-b border-stone-200">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            className={`-mb-px rounded-t-lg border px-4 py-2 text-sm font-medium transition ${
              tab === t.id
                ? "border-stone-200 border-b-white bg-white text-stone-900"
                : "border-transparent text-stone-500 hover:text-stone-800"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "students" && (
      <>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {counts.map((c) => (
          <div key={c.form} className="card py-4">
            <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">{FORM_SHORT[c.form]} evaluation</div>
            <div className="mt-1 text-xl font-semibold">
              {c.submitted}
              <span className="text-sm font-normal text-stone-500"> / {interns.length} submitted</span>
            </div>
            <div className="text-xs text-emerald-700">{c.signed} signed copies uploaded</div>
          </div>
        ))}
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">Portfolios</div>
          <div className="mt-1 text-xl font-semibold">
            {portfolios}
            <span className="text-sm font-normal text-stone-500"> / {interns.length}</span>
          </div>
          <div className="text-xs text-stone-500">Auto-checked when all 3 signed copies are uploaded</div>
        </div>
        <div className="card py-4">
          <div className="text-xs font-medium tracking-wide text-stone-500 uppercase">Fully cleared</div>
          <div className="mt-1 text-xl font-semibold text-emerald-800">
            {cleared}
            <span className="text-sm font-normal text-stone-500"> / {interns.length}</span>
          </div>
          <div className="text-xs text-stone-500">All 3 signed copies uploaded</div>
        </div>
      </div>

      <div className="card mb-8 overflow-x-auto p-0">
        <p className="px-3 pt-3 text-xs text-stone-500 md:hidden">Swipe sideways to see every column.</p>
        <table className="table min-w-[760px]">
          <thead>
            <tr>
              <th className="w-10">No.</th>
              <th>Name of intern</th>
              <th>HTE / Supervisor</th>
              {FORMS.map((f) => (
                <th key={f}>{FORM_SHORT[f]}</th>
              ))}
              <th>Checklist</th>
              <th>Portfolio</th>
            </tr>
          </thead>
          <tbody>
            {interns.length === 0 && (
              <tr>
                <td colSpan={8} className="py-8 text-center text-stone-500">
                  No students yet.{" "}
                  <Link href={`${base}?tab=add`} className="link">
                    Add a student
                  </Link>{" "}
                  or{" "}
                  <Link href={`${base}?tab=import`} className="link">
                    import a class list
                  </Link>
                  .
                </td>
              </tr>
            )}
            {interns.map((intern, i) => {
              const statuses = FORMS.map((f) => ({ form: f, status: formStatus(intern, f) }));
              const filledCount = statuses.filter((s) => s.status !== "NOT_STARTED").length;
              const signedCount = statuses.filter((s) => s.status === "SIGNED").length;
              const missing = statuses.filter((s) => s.status === "NOT_STARTED").map((s) => FORM_SHORT[s.form]);
              return (
              <tr key={intern.id} className="hover:bg-stone-50">
                <td className="text-stone-500">{i + 1}</td>
                <td>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link href={`/adviser/interns/${intern.id}`} className="font-medium link">
                      {listName(intern.user)}
                    </Link>
                    {(unreadByIntern.get(intern.id) ?? 0) > 0 && (
                      <Pill tone="amber">{unreadByIntern.get(intern.id)} new msg</Pill>
                    )}
                  </div>
                  <div className="text-xs text-stone-500">{intern.user.username}</div>
                  {intern.status !== "COMPLETED" && (
                    <div className="mt-1">
                      <Pill tone={internOjtStatusTone(intern.status)}>{internOjtStatusLabel(intern.status)}</Pill>
                    </div>
                  )}
                </td>
                <td>
                  <div>{intern.hte?.name ?? <span className="text-stone-400">No HTE yet</span>}</div>
                  <div className="text-xs text-stone-500">{intern.supervisorName ?? "No supervisor yet"}</div>
                </td>
                {FORMS.map((f) => (
                  <td key={f}>
                    <Link href={`/adviser/interns/${intern.id}/enter/${SLUG_OF[f]}`} title={`Open ${FORM_SHORT[f]} evaluation`}>
                      <StatusBadge status={formStatus(intern, f)} />
                    </Link>
                  </td>
                ))}
                <td>
                  {missing.length === 0 ? (
                    <div>
                      <Pill tone="emerald">3/3 complete</Pill>
                      <div className="mt-0.5 text-[11px] text-stone-500">
                        {signedCount === 3 ? "All 3 signed copies uploaded" : `${signedCount}/3 signed uploaded`}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <Pill tone={filledCount === 0 ? "red" : "amber"}>{filledCount}/3 filled</Pill>
                      <div className="mt-0.5 text-[11px] text-red-700">Missing: {missing.join(", ")}</div>
                    </div>
                  )}
                </td>
                <td>
                  {hasAllSignedCopies(intern) ? (
                    <Pill tone="emerald">Received</Pill>
                  ) : (
                    <span className="text-xs text-stone-500">Pending</span>
                  )}
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      </>
      )}

      {tab === "add" && (
        <div className="card max-w-2xl">
          <h2 className="mb-1 font-semibold">Add a student</h2>
          <p className="mb-4 text-sm text-stone-600">The student logs in with their student number and a generated temporary password (visible on their page until they change it). After login they still change the password, upload a Certificate of Enrollment PDF, then confirm their HTE and MOA or mark that they are not yet placed. New students start as Not yet started. Names typed or pasted in all capitals are saved with normal capitalization.</p>
          <ActionForm action={addStudent.bind(null, section.id)} className="space-y-3" resetOnSuccess>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Student number</label>
                <input name="studentNumber" className="input" placeholder="2022-00123-TG-0" required />
              </div>
              <div>
                <label className="label">Email (optional)</label>
                <input name="email" type="email" className="input" />
              </div>
              <div>
                <label className="label">Last name</label>
                <input name="lastName" className="input" required />
              </div>
              <div>
                <label className="label">First name</label>
                <input name="firstName" className="input" required />
              </div>
              <div>
                <label className="label">Middle name (optional)</label>
                <input name="middleName" className="input" />
              </div>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button className="btn-primary">Add student</button>
              <Link href={base} className="link text-sm">
                Back to students
              </Link>
            </div>
          </ActionForm>
        </div>
      )}

      {tab === "import" && (
        <div className="card max-w-2xl space-y-5">
          <div>
            <h2 className="mb-1 font-semibold">Import class list (Excel, CSV, or PDF)</h2>
            <p className="mb-3 text-sm text-stone-600">
              Upload your officially enrolled students list (<code>.xlsx</code>, <code>.csv</code>, or <code>.pdf</code>). Student
              numbers and names are detected automatically. New students start as Not yet started. After login they still upload a Certificate of Enrollment PDF, then confirm their HTE and MOA. Duplicate student numbers already in this section are skipped and listed after import. Names in all capitals are saved with normal capitalization. Emails are saved in lowercase.
            </p>
            <ActionForm action={importStudentsFile.bind(null, section.id)} className="flex flex-wrap items-center gap-3" resetOnSuccess>
              <input
                name="file"
                type="file"
                accept=".xlsx,.csv,.pdf,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="text-sm text-stone-700 file:mr-3 file:rounded-md file:border file:border-stone-300 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-stone-700 hover:file:bg-stone-50"
                required
              />
              <button className="btn-primary">Import file</button>
            </ActionForm>
          </div>

          <div className="border-t border-stone-200 pt-4">
            <h3 className="mb-1 text-sm font-semibold">Or paste rows from Excel</h3>
            <p className="mb-2 text-xs text-stone-600">
              Columns, in order: <b>Student Number, Last Name, First Name, Middle Name, Email</b>. Middle name and email can be blank. Duplicate student numbers already in this section are skipped and listed.
            </p>
            <ActionForm action={bulkAddStudents.bind(null, section.id)} className="space-y-3" resetOnSuccess>
              <textarea
                name="rows"
                rows={4}
                className="input font-mono text-xs"
                placeholder={"2022-00123-TG-0\tAdison\tAlliah Haz\t\talliah@example.com\n2022-00124-TG-0\tAlfaro\tXander\tD.\t"}
                required
              />
              <div className="flex items-center gap-3">
                <button className="btn-secondary">Add pasted rows</button>
                <Link href={base} className="link text-sm">
                  Back to students
                </Link>
              </div>
            </ActionForm>
          </div>
        </div>
      )}

      {tab === "settings" && (
        <div className="card max-w-2xl">
          <h2 className="mb-4 font-semibold">Section settings</h2>
          <ActionForm action={updateSection.bind(null, section.id)} className="space-y-4">
            <SectionFields values={section} programGroups={programGroups} />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="allowStudentSelfEncode"
                defaultChecked={section.allowStudentSelfEncode}
                className="h-4 w-4 accent-[#7b1113]"
              />
              Allow students to encode their Student-Intern evaluation (for completed classes with signed copies)
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="archived" defaultChecked={section.archived} className="h-4 w-4 accent-[#7b1113]" />
              Archive this section (moves it to the bottom of the list)
            </label>
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary">Save section</button>
            </div>
          </ActionForm>
          <div className="mt-6 border-t border-stone-200 pt-4">
            <ActionButton
              action={deleteSection.bind(null, section.id)}
              className="btn-danger btn-sm"
              confirm={`Delete ${section.name} and all of its evaluations? This cannot be undone.`}
            >
              Delete section
            </ActionButton>
          </div>
        </div>
      )}
    </>
  );
}
