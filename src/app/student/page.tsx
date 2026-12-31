import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { EVALUATIONS_LOCKED_MESSAGE, formStatus, hasAllSignedCopies, internEvaluationsReady, internInclude, internNeedsCoc, internNeedsHteConfirm, internOjtStatusLabel, internOjtStatusTone, supervisorLink } from "@/lib/data";
import { formatMoaDate, hteInactiveReason, hteIsActive } from "@/lib/hte-moa";
import { listVisibleHteNames } from "@/lib/hte-list";
import { FORM_LABELS, SLUG_OF, type FormKey } from "@/lib/forms";
import { sendMessageToAdviser, studentUploadSigned, updateMyInternship, uploadMyCoc } from "@/app/actions/student";
import { ActionForm } from "@/components/action-form";
import { InternshipFields } from "@/components/internship-fields";
import { MessageThread } from "@/components/message-thread";
import { CopyButton } from "@/components/client-widgets";
import { SignedUploadForm } from "@/components/signed-upload";
import { PageHeader, Pill, StatusBadge, StudentDashboardIntro } from "@/components/ui";

const FORMS: FormKey[] = ["STUDENT_INTERN", "TRAINING_SUPERVISOR", "HTE"];

const WHO_FILLS: Record<FormKey, string> = {
  STUDENT_INTERN: "Filled out by your training supervisor. Copy the link below and send it to them. No login is needed.",
  TRAINING_SUPERVISOR: "You fill this out about your training supervisor.",
  HTE: "You fill this out about your host training establishment.",
};

export default async function StudentHome({ searchParams }: PageProps<"/student">) {
  const user = await requireStudent();
  const { saved } = await searchParams;
  const interns = await db.intern.findMany({
    where: { userId: user.id },
    include: { ...internInclude, messages: { orderBy: { createdAt: "asc" } } },
    orderBy: { createdAt: "desc" },
  });
  if (interns.some(internNeedsCoc)) redirect("/student/upload-coc");
  if (interns.some(internNeedsHteConfirm)) redirect("/student/confirm-hte");
  const unreadInternIds = interns
    .filter((i) => i.messages.some((m) => m.fromRole === "ADVISER" && !m.readAt))
    .map((i) => i.id);
  if (unreadInternIds.length) {
    await db.internMessage.updateMany({
      where: { internId: { in: unreadInternIds }, fromRole: "ADVISER", readAt: null },
      data: { readAt: new Date() },
    });
  }
  const newSupervisorEval = interns.some(
    (intern) =>
      intern.studentInternEval &&
      (!intern.studentSeenAt || intern.studentInternEval.submittedAt > intern.studentSeenAt || intern.studentInternEval.updatedAt > intern.studentSeenAt),
  );
  if (interns.length) {
    await db.intern.updateMany({ where: { userId: user.id }, data: { studentSeenAt: new Date() } });
  }
  const hteNamesByIntern = Object.fromEntries(
    await Promise.all(
      interns.map(async (intern) => [
        intern.id,
        await listVisibleHteNames({
          program: intern.section.program,
          collegeId: intern.section.collegeId,
          keepName: intern.hte?.name,
        }),
      ]),
    ),
  ) as Record<string, string[]>;

  return (
    <>
      <PageHeader title={`Hi, ${user.firstName}!`} />
      <StudentDashboardIntro studentNumber={user.username} />

      {user.mustChangePassword && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          You are still using a temporary password.{" "}
          <Link href="/account" className="font-medium underline">
            Change your password
          </Link>
          .
        </div>
      )}
      {saved && (
        <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {saved === "hte-moa"
            ? "HTE and MOA saved. Your adviser can now compare the uploaded PDF with the directory."
            : saved === "coc"
              ? "Certificate of Enrollment saved. Your adviser can now check the uploaded PDF."
              : "Evaluation saved. You can now download the PDF and print it."}
        </div>
      )}
      {unreadInternIds.length > 0 && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Your adviser sent you a new message. Open Messages below to read and reply.
        </div>
      )}
      {newSupervisorEval && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Your training supervisor submitted the Student-Intern evaluation. Download the PDF, print it, and upload the signed copy.
        </div>
      )}
      {interns.length === 0 && (
        <div className="card text-sm text-stone-600">You are not enrolled in an OJT section yet. Ask your internship adviser to add you.</div>
      )}

      {interns.map((intern) => {
        const needsDetails = !intern.hte || !intern.supervisorName || !intern.supervisorEmail;
        const moaReason = intern.hte ? hteInactiveReason(intern.hte) : null;
        const evalsOpen = internEvaluationsReady(intern);
        return (
          <section key={intern.id} className="mb-10">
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
                      ? "Your OJT is not yet started. Evaluations and the supervisor link stay closed until your Certificate of Enrollment is uploaded, you choose your HTE, and you upload the MOA PDF."
                      : `${EVALUATIONS_LOCKED_MESSAGE} Choose your HTE in Internship details first. The supervisor link cannot be copied until then.`}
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
                          <Link href={`/student/${intern.id}/${SLUG_OF[form]}`} className="btn-primary btn-sm">
                            {status === "NOT_STARTED"
                              ? form === "STUDENT_INTERN"
                                ? "Encode from signed copy"
                                : "Fill out form"
                              : "Edit answers"}
                          </Link>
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
                              ? "Waiting for your Certificate of Enrollment."
                              : intern.status === "NOT_YET_STARTED"
                                ? "Waiting for OJT to start and your HTE to be selected."
                                : "Waiting for your HTE to be selected."}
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

                      {evalsOpen && status !== "NOT_STARTED" && (
                        <div className="mt-4 rounded-lg bg-stone-50 p-3 text-sm">
                          {upload ? (
                            <p>
                              Signed copy uploaded:{" "}
                              <a href={`/api/uploads/${upload.id}`} target="_blank" className="link">
                                {upload.fileName}
                              </a>
                            </p>
                          ) : (
                            <p className="mb-2 text-stone-600">
                              After it is signed, scan or photograph the signed pages and upload them here (PDF, JPG, or PNG, up to 10 MB).
                            </p>
                          )}
                          <div className={upload ? "mt-2" : ""}>
                            <SignedUploadForm
                              action={studentUploadSigned.bind(null, intern.id, form)}
                              replace={!!upload}
                              form={form}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="space-y-4 lg:col-span-2">
                <div className="card">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h3 className="font-semibold">My internship details</h3>
                    {needsDetails && <Pill tone="amber">Please complete</Pill>}
                  </div>
                  <p className="mb-4 text-sm text-stone-600">
                    These details are printed on your forms. After your HTE is selected, copy the supervisor evaluation link on this page and send it to your training supervisor.
                  </p>
                  {intern.hteNotPlacedYet && (
                    <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                      You marked that you are not yet placed. Your OJT status is Not yet started. Choose your HTE and upload the MOA PDF when you start.
                    </p>
                  )}
                  {intern.cocFileName && (
                    <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                      Certificate of Enrollment:{" "}
                      <a href={`/api/interns/${intern.id}/coc`} target="_blank" className="link">
                        {intern.cocFileName}
                      </a>
                    </div>
                  )}
                  {intern.hte && (
                    <div className={`mb-3 rounded-lg border px-3 py-2 text-sm ${hteIsActive(intern.hte) ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
                      {hteIsActive(intern.hte)
                        ? `Directory MOA is active${intern.hte.dateNotarized ? ` · notarized ${formatMoaDate(intern.hte.dateNotarized)}` : ""}.`
                        : moaReason}
                      {intern.studentMoaFileName && (
                        <>
                          {" "}
                          Your MOA PDF:{" "}
                          <a href={`/api/interns/${intern.id}/student-moa`} target="_blank" className="link">
                            {intern.studentMoaFileName}
                          </a>
                        </>
                      )}
                    </div>
                  )}
                  <ActionForm action={uploadMyCoc.bind(null, intern.id)} className="mb-4 space-y-3">
                    <div>
                      <label className="label">Certificate of Enrollment PDF</label>
                      <input
                        name="cocPdf"
                        type="file"
                        accept=".pdf,application/pdf"
                        required={!intern.cocFileName}
                        className="w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-stone-100 file:px-3 file:py-1.5 file:text-sm"
                      />
                      <p className="hint">
                        {intern.cocFileName
                          ? `Current file: ${intern.cocFileName}. Upload a new PDF if you need to replace it.`
                          : "Upload a PDF copy of your Certificate of Enrollment."}
                      </p>
                    </div>
                    <button className="btn-secondary">Save certificate</button>
                  </ActionForm>
                  <ActionForm action={updateMyInternship.bind(null, intern.id)} className="space-y-3">
                    <InternshipFields
                      hteNames={hteNamesByIntern[intern.id] ?? []}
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
                    <div>
                      <label className="label">MOA PDF</label>
                      <input
                        name="moaPdf"
                        type="file"
                        accept=".pdf,application/pdf"
                        required={!intern.studentMoaFileName}
                        className="w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-stone-100 file:px-3 file:py-1.5 file:text-sm"
                      />
                      <p className="hint">
                        {intern.studentMoaFileName
                          ? `Current file: ${intern.studentMoaFileName}. Upload a new PDF if the HTE or MOA changed.`
                          : "Upload the MOA PDF of your HTE. Saving is blocked if the HTE is missing or the MOA is inactive."}
                      </p>
                    </div>
                    <button className="btn-primary">Save details</button>
                  </ActionForm>
                </div>
                <div className="card text-sm">
                  <h3 className="mb-2 font-semibold">Checklist</h3>
                  <ul className="space-y-1.5">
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
                <div className="card" id="messages">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="font-semibold">Messages to your adviser</h3>
                    {intern.messages.some((m) => m.fromRole === "ADVISER" && !m.readAt) && <Pill tone="amber">New reply</Pill>}
                  </div>
                  <MessageThread
                    messages={intern.messages}
                    viewerRole="STUDENT"
                    send={sendMessageToAdviser.bind(null, intern.id)}
                    placeholder="Write a note to your adviser (e.g. name correction, supervisor link, signed copy)…"
                    emptyText="No messages yet. Use this to message your adviser about your OJT evaluations."
                  />
                </div>
              </div>
            </div>
          </section>
        );
      })}
    </>
  );
}
