import "server-only";
import { db } from "./db";
import type { FormKey } from "./forms";

type NameParts = { firstName: string; middleName?: string | null; lastName: string };

/** "Adison, Alliah Haz" — the format used in the tabulation sheet. */
export function listName(u: NameParts) {
  return `${u.lastName}, ${[u.firstName, u.middleName].filter(Boolean).join(" ")}`;
}

/** "Alliah Haz Adison" with the middle name shortened to an initial. */
export function fullName(u: NameParts) {
  const mi = u.middleName ? `${u.middleName.trim()[0]}.` : "";
  return [u.firstName, mi, u.lastName].filter(Boolean).join(" ");
}

export const internInclude = {
  user: true,
  section: { include: { college: true } },
  hte: true,
  studentInternEval: true,
  supervisorEval: true,
  hteEval: true,
  uploads: true,
} as const;

export async function getIntern(id: string) {
  return db.intern.findUnique({ where: { id }, include: internInclude });
}

export type FullIntern = NonNullable<Awaited<ReturnType<typeof getIntern>>>;

export type FormStatus = "NOT_STARTED" | "SUBMITTED" | "SIGNED";

export function formStatus(
  intern: {
    uploads: { form: string }[];
    studentInternEval: unknown;
    supervisorEval: unknown;
    hteEval: unknown;
  },
  form: FormKey,
): FormStatus {
  if (intern.uploads.some((u) => u.form === form)) return "SIGNED";
  const submitted =
    form === "STUDENT_INTERN"
      ? intern.studentInternEval
      : form === "TRAINING_SUPERVISOR"
        ? intern.supervisorEval
        : intern.hteEval;
  return submitted ? "SUBMITTED" : "NOT_STARTED";
}

const SIGNED_FORMS: FormKey[] = ["STUDENT_INTERN", "TRAINING_SUPERVISOR", "HTE"];

/** Portfolio is received once all 3 signed evaluation copies are uploaded. */
export function hasAllSignedCopies(intern: { uploads: { form: string }[] }) {
  return SIGNED_FORMS.every((form) => intern.uploads.some((u) => u.form === form));
}

export function isCleared(intern: { uploads: { form: string }[] }) {
  return hasAllSignedCopies(intern);
}

export const INTERN_OJT_STATUSES = ["NOT_YET_STARTED", "ONGOING", "COMPLETED", "DROPPED"] as const;
export type InternOjtStatus = (typeof INTERN_OJT_STATUSES)[number];

export function isInternOjtStatus(value: string): value is InternOjtStatus {
  return (INTERN_OJT_STATUSES as readonly string[]).includes(value);
}

export function internOjtStatusLabel(status: string) {
  if (status === "NOT_YET_STARTED") return "Not yet started";
  if (status === "COMPLETED") return "Completed";
  if (status === "DROPPED") return "Dropped";
  return "On-going OJT";
}

export function internOjtStatusTone(status: string): "stone" | "amber" | "emerald" | "red" {
  if (status === "DROPPED") return "red";
  if (status === "NOT_YET_STARTED") return "stone";
  if (status === "COMPLETED") return "emerald";
  return "amber";
}

/** Students still in the subject must upload a Certificate of Enrollment PDF after first login. */
export function internNeedsCoc(intern: { status: string; cocStoredName: string | null }) {
  if (intern.status === "COMPLETED" || intern.status === "DROPPED") return false;
  return !intern.cocStoredName;
}

/** Students still in the subject must confirm an active HTE and upload the MOA PDF after first login. */
export function internNeedsHteConfirm(intern: {
  status: string;
  hteId: string | null;
  studentMoaStoredName: string | null;
  hteMoaConfirmedAt: Date | null;
  hteNotPlacedYet: boolean;
  cocStoredName: string | null;
}) {
  if (intern.status === "COMPLETED" || intern.status === "DROPPED") return false;
  if (!intern.cocStoredName) return false;
  if (intern.hteNotPlacedYet) return false;
  return !intern.hteId || !intern.studentMoaStoredName || !intern.hteMoaConfirmedAt;
}

/** Evaluations and the supervisor link stay closed until OJT is on-going and the student has an HTE. */
export function internEvaluationsReady(intern: {
  status: string;
  hteId: string | null;
  hteNotPlacedYet: boolean;
  cocStoredName: string | null;
}) {
  if (intern.status === "NOT_YET_STARTED") return false;
  if (intern.status !== "COMPLETED" && intern.status !== "DROPPED" && !intern.cocStoredName) return false;
  return Boolean(intern.hteId) && !intern.hteNotPlacedYet;
}

export const EVALUATIONS_LOCKED_MESSAGE =
  "Evaluations become available after your Certificate of Enrollment is uploaded, OJT has started, your HTE is selected, and the MOA PDF is uploaded.";

export function appUrl() {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** Address students and supervisors can open. Local testing still emails the live site. */
export function publicAppUrl() {
  return (process.env.PUBLIC_APP_URL || process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function supervisorLink(intern: { supervisorToken: string }) {
  return `${publicAppUrl()}/evaluate/${intern.supervisorToken}`;
}
