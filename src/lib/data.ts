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

export function formStatus(intern: FullIntern, form: FormKey): FormStatus {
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

export function isCleared(intern: FullIntern) {
  return hasAllSignedCopies(intern);
}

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
