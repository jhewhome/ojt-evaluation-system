import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdviser } from "@/lib/auth";
import { EVALUATIONS_LOCKED_MESSAGE, formStatus, fullName, hasAllSignedCopies, internEvaluationsReady, internInclude, internOjtStatusLabel, internOjtStatusTone, supervisorLink } from "@/lib/data";
import { FORM_LABELS, SLUG_OF, type FormKey } from "@/lib/forms";
import { CopyButton } from "@/components/client-widgets";
import { PageHeader, Pill, StatusBadge, StudentDashboardIntro } from "@/components/ui";

const FORMS: FormKey[] = ["STUDENT_INTERN", "TRAINING_SUPERVISOR", "HTE"];
const WHO_FILLS: Record<FormKey, string> = {
  STUDENT_INTERN: "Filled out by your training supervisor. Copy the link below and send it to them. No login is needed.",
  TRAINING_SUPERVISOR: "You fill this out about your training supervisor.",
  HTE: "You fill this out about your host training establishment.",
};

export default async function PreviewAsStudentPage({ params }: PageProps<"/adviser/interns/[id]/preview">) {
  const user = await requireAdviser();
  const { id } = await params;
  const intern = await db.intern.findUnique({ where: { id }, include: internInclude });
  if (!intern || intern.section.ownerId !== user.id) notFound();

  const student = fullName(intern.user);
  const needsDetails = !intern.hte || !intern.supervisorName || !intern.supervisorEmail;
  const evalsOpen = internEvaluationsReady(intern);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-900">
        <span>
          <b>Student view preview (read-only)</b> — this is what <b>{student}</b> ({intern.user.username}) sees when logged in.
        </span>
        <Link href={`/adviser/interns/${intern.id}`} className="font-medium underline">
          ← Back to adviser view
        </Link>
      </div>

      <PageHeader title={`Hi, ${intern.user.firstName}!`} />
      <StudentDashboardIntro studentNumber={intern.user.username} />

      {intern.user.mustChangePassword && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          On first login, this student will be required to set their own password, then upload a Certificate of Enrollment PDF, before the rest of the dashboard.
        </div>
      )}

      <section className="mb-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold">
            {intern.section.name} · {intern.section.schoolTerm}, AY {intern.section.academicYear}
          </h2>
          {intern.status !== "COMPLETED" && (
            <Pill tone={internOjtStatusTone(intern.status)}>{internOjtStatusLabel(intern.status)}</Pill>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-4 lg:col-span-3">
            {!evalsOpen && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {intern.status === "NOT_YET_STARTED"
                  ? "OJT is not yet started. Evaluations and the supervisor link stay closed until the Certificate of Enrollment is uploaded, the HTE is selected, and the MOA PDF is uploaded."
                  : `${EVALUATIONS_LOCKED_MESSAGE} The supervisor link cannot be copied until then.`}
              </div>
            )}
            {FORMS.map((form) => {
              const status = formStatus(intern, form);
              const upload = intern.uploads.find((u) => u.form === form);
              const pdf = `/api/pdf/${intern.id}/${SLUG_OF[form]}`;
              const canEdit = evalsOpen && (form !== "STUDENT_INTERN" || intern.section.allowStudentSelfEncode) && status !== "SIGNED";
              return (
                <div key={form} className="card">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold">{FORM_LABELS[form]}</h3>
                      <p className="text-sm text-stone-600">{WHO_FILLS[form]}</p>
                    </div>
                    <StatusBadge status={status} />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {canEdit && (
                      <span className="btn-primary btn-sm pointer-events-none opacity-80">
                        {status === "NOT_STARTED"
                          ? form === "STUDENT_INTERN"
                            ? "Encode from signed copy"
                            : "Fill out form"
                          : "Edit answers"}
                      </span>
                    )}
                    {status !== "NOT_STARTED" && (
                      <>
                        <a href={pdf} target="_blank" className="btn-secondary btn-sm">
                          View PDF
                        </a>
                        <a href={`${pdf}?download=1`} className="btn-secondary btn-sm">
                          Download PDF to print
                        </a>
                      </>
                    )}
                    {!evalsOpen && status === "NOT_STARTED" && (
                      <span className="text-sm text-stone-500">
                        {!intern.cocStoredName
                          ? "Waiting for the Certificate of Enrollment."
                          : intern.status === "NOT_YET_STARTED"
                            ? "Waiting for OJT to start and the HTE to be selected."
                            : "Waiting for the HTE to be selected."}
                      </span>
                    )}
                    {evalsOpen && form === "STUDENT_INTERN" && !intern.section.allowStudentSelfEncode && status === "NOT_STARTED" && (
                      <span className="text-sm text-stone-500">Waiting for your training supervisor to submit.</span>
                    )}
                  </div>

                  {evalsOpen && form === "STUDENT_INTERN" && !upload && (intern.supervisorEditable || status === "NOT_STARTED") && (
                    <div className="mt-4 rounded-lg border border-stone-200 bg-stone-50 p-3">
                      <p className="text-sm font-medium text-stone-800">Link for your training supervisor</p>
                      <p className="mt-1 text-xs text-stone-600">
                        Send this private link to your supervisor. It opens your Evaluation Instrument for Student-Intern without a login.
                      </p>
                      <div className="mt-2 break-all rounded-md bg-white px-3 py-2 font-mono text-xs text-stone-700">
                        {supervisorLink(intern)}
                      </div>
                      <div className="mt-2">
                        <CopyButton text={supervisorLink(intern)} label="Copy supervisor link" />
                      </div>
                    </div>
                  )}

                  {upload && (
                    <p className="mt-3 text-xs text-emerald-700">
                      Signed copy uploaded:{" "}
                      <a href={`/api/uploads/${upload.id}`} target="_blank" className="underline">
                        {upload.fileName}
                      </a>
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="space-y-4 lg:col-span-2">
            <div className="card space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold">My internship details</h3>
                {needsDetails && <Pill tone="amber">Please complete</Pill>}
              </div>
              <dl className="space-y-1.5 text-xs">
                <div>
                  <dt className="text-stone-500">Certificate of Enrollment</dt>
                  <dd className="font-medium text-stone-900">{intern.cocFileName ?? "Not uploaded"}</dd>
                </div>
                <div>
                  <dt className="text-stone-500">Host Training Establishment (HTE)</dt>
                  <dd className="font-medium text-stone-900">{intern.hte?.name ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-stone-500">HTE address</dt>
                  <dd className="text-stone-800">{intern.hte?.address ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-stone-500">Nature of business</dt>
                  <dd className="text-stone-800">{intern.hte?.natureOfBusiness ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-stone-500">Training supervisor</dt>
                  <dd className="text-stone-800">
                    {intern.supervisorName ?? "—"}
                    {intern.supervisorPosition ? ` (${intern.supervisorPosition})` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-stone-500">Supervisor email</dt>
                  <dd className="text-stone-800">{intern.supervisorEmail ?? "—"}</dd>
                </div>
              </dl>
            </div>

            <div className="card text-sm">
              <h3 className="mb-2 font-semibold">Checklist</h3>
              <ul className="space-y-1.5">
                <li className="flex items-center gap-2">
                  <span className={intern.cocStoredName ? "text-emerald-600" : "text-stone-300"}>●</span>
                  Certificate of Enrollment uploaded
                </li>
                {FORMS.map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <span className={formStatus(intern, f) === "SIGNED" ? "text-emerald-600" : "text-stone-300"}>●</span>
                    Signed {FORM_LABELS[f].split(" (")[0].replace("Evaluation of ", "")} evaluation uploaded
                  </li>
                ))}
                <li className="flex items-center gap-2">
                  <span className={hasAllSignedCopies(intern) ? "text-emerald-600" : "text-stone-300"}>●</span>
                  Portfolio received by adviser
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
