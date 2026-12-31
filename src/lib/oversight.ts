import "server-only";
import { db } from "./db";
import {
  internEvaluationsReady,
  internNeedsCoc,
  internNeedsHteConfirm,
  listName,
} from "./data";
import type { FormKey } from "./forms";

const FORMS: FormKey[] = ["STUDENT_INTERN", "TRAINING_SUPERVISOR", "HTE"];

export const OVERSIGHT_BACKLOGS = [
  "password",
  "notStarted",
  "missingCoc",
  "notPlaced",
  "missingHte",
  "evalsOpen",
  "missingSigned",
] as const;

export type OversightBacklog = (typeof OVERSIGHT_BACKLOGS)[number];

export const OVERSIGHT_BACKLOG_LABELS: Record<OversightBacklog, string> = {
  password: "Password not set",
  notStarted: "Not yet started",
  missingCoc: "Missing COC",
  notPlaced: "Not yet placed",
  missingHte: "HTE not confirmed",
  evalsOpen: "Evaluations open",
  missingSigned: "Signed copies missing",
};

export type StaffRole = "COORDINATOR" | "ADMIN" | "ADVISER";

export function staffRole(user: { isCoordinator?: boolean | null; isAdmin?: boolean | null }): StaffRole {
  if (user.isCoordinator) return "COORDINATOR";
  if (user.isAdmin) return "ADMIN";
  return "ADVISER";
}

export function staffRoleLabel(user: { isCoordinator?: boolean | null; isAdmin?: boolean | null }) {
  if (user.isCoordinator) return "Coordinator";
  if (user.isAdmin) return "Admin";
  return "Adviser";
}

export function isOversightBacklog(value: string): value is OversightBacklog {
  return (OVERSIGHT_BACKLOGS as readonly string[]).includes(value);
}

type InternRow = {
  id: string;
  status: string;
  hteId: string | null;
  studentMoaStoredName: string | null;
  hteMoaConfirmedAt: Date | null;
  hteNotPlacedYet: boolean;
  cocStoredName: string | null;
  user: { username: string; firstName: string; middleName: string | null; lastName: string; mustChangePassword: boolean };
  hte: { name: string } | null;
  supervisorName: string | null;
  studentInternEval: unknown;
  supervisorEval: unknown;
  hteEval: unknown;
  uploads: { form: string }[];
};

export type InternBacklogState = {
  password: boolean;
  notStarted: boolean;
  missingCoc: boolean;
  notPlaced: boolean;
  missingHte: boolean;
  evalsOpen: boolean;
  missingSigned: boolean;
  any: boolean;
};

export function internBacklogs(intern: InternRow): InternBacklogState {
  const dropped = intern.status === "DROPPED";
  const completed = intern.status === "COMPLETED";
  const password = Boolean(intern.user.mustChangePassword) && !dropped;
  const notStarted = intern.status === "NOT_YET_STARTED";
  const missingCoc = internNeedsCoc(intern);
  const notPlaced = intern.hteNotPlacedYet && !dropped && !completed;
  const missingHte = internNeedsHteConfirm(intern);
  const ready = internEvaluationsReady(intern);
  const submitted = FORMS.every((form) => internFormStatus(intern, form) !== "NOT_STARTED");
  const evalsOpen = ready && !submitted && !dropped;
  const missingSigned = ready && !internCleared(intern) && !dropped;
  const any = password || notStarted || missingCoc || notPlaced || missingHte || evalsOpen || missingSigned;
  return { password, notStarted, missingCoc, notPlaced, missingHte, evalsOpen, missingSigned, any };
}

export function internBacklogLabels(intern: InternRow) {
  const flags = internBacklogs(intern);
  return OVERSIGHT_BACKLOGS.filter((key) => flags[key]).map((key) => OVERSIGHT_BACKLOG_LABELS[key]);
}

function internFormStatus(intern: InternRow, form: FormKey) {
  if (intern.uploads.some((upload) => upload.form === form)) return "SIGNED" as const;
  const submitted =
    form === "STUDENT_INTERN" ? intern.studentInternEval : form === "TRAINING_SUPERVISOR" ? intern.supervisorEval : intern.hteEval;
  return submitted ? ("SUBMITTED" as const) : ("NOT_STARTED" as const);
}

function internCleared(intern: InternRow) {
  return FORMS.every((form) => intern.uploads.some((upload) => upload.form === form));
}

export type OversightCounts = {
  sections: number;
  activeSections: number;
  archivedSections: number;
  students: number;
  notStarted: number;
  ongoing: number;
  completed: number;
  dropped: number;
  missingCoc: number;
  notPlaced: number;
  missingHte: number;
  evalsOpen: number;
  missingSigned: number;
  password: number;
  cleared: number;
  backlog: number;
};

function emptyCounts(): OversightCounts {
  return {
    sections: 0,
    activeSections: 0,
    archivedSections: 0,
    students: 0,
    notStarted: 0,
    ongoing: 0,
    completed: 0,
    dropped: 0,
    missingCoc: 0,
    notPlaced: 0,
    missingHte: 0,
    evalsOpen: 0,
    missingSigned: 0,
    password: 0,
    cleared: 0,
    backlog: 0,
  };
}

function addInternCounts(counts: OversightCounts, intern: InternRow) {
  counts.students += 1;
  if (intern.status === "NOT_YET_STARTED") counts.notStarted += 1;
  else if (intern.status === "COMPLETED") counts.completed += 1;
  else if (intern.status === "DROPPED") counts.dropped += 1;
  else counts.ongoing += 1;
  const flags = internBacklogs(intern);
  if (flags.missingCoc) counts.missingCoc += 1;
  if (flags.notPlaced) counts.notPlaced += 1;
  if (flags.missingHte) counts.missingHte += 1;
  if (flags.evalsOpen) counts.evalsOpen += 1;
  if (flags.missingSigned) counts.missingSigned += 1;
  if (flags.password) counts.password += 1;
  if (flags.any) counts.backlog += 1;
  if (internCleared(intern)) counts.cleared += 1;
}

export type OversightStaffRow = {
  id: string;
  name: string;
  username: string;
  email: string | null;
  role: StaffRole;
  roleLabel: string;
  mustChangePassword: boolean;
  createdAt: Date;
  lastLoginAt: Date | null;
  counts: OversightCounts;
};

export type OversightSectionRow = {
  id: string;
  name: string;
  program: string;
  schoolTerm: string;
  academicYear: string;
  adviserNames: string;
  archived: boolean;
  ownerId: string;
  ownerName: string;
  ownerUsername: string;
  ownerRoleLabel: string;
  counts: OversightCounts;
};

export type OversightFilters = {
  staff: string;
  year: string;
  backlog: OversightBacklog | "";
  q: string;
};

const internSelect = {
  id: true,
  status: true,
  hteId: true,
  studentMoaStoredName: true,
  hteMoaConfirmedAt: true,
  hteNotPlacedYet: true,
  cocStoredName: true,
  supervisorName: true,
  user: { select: { username: true, firstName: true, middleName: true, lastName: true, mustChangePassword: true } },
  hte: { select: { name: true } },
  studentInternEval: { select: { id: true } },
  supervisorEval: { select: { id: true } },
  hteEval: { select: { id: true } },
  uploads: { select: { form: true } },
} as const;

async function lastLogins(userIds: string[]) {
  if (userIds.length === 0) return new Map<string, Date>();
  const rows = await db.processLog.groupBy({
    by: ["actorUserId"],
    where: { action: "LOGIN_SUCCESS", actorUserId: { in: userIds } },
    _max: { createdAt: true },
  });
  return new Map(rows.filter((row) => row.actorUserId && row._max.createdAt).map((row) => [row.actorUserId as string, row._max.createdAt as Date]));
}

export function oversightHref(filters: Partial<OversightFilters> = {}) {
  const params = new URLSearchParams();
  if (filters.staff) params.set("staff", filters.staff);
  if (filters.year) params.set("year", filters.year);
  if (filters.backlog) params.set("backlog", filters.backlog);
  if (filters.q) params.set("q", filters.q);
  const query = params.toString();
  return query ? `/adviser/admin/oversight?${query}` : "/adviser/admin/oversight";
}

export async function loadOversight(filters: OversightFilters) {
  const staff = await db.user.findMany({
    where: { role: "ADVISER" },
    orderBy: [{ isCoordinator: "desc" }, { isAdmin: "desc" }, { lastName: "asc" }, { firstName: "asc" }],
    include: {
      sections: {
        include: { interns: { select: internSelect } },
        orderBy: [{ archived: "asc" }, { academicYear: "desc" }, { name: "asc" }],
      },
    },
  });
  const logins = await lastLogins(staff.map((person) => person.id));

  const staffRows: OversightStaffRow[] = staff.map((person) => {
    const counts = emptyCounts();
    for (const section of person.sections) {
      counts.sections += 1;
      if (section.archived) counts.archivedSections += 1;
      else counts.activeSections += 1;
      for (const intern of section.interns) addInternCounts(counts, intern);
    }
    return {
      id: person.id,
      name: listName(person),
      username: person.username,
      email: person.email,
      role: staffRole(person),
      roleLabel: staffRoleLabel(person),
      mustChangePassword: person.mustChangePassword,
      createdAt: person.createdAt,
      lastLoginAt: logins.get(person.id) ?? null,
      counts,
    };
  });

  const years = [...new Set(staff.flatMap((person) => person.sections.map((section) => section.academicYear)))].sort().reverse();
  const query = filters.q.trim().toLowerCase();

  const sectionRows: OversightSectionRow[] = staff.flatMap((person) =>
    person.sections.map((section) => {
      const counts = emptyCounts();
      counts.sections = 1;
      if (section.archived) counts.archivedSections = 1;
      else counts.activeSections = 1;
      for (const intern of section.interns) addInternCounts(counts, intern);
      return {
        id: section.id,
        name: section.name,
        program: section.program,
        schoolTerm: section.schoolTerm,
        academicYear: section.academicYear,
        adviserNames: section.adviserNames,
        archived: section.archived,
        ownerId: person.id,
        ownerName: listName(person),
        ownerUsername: person.username,
        ownerRoleLabel: staffRoleLabel(person),
        counts,
      };
    }),
  );

  const matchingOwnerIds = new Set(
    sectionRows
      .filter((row) => `${row.name} ${row.program} ${row.adviserNames}`.toLowerCase().includes(query))
      .map((row) => row.ownerId),
  );
  const visibleStaff = staffRows.filter((row) => {
    if (filters.staff && row.id !== filters.staff) return false;
    if (filters.backlog && row.counts[filters.backlog] === 0) return false;
    if (!query) return true;
    const staffMatch = `${row.name} ${row.username} ${row.email ?? ""} ${row.roleLabel}`.toLowerCase().includes(query);
    return staffMatch || matchingOwnerIds.has(row.id);
  });

  const visibleSections = sectionRows.filter((row) => {
    if (filters.staff && row.ownerId !== filters.staff) return false;
    if (filters.year && row.academicYear !== filters.year) return false;
    if (filters.backlog && row.counts[filters.backlog] === 0) return false;
    if (!query) return true;
    return `${row.name} ${row.program} ${row.adviserNames} ${row.ownerName} ${row.ownerUsername}`.toLowerCase().includes(query);
  });

  const totals = emptyCounts();
  for (const row of staffRows) {
    totals.sections += row.counts.sections;
    totals.activeSections += row.counts.activeSections;
    totals.archivedSections += row.counts.archivedSections;
    totals.students += row.counts.students;
    totals.notStarted += row.counts.notStarted;
    totals.ongoing += row.counts.ongoing;
    totals.completed += row.counts.completed;
    totals.dropped += row.counts.dropped;
    totals.missingCoc += row.counts.missingCoc;
    totals.notPlaced += row.counts.notPlaced;
    totals.missingHte += row.counts.missingHte;
    totals.evalsOpen += row.counts.evalsOpen;
    totals.missingSigned += row.counts.missingSigned;
    totals.password += row.counts.password;
    totals.cleared += row.counts.cleared;
    totals.backlog += row.counts.backlog;
  }

  return {
    staff: staffRows,
    visibleStaff,
    sections: sectionRows,
    visibleSections,
    years,
    totals,
    staffCount: staffRows.length,
    coordinatorCount: staffRows.filter((row) => row.role === "COORDINATOR").length,
    adminCount: staffRows.filter((row) => row.role === "ADMIN").length,
    adviserCount: staffRows.filter((row) => row.role === "ADVISER").length,
  };
}

export async function loadOversightStaff(id: string) {
  const person = await db.user.findFirst({
    where: { id, role: "ADVISER" },
    include: {
      sections: {
        include: { interns: { select: internSelect } },
        orderBy: [{ archived: "asc" }, { academicYear: "desc" }, { name: "asc" }],
      },
    },
  });
  if (!person) return null;
  const logins = await lastLogins([person.id]);
  const counts = emptyCounts();
  const sections = person.sections.map((section) => {
    const sectionCounts = emptyCounts();
    sectionCounts.sections = 1;
    if (section.archived) sectionCounts.archivedSections = 1;
    else sectionCounts.activeSections = 1;
    counts.sections += 1;
    if (section.archived) counts.archivedSections += 1;
    else counts.activeSections += 1;
    for (const intern of section.interns) {
      addInternCounts(counts, intern);
      addInternCounts(sectionCounts, intern);
    }
    return { ...section, counts: sectionCounts };
  });
  return {
    id: person.id,
    name: listName(person),
    fullName: [person.firstName, person.middleName, person.lastName].filter(Boolean).join(" "),
    username: person.username,
    email: person.email,
    roleLabel: staffRoleLabel(person),
    mustChangePassword: person.mustChangePassword,
    createdAt: person.createdAt,
    lastLoginAt: logins.get(person.id) ?? null,
    counts,
    sections,
  };
}

export async function loadOversightSection(id: string) {
  const section = await db.section.findUnique({
    where: { id },
    include: {
      owner: true,
      interns: {
        include: {
          user: true,
          hte: true,
          studentInternEval: true,
          supervisorEval: true,
          hteEval: true,
          uploads: true,
        },
      },
    },
  });
  if (!section) return null;
  const interns = [...section.interns].sort((a, b) => listName(a.user).localeCompare(listName(b.user)));
  const counts = emptyCounts();
  counts.sections = 1;
  if (section.archived) counts.archivedSections = 1;
  else counts.activeSections = 1;
  for (const intern of interns) {
    addInternCounts(counts, {
      ...intern,
      user: {
        username: intern.user.username,
        firstName: intern.user.firstName,
        middleName: intern.user.middleName,
        lastName: intern.user.lastName,
        mustChangePassword: intern.user.mustChangePassword,
      },
      hte: intern.hte ? { name: intern.hte.name } : null,
    });
  }
  return { section, owner: section.owner, interns, counts };
}

export async function loadOversightIntern(id: string) {
  const intern = await db.intern.findUnique({
    where: { id },
    include: {
      user: true,
      hte: true,
      studentInternEval: true,
      supervisorEval: true,
      hteEval: true,
      uploads: true,
      section: { include: { owner: true } },
    },
  });
  if (!intern) return null;
  return intern;
}
