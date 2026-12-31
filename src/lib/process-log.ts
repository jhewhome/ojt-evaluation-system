import "server-only";
import { db } from "./db";
import { getSessionUser } from "./auth";
import { listName } from "./data";

export const PROCESS_LOG_CATEGORIES = [
  "LOGIN",
  "ACCOUNT",
  "ENROLLMENT",
  "CERTIFICATE",
  "HTE",
  "EVALUATION",
  "GRADE",
  "DELETE",
] as const;

export type ProcessLogCategory = (typeof PROCESS_LOG_CATEGORIES)[number];

export const PROCESS_LOG_CATEGORY_LABELS: Record<ProcessLogCategory, string> = {
  LOGIN: "Login",
  ACCOUNT: "Account",
  ENROLLMENT: "Enrollment",
  CERTIFICATE: "Certificate",
  HTE: "HTE",
  EVALUATION: "Evaluation",
  GRADE: "Grade",
  DELETE: "Delete",
};

export const PROCESS_LOG_ACTION_LABELS: Record<string, string> = {
  LOGIN_SUCCESS: "Logged in",
  LOGIN_FAILED: "Failed login",
  LOGOUT: "Logged out",
  PASSWORD_CHANGED: "Changed password",
  PASSWORD_SET: "Set first password",
  NAME_UPDATED: "Updated own name",
  ADVISER_SETUP: "Created first adviser account",
  ADVISER_CREATED: "Created adviser account",
  COORDINATOR_CREATED: "Created coordinator account",
  COORDINATOR_CHANGED: "Changed coordinator access",
  ADVISER_ADMIN_CHANGED: "Changed admin access",
  ADVISER_PASSWORD_RESET: "Reset adviser password",
  ADVISER_NAME_UPDATED: "Updated adviser name",
  STUDENT_PASSWORD_RESET: "Reset student password",
  LOGIN_EMAIL_SENT: "Sent login email",
  LOGIN_EMAIL_FAILED: "Login email failed",
  COLLEGE_ADDED: "Added college",
  PROGRAM_ADDED: "Added program",
  STUDENT_ADDED: "Added student",
  STUDENT_IMPORTED: "Imported students",
  STUDENT_PASTED: "Pasted students",
  DUPLICATE_SKIPPED: "Skipped duplicate student numbers",
  STUDENT_UPDATED: "Updated student record",
  SECTION_CREATED: "Created section",
  SECTION_UPDATED: "Updated section",
  COC_UPLOADED: "Uploaded Certificate of Enrollment",
  COC_REPLACED: "Replaced Certificate of Enrollment",
  HTE_CONFIRMED: "Confirmed HTE and MOA",
  HTE_NOT_PLACED: "Marked not yet placed",
  HTE_UPDATED: "Updated internship HTE",
  HTE_ADDED: "Added HTE",
  HTE_EDITED: "Edited HTE",
  HTE_IMPORTED: "Imported HTEs",
  HTE_MERGED: "Merged HTE",
  HTE_DUPLICATES_MERGED: "Merged duplicate HTEs",
  EVALUATION_SUBMITTED: "Submitted evaluation",
  EVALUATION_UPDATED: "Updated evaluation",
  EVALUATION_CLEARED: "Cleared evaluation",
  SIGNED_UPLOADED: "Uploaded signed copy",
  SIGNED_REPLACED: "Replaced signed copy",
  SUPERVISOR_LINK_SENT: "Sent supervisor link",
  SUPERVISOR_LINK_REGENERATED: "Regenerated supervisor link",
  SUPERVISOR_LINK_LOCK_CHANGED: "Changed supervisor link lock",
  GRADES_SAVED: "Saved grades",
  STUDENT_REMOVED: "Removed student from section",
  SECTION_DELETED: "Deleted section",
  SIGNED_DELETED: "Deleted signed copy",
  COLLEGE_DELETED: "Deleted college",
  PROGRAM_DELETED: "Deleted program",
};

export function isProcessLogCategory(value: string): value is ProcessLogCategory {
  return (PROCESS_LOG_CATEGORIES as readonly string[]).includes(value);
}

export function processLogActionLabel(action: string) {
  return PROCESS_LOG_ACTION_LABELS[action] ?? action;
}

export function processLogRoleLabel(role: string) {
  if (role === "COORDINATOR") return "Coordinator";
  if (role === "ADVISER") return "Adviser";
  if (role === "STUDENT") return "Student";
  if (role === "SUPERVISOR") return "Supervisor";
  return "Unknown";
}

export function processActorRole(user: { role: string; isCoordinator?: boolean | null }) {
  if (user.role === "ADVISER" && user.isCoordinator) return "COORDINATOR";
  return user.role;
}

type Actor = {
  id?: string | null;
  name: string;
  username: string;
  role: string;
};

type AdviserRef = {
  id: string;
  name: string;
  username: string;
};

function adviserFromUser(user: {
  id: string;
  username: string;
  firstName: string;
  middleName?: string | null;
  lastName: string;
}): AdviserRef {
  return { id: user.id, name: listName(user), username: user.username };
}

async function resolveAdviser(entry: {
  adviser?: AdviserRef | null;
  sectionId?: string | null;
  internId?: string | null;
  actor: Actor;
}): Promise<AdviserRef | null> {
  if (entry.adviser) return entry.adviser;
  if (entry.sectionId) {
    const section = await db.section.findUnique({
      where: { id: entry.sectionId },
      include: { owner: true },
    });
    if (section?.owner) return adviserFromUser(section.owner);
  }
  if (entry.internId) {
    const intern = await db.intern.findUnique({
      where: { id: entry.internId },
      include: { section: { include: { owner: true } } },
    });
    if (intern?.section.owner) return adviserFromUser(intern.section.owner);
  }
  if (entry.actor.role === "ADVISER" && entry.actor.id) {
    return { id: entry.actor.id, name: entry.actor.name, username: entry.actor.username };
  }
  if (entry.actor.role === "STUDENT" && entry.actor.id) {
    const internships = await db.intern.findMany({
      where: { userId: entry.actor.id },
      include: { section: { include: { owner: true } } },
    });
    const owners = new Map<string, AdviserRef>();
    for (const intern of internships) {
      if (intern.section.owner) owners.set(intern.section.owner.id, adviserFromUser(intern.section.owner));
    }
    if (owners.size === 1) return [...owners.values()][0];
  }
  return null;
}

export async function adviserLogRef(ownerId: string | null | undefined): Promise<AdviserRef | null> {
  if (!ownerId) return null;
  const owner = await db.user.findUnique({ where: { id: ownerId } });
  return owner ? adviserFromUser(owner) : null;
}

type InternRef = {
  id: string;
  sectionId: string;
  section: { name: string };
  user: { username: string; firstName: string; middleName?: string | null; lastName: string };
};

export function internLogTarget(intern: InternRef) {
  return {
    internId: intern.id,
    sectionId: intern.sectionId,
    sectionName: intern.section.name,
    studentNumber: intern.user.username,
    targetLabel: `${listName(intern.user)} (${intern.user.username})`,
  };
}

function actorFromUser(user: {
  id: string;
  username: string;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  role: string;
  isCoordinator?: boolean | null;
}): Actor {
  return {
    id: user.id,
    name: listName(user),
    username: user.username,
    role: processActorRole(user),
  };
}

export async function currentActor(): Promise<Actor | null> {
  const user = await getSessionUser();
  return user ? actorFromUser(user) : null;
}

export async function logProcess(entry: {
  category: ProcessLogCategory;
  action: string;
  actor?: Actor | null;
  targetLabel?: string | null;
  studentNumber?: string | null;
  sectionName?: string | null;
  internId?: string | null;
  sectionId?: string | null;
  adviser?: AdviserRef | null;
  detail?: string | null;
  success?: boolean;
}) {
  try {
    const actor =
      entry.actor ??
      (await currentActor()) ?? {
        name: "Unknown",
        username: "unknown",
        role: "ANONYMOUS",
      };
    const adviser = await resolveAdviser({ ...entry, actor });
    await db.processLog.create({
      data: {
        category: entry.category,
        action: entry.action,
        actorUserId: actor.id ?? null,
        actorName: actor.name,
        actorUsername: actor.username,
        actorRole: actor.role,
        adviserUserId: adviser?.id ?? null,
        adviserName: adviser?.name ?? null,
        adviserUsername: adviser?.username ?? null,
        targetLabel: entry.targetLabel ?? null,
        studentNumber: entry.studentNumber ?? null,
        sectionName: entry.sectionName ?? null,
        internId: entry.internId ?? null,
        sectionId: entry.sectionId ?? null,
        detail: entry.detail ?? null,
        success: entry.success ?? true,
      },
    });
  } catch {
    // Logging must not block the original action.
  }
}

export type ProcessLogFilters = {
  from?: string;
  to?: string;
  category?: string;
  actor?: string;
  adviser?: string;
  q?: string;
};

function dayStart(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dayEnd(value: string) {
  const date = new Date(`${value}T23:59:59.999`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function loadProcessLogs(filters: ProcessLogFilters, page: number, pageSize: number) {
  const from = filters.from ? dayStart(filters.from) : null;
  const to = filters.to ? dayEnd(filters.to) : null;
  const category = filters.category && isProcessLogCategory(filters.category) ? filters.category : undefined;
  const actor = filters.actor?.trim();
  const adviser = filters.adviser?.trim();
  const q = filters.q?.trim();

  const where = {
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: from } : {}),
            ...(to ? { lte: to } : {}),
          },
        }
      : {}),
    ...(category ? { category } : {}),
    ...(actor
      ? {
          OR: [{ actorName: { contains: actor } }, { actorUsername: { contains: actor } }],
        }
      : {}),
    ...(adviser ? { adviserUsername: adviser } : {}),
    ...(q
      ? {
          AND: [
            {
              OR: [
                { studentNumber: { contains: q } },
                { sectionName: { contains: q } },
                { targetLabel: { contains: q } },
                { detail: { contains: q } },
                { actorName: { contains: q } },
                { actorUsername: { contains: q } },
                { adviserName: { contains: q } },
                { adviserUsername: { contains: q } },
              ],
            },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    db.processLog.count({ where }),
    db.processLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return { total, rows };
}

export function processLogHref(page: number, filters: ProcessLogFilters) {
  const params = new URLSearchParams();
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.category) params.set("category", filters.category);
  if (filters.actor) params.set("actor", filters.actor);
  if (filters.adviser) params.set("adviser", filters.adviser);
  if (filters.q) params.set("q", filters.q);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/adviser/admin/logs?${query}` : "/adviser/admin/logs";
}
