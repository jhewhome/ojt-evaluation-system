import "server-only";
import { db } from "./db";

export type CatalogProgram = {
  id: string;
  name: string;
  shortName: string | null;
  collegeId: string;
};

function normalizeCourse(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

const COURSE_ALIASES: Record<string, string> = {
  dict: "DIT",
  dit: "DIT",
  dcet: "DCPET",
  dcpet: "DCPET",
  dcvet: "DCVET",
  deet: "DEET",
  decet: "DECET",
  dmet: "DMET",
  dret: "DREMT",
  dremt: "DREMT",
  domt: "DOMT",
  dlomt: "DOMT",
  "domt lomt": "DOMT",
  "dom lomt": "DOMT",
  "domt lom": "DOMT",
  domtlomt: "DOMT",
  "diploma in information communication technology": "DIT",
  "diploma in information technology": "DIT",
  "diploma in computer engineering technology": "DCPET",
};

function findProgramByCode(code: string, programs: CatalogProgram[]) {
  const alias = COURSE_ALIASES[normalizeCourse(code)] ?? code;
  const n = normalizeCourse(alias);
  return (
    programs.find((p) => p.shortName && normalizeCourse(p.shortName) === n) ??
    programs.find((p) => normalizeCourse(p.name) === n) ??
    null
  );
}

/** Maps an Excel COURSE cell such as "Diploma in Information Technology" or "DCPET 3-1" to a catalog program. */
export function matchProgramFromCourse(course: string, programs: CatalogProgram[]) {
  return matchProgramsFromCourse(course, programs)[0] ?? null;
}

/** A COURSE cell may list more than one code, such as "DCPET / DIT". */
export function matchProgramsFromCourse(course: string, programs: CatalogProgram[]) {
  const raw = course.replace(/\s+/g, " ").trim();
  if (!raw) return [];
  const parts = raw.split(/\s*(?:\/|,|;|&|\band\b)\s*/i).filter(Boolean);
  const matched: CatalogProgram[] = [];
  for (const part of parts.length ? parts : [raw]) {
    const hit = matchOneCourse(part, programs);
    if (hit && !matched.some((p) => p.id === hit.id)) matched.push(hit);
  }
  if (matched.length === 0) {
    const whole = matchOneCourse(raw, programs);
    if (whole) matched.push(whole);
  }
  return matched;
}

function matchOneCourse(course: string, programs: CatalogProgram[]) {
  const raw = course.replace(/\s+/g, " ").trim();
  if (!raw) return null;
  const n = normalizeCourse(raw);

  const aliasHit = findProgramByCode(raw, programs);
  if (aliasHit) return aliasHit;

  const exact = programs.find((p) => normalizeCourse(p.name) === n);
  if (exact) return exact;

  const shortExact = programs.find((p) => p.shortName && normalizeCourse(p.shortName) === n);
  if (shortExact) return shortExact;

  const paren = raw.match(/\(([A-Za-z0-9-]+)\)/);
  if (paren) {
    const byCode = findProgramByCode(paren[1], programs);
    if (byCode) return byCode;
  }

  const prefix = raw.split(" ")[0];
  if (prefix) {
    const byPrefix = findProgramByCode(prefix, programs);
    if (byPrefix) return byPrefix;
  }

  const contained = programs.find((p) => {
    const name = normalizeCourse(p.name);
    return name.includes(n) || n.includes(name);
  });
  return contained ?? null;
}

export async function assignHteToProgram(hteId: string, programId: string) {
  await db.hteProgram.upsert({
    where: { hteId_programId: { hteId, programId } },
    create: { hteId, programId, assigned: true },
    update: { assigned: true },
  });
}

export async function assignHteForInternProgram(hteId: string, programName: string) {
  const program = await db.program.findUnique({ where: { name: programName } });
  if (!program) return;
  await assignHteToProgram(hteId, program.id);
}

export async function copyHteVisibility(fromId: string, toId: string) {
  if (fromId === toId) return;
  const [source, target] = await Promise.all([
    db.hte.findUnique({ where: { id: fromId }, include: { programs: true, colleges: true } }),
    db.hte.findUnique({ where: { id: toId }, include: { programs: true, colleges: true } }),
  ]);
  if (!source || !target) return;
  if (source.visibleToAll && !target.visibleToAll) {
    await db.hte.update({ where: { id: toId }, data: { visibleToAll: true } });
  }
  const targetPrograms = new Map(target.programs.map((p) => [p.programId, p]));
  for (const link of source.programs) {
    const existing = targetPrograms.get(link.programId);
    if (!existing) {
      await db.hteProgram.create({
        data: { hteId: toId, programId: link.programId, assigned: link.assigned },
      });
    } else if (link.assigned && !existing.assigned) {
      await db.hteProgram.update({
        where: { hteId_programId: { hteId: toId, programId: link.programId } },
        data: { assigned: true },
      });
    }
  }
  const targetColleges = new Set(target.colleges.map((c) => c.collegeId));
  for (const link of source.colleges) {
    if (!targetColleges.has(link.collegeId)) {
      await db.hteCollege.create({ data: { hteId: toId, collegeId: link.collegeId } });
    }
  }
}

function ids(fd: FormData, key: string) {
  return [...new Set(fd.getAll(key).map((v) => String(v).trim()).filter(Boolean))];
}

/** Adds checked courses and departments without removing assignments already saved on the HTE. */
export async function mergeHteVisibilityFromForm(hteId: string, fd: FormData) {
  const assigned = ids(fd, "assignedProgramIds");
  const extraPrograms = ids(fd, "visibleProgramIds").filter((id) => !assigned.includes(id));
  const extraColleges = ids(fd, "visibleCollegeIds");
  if (fd.get("visibleToAll") === "on") {
    await db.hte.update({ where: { id: hteId }, data: { visibleToAll: true } });
  }
  for (const programId of assigned) await assignHteToProgram(hteId, programId);
  for (const programId of extraPrograms) {
    const existing = await db.hteProgram.findUnique({
      where: { hteId_programId: { hteId, programId } },
    });
    if (!existing) await db.hteProgram.create({ data: { hteId, programId, assigned: false } });
  }
  for (const collegeId of extraColleges) {
    await db.hteCollege.upsert({
      where: { hteId_collegeId: { hteId, collegeId } },
      create: { hteId, collegeId },
      update: {},
    });
  }
}

export async function saveHteVisibility(hteId: string, fd: FormData) {
  const assigned = ids(fd, "assignedProgramIds");
  const extraPrograms = ids(fd, "visibleProgramIds").filter((id) => !assigned.includes(id));
  const extraColleges = ids(fd, "visibleCollegeIds");
  const visibleToAll = fd.get("visibleToAll") === "on";

  const [programCount, collegeCount] = await Promise.all([
    db.program.count({ where: { id: { in: [...assigned, ...extraPrograms] } } }),
    db.college.count({ where: { id: { in: extraColleges } } }),
  ]);
  if (programCount !== assigned.length + extraPrograms.length) {
    throw new Error("One of the selected courses is no longer in the catalog.");
  }
  if (collegeCount !== extraColleges.length) {
    throw new Error("One of the selected departments is no longer in the catalog.");
  }

  await db.$transaction([
    db.hte.update({ where: { id: hteId }, data: { visibleToAll } }),
    db.hteProgram.deleteMany({ where: { hteId } }),
    db.hteCollege.deleteMany({ where: { hteId } }),
    ...assigned.map((programId) => db.hteProgram.create({ data: { hteId, programId, assigned: true } })),
    ...extraPrograms.map((programId) => db.hteProgram.create({ data: { hteId, programId, assigned: false } })),
    ...extraColleges.map((collegeId) => db.hteCollege.create({ data: { hteId, collegeId } })),
  ]);
}

export async function backfillHteCoursesFromInterns() {
  const interns = await db.intern.findMany({
    where: { hteId: { not: null } },
    select: { hteId: true, section: { select: { program: true } } },
  });
  for (const intern of interns) {
    if (intern.hteId) await assignHteForInternProgram(intern.hteId, intern.section.program);
  }
}
