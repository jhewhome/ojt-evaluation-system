import "server-only";
import { db } from "./db";
import { listName } from "./data";
import { FORM_LABELS, type FormKey } from "./forms";

export type SubmissionGroup = "eval" | "signed" | "hte";

export type AdviserSubmission = {
  id: string;
  group: SubmissionGroup;
  title: string;
  detail: string;
  internId: string;
  studentName: string;
  studentNumber: string;
  sectionName: string;
  at: Date;
  isNew: boolean;
  signedCopy: boolean | null;
  href: string;
};

export type AlertItem = {
  id: string;
  title: string;
  detail: string;
  href: string;
  at: string;
};

function later(a: Date, b: Date) {
  return a > b ? a : b;
}

function isAfterSeen(at: Date, seenAt: Date | null) {
  return !seenAt || at > seenAt;
}

function isTrackedNew(at: Date, seenAt: Date | null, alertsFromAt: Date | null) {
  if (alertsFromAt && at <= alertsFromAt) return false;
  return isAfterSeen(at, seenAt);
}

export async function ensureAlertsFromAt(userId: string, current: Date | null | undefined) {
  if (current) return current;
  const now = new Date();
  await db.user.update({ where: { id: userId }, data: { alertsFromAt: now } });
  return now;
}

function signedLabel(form: string) {
  if (form === "STUDENT_INTERN") return FORM_LABELS.STUDENT_INTERN;
  if (form === "TRAINING_SUPERVISOR") return FORM_LABELS.TRAINING_SUPERVISOR;
  return FORM_LABELS.HTE;
}

export async function loadAdviserSubmissions(ownerId: string, alertsFromAt: Date | null): Promise<AdviserSubmission[]> {
  const interns = await db.intern.findMany({
    where: { section: { ownerId } },
    include: {
      user: true,
      section: true,
      hte: true,
      studentInternEval: true,
      supervisorEval: true,
      hteEval: true,
      uploads: true,
    },
  });

  const rows: AdviserSubmission[] = [];
  for (const intern of interns) {
    const base = {
      internId: intern.id,
      studentName: listName(intern.user),
      studentNumber: intern.user.username,
      sectionName: intern.section.name,
      href: `/adviser/interns/${intern.id}`,
    };
    const signed = (form: FormKey) => intern.uploads.some((u) => u.form === form);

    if (intern.studentInternEval) {
      const at = later(intern.studentInternEval.submittedAt, intern.studentInternEval.updatedAt);
      rows.push({
        ...base,
        id: `eval-si-${intern.studentInternEval.id}`,
        group: "eval",
        title: intern.section.allowStudentSelfEncode
          ? "Student-Intern evaluation submitted"
          : "Student-Intern evaluation submitted by the training supervisor",
        detail: `Evaluator: ${intern.studentInternEval.evaluatorName}${intern.hte?.name ? ` · ${intern.hte.name}` : ""}`,
        at,
        isNew: isAfterSeen(at, intern.adviserSeenAt),
        signedCopy: signed("STUDENT_INTERN"),
      });
    }
    if (intern.supervisorEval) {
      const at = later(intern.supervisorEval.submittedAt, intern.supervisorEval.updatedAt);
      rows.push({
        ...base,
        id: `eval-ts-${intern.supervisorEval.id}`,
        group: "eval",
        title: "Training Supervisor evaluation submitted by the student",
        detail: intern.hte?.name ? intern.hte.name : "HTE not listed",
        at,
        isNew: isTrackedNew(at, intern.adviserSeenAt, alertsFromAt),
        signedCopy: signed("TRAINING_SUPERVISOR"),
      });
    }
    if (intern.hteEval) {
      const at = later(intern.hteEval.submittedAt, intern.hteEval.updatedAt);
      rows.push({
        ...base,
        id: `eval-hte-${intern.hteEval.id}`,
        group: "eval",
        title: "HTE evaluation submitted by the student",
        detail: intern.hte?.name ? intern.hte.name : "HTE not listed",
        at,
        isNew: isTrackedNew(at, intern.adviserSeenAt, alertsFromAt),
        signedCopy: signed("HTE"),
      });
    }
    for (const upload of intern.uploads) {
      rows.push({
        ...base,
        id: `signed-${upload.id}`,
        group: "signed",
        title: `Signed copy uploaded: ${signedLabel(upload.form)}`,
        detail: upload.fileName,
        at: upload.uploadedAt,
        isNew: isTrackedNew(upload.uploadedAt, intern.adviserSeenAt, alertsFromAt),
        signedCopy: true,
      });
    }
    if (intern.cocUploadedAt) {
      rows.push({
        ...base,
        id: `coc-${intern.id}`,
        group: "hte",
        title: "Certificate of Enrollment uploaded by the student",
        detail: intern.cocFileName || "Certificate of Enrollment PDF uploaded",
        at: intern.cocUploadedAt,
        isNew: isTrackedNew(intern.cocUploadedAt, intern.adviserSeenAt, alertsFromAt),
        signedCopy: null,
      });
    }
    if (intern.hteMoaConfirmedAt) {
      rows.push({
        ...base,
        id: `moa-${intern.id}`,
        group: "hte",
        title: "HTE selected and MOA PDF uploaded by the student",
        detail: intern.hte?.name
          ? `${intern.hte.name}${intern.studentMoaFileName ? ` · ${intern.studentMoaFileName}` : ""}`
          : intern.studentMoaFileName || "MOA PDF uploaded",
        at: intern.hteMoaConfirmedAt,
        isNew: isTrackedNew(intern.hteMoaConfirmedAt, intern.adviserSeenAt, alertsFromAt),
        signedCopy: null,
      });
    }
    if (intern.hteNotPlacedYet) {
      const at = intern.hteNotPlacedAt ?? intern.updatedAt;
      rows.push({
        ...base,
        id: `not-placed-${intern.id}`,
        group: "hte",
        title: "Student marked not yet placed at an HTE",
        detail: "Evaluations stay locked until an HTE is selected and the MOA PDF is uploaded.",
        at,
        isNew: intern.hteNotPlacedAt ? isTrackedNew(at, intern.adviserSeenAt, alertsFromAt) : false,
        signedCopy: null,
      });
    }
  }

  return rows.sort((a, b) => {
    if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
    return b.at.getTime() - a.at.getTime();
  });
}

export async function loadAdviserAlerts(ownerId: string, alertsFromAt: Date | null) {
  const [submissions, messages] = await Promise.all([
    loadAdviserSubmissions(ownerId, alertsFromAt),
    db.internMessage.findMany({
      where: {
        fromRole: "STUDENT",
        readAt: null,
        intern: { section: { ownerId } },
      },
      include: { intern: { include: { user: true, section: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const items: AlertItem[] = [
    ...messages.map((message) => ({
      id: `msg-${message.id}`,
      title: "New message from a student",
      detail: `${listName(message.intern.user)} · ${message.intern.section.name}`,
      href: `/adviser/interns/${message.internId}#messages`,
      at: message.createdAt.toISOString(),
    })),
    ...submissions
      .filter((row) => row.isNew)
      .map((row) => ({
        id: row.id,
        title: row.title,
        detail: `${row.studentName} · ${row.sectionName}`,
        href: row.href,
        at: row.at.toISOString(),
      })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1));

  return {
    count: items.length,
    newEvaluations: submissions.filter((row) => row.group === "eval" && row.isNew).length,
    newSubmissions: submissions.filter((row) => row.isNew).length,
    unreadMessages: messages.length,
    items,
  };
}

export async function loadStudentAlerts(userId: string, alertsFromAt: Date | null) {
  const interns = await db.intern.findMany({
    where: { userId },
    include: {
      section: true,
      studentInternEval: true,
      messages: { where: { fromRole: "ADVISER", readAt: null }, orderBy: { createdAt: "desc" } },
    },
  });

  const items: AlertItem[] = [];
  for (const intern of interns) {
    for (const message of intern.messages) {
      items.push({
        id: `msg-${message.id}`,
        title: "New reply from your adviser",
        detail: intern.section.name,
        href: "/student#messages",
        at: message.createdAt.toISOString(),
      });
    }
    if (intern.studentInternEval) {
      const at = later(intern.studentInternEval.submittedAt, intern.studentInternEval.updatedAt);
      if (isTrackedNew(at, intern.studentSeenAt, alertsFromAt)) {
        items.push({
          id: `eval-${intern.studentInternEval.id}`,
          title: "Your training supervisor submitted the Student-Intern evaluation",
          detail: "Download the PDF, print it, and upload the signed copy.",
          href: "/student",
          at: at.toISOString(),
        });
      }
    }
  }

  items.sort((a, b) => (a.at < b.at ? 1 : -1));
  return {
    count: items.length,
    unreadMessages: items.filter((item) => item.id.startsWith("msg-")).length,
    items,
  };
}
