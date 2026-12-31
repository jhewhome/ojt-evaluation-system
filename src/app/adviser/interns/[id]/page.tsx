import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdviser } from "@/lib/auth";
import { EVALUATIONS_LOCKED_MESSAGE, formStatus, getIntern, hasAllSignedCopies, internEvaluationsReady, internOjtStatusLabel, internOjtStatusTone, listName, publicAppUrl, supervisorLink } from "@/lib/data";
import { formatMoaDate, hteInactiveReason, hteIsActive } from "@/lib/hte-moa";
import { listVisibleHteNames } from "@/lib/hte-list";
import { FORM_LABELS, SLUG_OF, type FormKey } from "@/lib/forms";
import { loginDetailsEmail, mailto, studentNotice } from "@/lib/mail";
import { isSmtpConfigured } from "@/lib/mailer";
import {
  adviserDeleteSigned,
  adviserUploadSigned,
  clearEvaluation,
  regenerateLink,
  removeIntern,
  resetAndEmailStudentPassword,
  resetStudentPassword,
  sendMessageToStudent,
  sendStudentLoginEmail,
  sendSupervisorLinkToStudent,
  setSupervisorEditable,
  updateIntern,
} from "@/app/actions/adviser";
import { ActionForm } from "@/components/action-form";
import { ActionButton, MailtoButton } from "@/components/action-button";
import { CopyButton } from "@/components/client-widgets";
import { EvaluationSummary } from "@/components/evaluation-summary";
import { InternshipFields } from "@/components/internship-fields";
import { MessageThread } from "@/components/message-thread";
import { SignedUploadForm } from "@/components/signed-upload";
import { PageHeader, Pill, StatusBadge } from "@/components/ui";

const FORMS: FormKey[] = ["STUDENT_INTERN", "TRAINING_SUPERVISOR", "HTE"];

function formatDateTime(d: Date) {
  return d.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export default async function InternPage({ params }: PageProps<"/adviser/interns/[id]">) {
  const { id } = await params;
  const user = await requireAdviser();
  const intern = await getIntern(id);
  if (!intern || intern.section.ownerId !== user.id) notFound();
  const [hteNames, messages] = await Promise.all([
    listVisibleHteNames({
      program: intern.section.program,
      collegeId: intern.section.collegeId,
      keepName: intern.hte?.name,
    }),
    db.internMessage.findMany({ where: { internId: intern.id }, orderBy: { createdAt: "asc" } }),
  ]);
  await db.intern.update({ where: { id: intern.id }, data: { adviserSeenAt: new Date() } });
  const unreadFromStudent = messages.some((m) => m.fromRole === "STUDENT" && !m.readAt);
  if (unreadFromStudent) {
    await db.internMessage.updateMany({
      where: { internId: intern.id, fromRole: "STUDENT", readAt: null },
      data: { readAt: new Date() },
    });
  }

  const link = supervisorLink(intern);
  const notice = studentNotice({ studentName: intern.user.firstName, appUrl: publicAppUrl() });
  const loginEmail = loginDetailsEmail({
    studentName: intern.user.firstName,
    studentNumber: intern.user.username,
    tempPassword: intern.user.tempPassword ?? "(already changed)",
    appUrl: publicAppUrl(),
  });
  const smtpReady = isSmtpConfigured();
  const siSigned = intern.uploads.some((u) => u.form === "STUDENT_INTERN");
  const linkOpen = intern.supervisorEditable && !siSigned;
  const evalsOpen = internEvaluationsReady(intern);

  return (
    <>
      <PageHeader
        back={{ href: `/adviser/sections/${intern.sectionId}`, label: intern.section.name }}
        title={listName(intern.user)}
        subtitle={`${intern.user.username}${intern.user.email ? ` · ${intern.user.email}` : ""} · ${intern.section.name}`}
        actions={
          <>
            <Link href={`/adviser/interns/${intern.id}/preview`} className="btn-secondary btn-sm">
              Preview as student
            </Link>
            {intern.status !== "COMPLETED" && (
              <Pill tone={internOjtStatusTone(intern.status)}>{internOjtStatusLabel(intern.status)}</Pill>
            )}
            {hasAllSignedCopies(intern) ? <Pill tone="emerald">Portfolio received</Pill> : <Pill>Portfolio pending</Pill>}
          </>
        }
      />

      <div className="card mb-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-stone-900">Evaluation Checklist</h2>
          {FORMS.every((f) => formStatus(intern, f) === "SIGNED") ? (
            <Pill tone="emerald">All 3 signed copies uploaded</Pill>
          ) : FORMS.every((f) => formStatus(intern, f) !== "NOT_STARTED") ? (
            <Pill tone="amber">All 3 filled · signed copies still pending</Pill>
          ) : (
            <Pill tone={FORMS.every((f) => formStatus(intern, f) === "NOT_STARTED") ? "red" : "amber"}>
              {FORMS.filter((f) => formStatus(intern, f) !== "NOT_STARTED").length}/3 filled ·{" "}
              {FORMS.filter((f) => formStatus(intern, f) === "NOT_STARTED").length} missing
            </Pill>
          )}
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {FORMS.map((f) => {
            const st = formStatus(intern, f);
            const filled = st !== "NOT_STARTED";
            const uploaded = st === "SIGNED";
            return (
              <div
                key={f}
                className={`rounded-lg border p-3 text-xs ${
                  uploaded
                    ? "border-emerald-200 bg-emerald-50"
                    : filled
                      ? "border-amber-200 bg-amber-50"
                      : "border-red-200 bg-red-50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium text-stone-900">{FORM_LABELS[f]}</div>
                  <StatusBadge status={st} />
                </div>
                <div className="mt-2 space-y-1">
                  <div className={filled ? "font-medium text-sky-800" : "font-medium text-red-700"}>
                    {filled ? "✓ Filled in" : "✗ Missing"}
                  </div>
                  <div className={uploaded ? "font-medium text-emerald-700" : filled ? "font-medium text-amber-800" : "text-stone-500"}>
                    {uploaded ? "✓ Signed copy uploaded" : "○ No signed upload"}
                  </div>
                </div>
                <div className="mt-3">
                  <Link
                    href={`/adviser/interns/${intern.id}/enter/${SLUG_OF[f]}`}
                    className={
                      uploaded
                        ? "btn btn-sm bg-emerald-700 text-white hover:bg-emerald-800"
                        : filled
                          ? "btn btn-sm border border-sky-300 bg-white text-sky-900 hover:bg-sky-50"
                          : "btn-primary btn-sm"
                    }
                  >
                    {filled ? "Edit answers" : "Enter answers"}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <div className="card">
            <h2 className="mb-1 font-semibold">Supervisor evaluation link</h2>
            <p className="mb-3 text-sm text-stone-600">
              The student copies this private link and sends it to their training supervisor. It opens the Evaluation Instrument for Student-Intern without a login.
              Message the student when they tell you they are near the end of the internship.
            </p>
            {!evalsOpen && (
              <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                {intern.status === "NOT_YET_STARTED"
                  ? "OJT is not yet started. The student cannot copy this link until the Certificate of Enrollment is uploaded, OJT has started, the HTE is selected, and the MOA PDF is uploaded."
                  : `${EVALUATIONS_LOCKED_MESSAGE} The student cannot copy this link until then.`}
              </p>
            )}
            {evalsOpen && <div className="mb-3 rounded-lg bg-stone-50 px-3 py-2 font-mono text-xs break-all">{link}</div>}
            <div className="flex flex-wrap items-center gap-2">
              {evalsOpen && (
                <>
                  <ActionButton action={sendSupervisorLinkToStudent.bind(null, intern.id)} className="btn-secondary btn-sm">
                    Send link to student (Messages)
                  </ActionButton>
                  <CopyButton text={link} />
                </>
              )}
              <a href={`/evaluate/${intern.supervisorToken}`} target="_blank" className="btn-secondary btn-sm">
                Preview form
              </a>
              {intern.studentInternEval &&
                (linkOpen ? (
                  <ActionButton action={setSupervisorEditable.bind(null, intern.id, false)}>Lock link</ActionButton>
                ) : (
                  !siSigned && <ActionButton action={setSupervisorEditable.bind(null, intern.id, true)}>Let supervisor edit again</ActionButton>
                ))}
              <ActionButton
                action={regenerateLink.bind(null, intern.id)}
                confirm="Create a new link? The current link will stop working."
              >
                New link
              </ActionButton>
            </div>
            <p className="mt-3 text-xs text-stone-500">
              {intern.linkSentAt ? `Link sent in Messages ${formatDateTime(intern.linkSentAt)}. ` : ""}
              {intern.studentInternEval && (linkOpen ? "The supervisor can still edit their answers." : "Submitted — the link is now read-only.")}
            </p>
          </div>

          <div className="card space-y-5">
            <h2 className="font-semibold">Evaluations</h2>
            {FORMS.map((form) => {
              const status = formStatus(intern, form);
              const upload = intern.uploads.find((u) => u.form === form);
              const submitted =
                form === "STUDENT_INTERN" ? intern.studentInternEval : form === "TRAINING_SUPERVISOR" ? intern.supervisorEval : intern.hteEval;
              const pdf = `/api/pdf/${intern.id}/${SLUG_OF[form]}`;
              return (
                <div key={form} className="border-t border-stone-100 pt-4 first:border-0 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold">{FORM_LABELS[form]}</h3>
                      {submitted && <p className="text-xs text-stone-500">Submitted {formatDateTime(submitted.updatedAt)}</p>}
                    </div>
                    <StatusBadge status={status} />
                  </div>
                  <div className="mt-2">
                    <EvaluationSummary intern={intern} form={form} />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Link href={`/adviser/interns/${intern.id}/enter/${SLUG_OF[form]}`} className="btn-primary btn-sm">
                      {submitted ? "Edit answers" : "Enter answers"}
                    </Link>
                    <a href={pdf} target="_blank" className="btn-secondary btn-sm">
                      {submitted ? "View PDF" : "View blank form"}
                    </a>
                    {submitted && (
                      <a href={`${pdf}?download=1`} className="btn-secondary btn-sm">
                        Download PDF
                      </a>
                    )}
                    {form === "STUDENT_INTERN" && submitted && (
                      <a href={mailto(intern.user.email, notice.subject, notice.body)} className="btn-secondary btn-sm">
                        Email student it’s ready
                      </a>
                    )}
                    {submitted && !upload && (
                      <ActionButton
                        action={clearEvaluation.bind(null, intern.id, form)}
                        className="btn-danger btn-sm"
                        confirm="Delete these answers so the form can be filled out again?"
                      >
                        Clear answers
                      </ActionButton>
                    )}
                  </div>
                  {submitted && (
                    <div className="mt-3 rounded-lg bg-stone-50 p-3">
                      {upload ? (
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span>
                            Signed copy:{" "}
                            <a href={`/api/uploads/${upload.id}`} target="_blank" className="link">
                              {upload.fileName}
                            </a>{" "}
                            <span className="text-xs text-stone-500">({formatDateTime(upload.uploadedAt)})</span>
                          </span>
                          <ActionButton
                            action={adviserDeleteSigned.bind(null, upload.id)}
                            className="btn-danger btn-sm"
                            confirm="Remove the signed copy?"
                          >
                            Remove
                          </ActionButton>
                        </div>
                      ) : (
                        <div className="text-sm">
                          <p className="mb-2 text-stone-600">No signed copy yet. The student uploads it, or you can upload it here.</p>
                          <SignedUploadForm
                            action={adviserUploadSigned.bind(null, intern.id, form)}
                            form={form}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <div className="card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Certificate of Enrollment</h2>
              {intern.cocStoredName ? <Pill tone="emerald">Uploaded</Pill> : <Pill tone="amber">Waiting for student</Pill>}
            </div>
            {intern.cocFileName ? (
              <p className="text-sm">
                <a href={`/api/interns/${intern.id}/coc`} target="_blank" className="link">
                  {intern.cocFileName}
                </a>
              </p>
            ) : (
              <p className="text-sm text-stone-600">The student has not uploaded a Certificate of Enrollment PDF yet.</p>
            )}
            {intern.cocUploadedAt && (
              <p className="text-xs text-stone-500">Uploaded {formatDateTime(intern.cocUploadedAt)}</p>
            )}
          </div>

          <div className="card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">HTE MOA check</h2>
              {intern.hteMoaConfirmedAt ? (
                <Pill tone="emerald">Student confirmed</Pill>
              ) : intern.hteNotPlacedYet ? (
                <Pill tone="amber">Not placed yet</Pill>
              ) : (
                <Pill tone="amber">Waiting for student</Pill>
              )}
            </div>
            {intern.hteNotPlacedYet && !intern.hteMoaConfirmedAt ? (
              <p className="text-sm text-stone-600">The student said they have not been placed at an HTE yet.</p>
            ) : (
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="text-xs text-stone-500">HTE in directory</dt>
                  <dd className="font-medium text-stone-900">{intern.hte?.name ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Directory MOA</dt>
                  <dd className={intern.hte && hteIsActive(intern.hte) ? "text-emerald-800" : "text-amber-800"}>
                    {intern.hte
                      ? hteIsActive(intern.hte)
                        ? `Active${intern.hte.dateNotarized ? ` · notarized ${formatMoaDate(intern.hte.dateNotarized)}` : ""}`
                        : hteInactiveReason(intern.hte)
                      : "No HTE selected"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Directory MOA PDF</dt>
                  <dd>
                    {intern.hte?.moaFileName ? (
                      <a href={`/api/htes/${intern.hte.id}/moa`} target="_blank" className="link">
                        {intern.hte.moaFileName}
                      </a>
                    ) : (
                      "Not uploaded"
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Student MOA PDF</dt>
                  <dd>
                    {intern.studentMoaFileName ? (
                      <a href={`/api/interns/${intern.id}/student-moa`} target="_blank" className="link">
                        {intern.studentMoaFileName}
                      </a>
                    ) : (
                      "Not uploaded"
                    )}
                  </dd>
                </div>
                {intern.hteMoaConfirmedAt && (
                  <p className="text-xs text-stone-500">Confirmed {formatDateTime(intern.hteMoaConfirmedAt)}</p>
                )}
              </dl>
            )}
            <p className="text-xs text-stone-500">
              Compare the student PDF with the directory copy. Saving is blocked for the student if the HTE is missing or the MOA is inactive.
            </p>
          </div>

          <div className="card">
            <h2 className="mb-4 font-semibold">Student & internship details</h2>
            <ActionForm action={updateIntern.bind(null, intern.id)} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">Last name</label>
                  <input name="lastName" className="input" defaultValue={intern.user.lastName} required />
                </div>
                <div>
                  <label className="label">First name</label>
                  <input name="firstName" className="input" defaultValue={intern.user.firstName} required />
                </div>
                <div>
                  <label className="label">Middle name</label>
                  <input name="middleName" className="input" defaultValue={intern.user.middleName ?? ""} />
                </div>
                <div>
                  <label className="label">Student email</label>
                  <input name="email" type="email" className="input" defaultValue={intern.user.email ?? ""} />
                </div>
              </div>
              <InternshipFields
                hteNames={hteNames}
                values={{
                  hteName: intern.hte?.name,
                  hteAddress: intern.hte?.address,
                  hteNature: intern.hte?.natureOfBusiness,
                  jobDescription: intern.jobDescription,
                  supervisorName: intern.supervisorName,
                  supervisorPosition: intern.supervisorPosition,
                  supervisorEmail: intern.supervisorEmail,
                }}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">OJT status</label>
                  <select name="status" className="input" defaultValue={intern.status}>
                    <option value="NOT_YET_STARTED">Not yet started</option>
                    <option value="ONGOING">On-going</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="DROPPED">Dropped</option>
                  </select>
                  <p className="hint">Use Not yet started if the student is still enrolled but OJT has not begun.</p>
                </div>
                <div className="mt-6 text-sm text-stone-600">
                  Portfolio {hasAllSignedCopies(intern) ? "received" : "pending"}
                  <p className="hint">Checked automatically when all 3 signed evaluation copies are uploaded.</p>
                </div>
              </div>
              <button className="btn-primary">Save details</button>
            </ActionForm>
          </div>

          <div id="messages" className="card scroll-mt-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-semibold">Messages with student</h2>
              {unreadFromStudent && <Pill tone="amber">New</Pill>}
            </div>
            <MessageThread
              messages={messages}
              viewerRole="ADVISER"
              send={sendMessageToStudent.bind(null, intern.id)}
              placeholder="Write a reply or note to the student…"
              emptyText="No messages yet."
            />
          </div>

          <div className="card">
            <h2 className="mb-3 font-semibold">Account</h2>
            {intern.user.tempPassword && (
              <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <div className="font-medium">First login not completed yet</div>
                <p className="mt-1">
                  The student still has a temporary password. Send it to them by email. After they log in and change it, they still upload a Certificate of Enrollment PDF, then confirm their HTE and MOA or mark that they are not yet placed.
                  {!intern.user.email && " Add their email in Student & internship details first."}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span>
                    Temporary password: <code className="font-mono font-semibold">{intern.user.tempPassword}</code>
                  </span>
                  <CopyButton text={intern.user.tempPassword} label="Copy password" />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {intern.user.email ? (
                    <>
                      <ActionButton
                        action={sendStudentLoginEmail.bind(null, intern.id)}
                        confirm={`Send temporary password email directly to ${intern.user.email}?`}
                        className="btn-primary btn-sm"
                      >
                        Send login email
                      </ActionButton>
                      <MailtoButton
                        href={mailto(
                          intern.user.email,
                          loginEmail.subject,
                          loginEmail.body,
                        )}
                      >
                        Open email draft
                      </MailtoButton>
                    </>
                  ) : (
                    <span className="text-stone-500">No student email on file.</span>
                  )}
                </div>
              </div>
            )}
            {!intern.user.tempPassword && intern.user.mustChangePassword && (
              <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <div className="font-medium">First login not completed yet</div>
                <p className="mt-1">
                  This student was added before temporary passwords were saved, so it can&apos;t be shown. Generate a new one to
                  copy or email it. After they log in and change it, they still upload a Certificate of Enrollment PDF, then confirm
                  their HTE and MOA or mark that they are not yet placed.
                </p>
                <div className="mt-2">
                  <ActionButton
                    action={resetStudentPassword.bind(null, intern.id)}
                    className="btn-primary btn-sm"
                    confirm="Generate a new temporary password for this student? Their old one will stop working."
                  >
                    Generate temporary password
                  </ActionButton>
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {intern.user.email && smtpReady && (
                <ActionButton
                  action={resetAndEmailStudentPassword.bind(null, intern.id)}
                  confirm={`Generate a new temporary password and email it to ${intern.user.email}? Their current password will stop working.`}
                  className="btn-primary btn-sm"
                >
                  Reset &amp; email new password
                </ActionButton>
              )}
              <ActionButton
                action={resetStudentPassword.bind(null, intern.id)}
                confirm="Generate a new random temporary password for this student?"
              >
                Reset password
              </ActionButton>
              <ActionButton
                action={removeIntern.bind(null, intern.id)}
                className="btn-danger btn-sm"
                confirm="Remove this student from the section? Their evaluations in this section will be deleted."
              >
                Remove from section
              </ActionButton>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
