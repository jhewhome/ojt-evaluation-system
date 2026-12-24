import "server-only";
import { db } from "./db";

const DEFAULT_COLLEGE = { name: "Institute of Technology", shortName: "ITECH" };
const DEFAULT_PROGRAMS = [
  { name: "Diploma in Computer Engineering Technology", shortName: "DCPET" },
  { name: "Diploma in Electronics Engineering Technology", shortName: "DECET" },
  { name: "Diploma in Information Technology", shortName: "DIT" },
];

/**
 * Ensures ITECH and the 3 default diploma programs exist, and promotes the
 * earliest adviser to Admin if no admin exists yet (for existing databases).
 */
export async function ensureDefaultCatalog() {
  if ((await db.college.count()) === 0) {
    const college = await db.college.create({ data: DEFAULT_COLLEGE });
    for (const p of DEFAULT_PROGRAMS) {
      await db.program.upsert({
        where: { name: p.name },
        update: {},
        create: { ...p, collegeId: college.id },
      });
    }
  }
  if ((await db.user.count({ where: { role: "ADVISER", isAdmin: true } })) === 0) {
    const first = await db.user.findFirst({ where: { role: "ADVISER" }, orderBy: { createdAt: "asc" } });
    if (first) await db.user.update({ where: { id: first.id }, data: { isAdmin: true } });
  }
}

export async function getCollegesWithPrograms() {
  await ensureDefaultCatalog();
  return db.college.findMany({
    orderBy: { name: "asc" },
    include: {
      programs: { orderBy: { name: "asc" } },
      _count: { select: { sections: true } },
    },
  });
}

export async function getProgramGroups() {
  const colleges = await getCollegesWithPrograms();
  return colleges.map((c) => ({
    collegeId: c.id,
    collegeName: c.name,
    shortName: c.shortName,
    programs: c.programs.map((p) => ({ id: p.id, name: p.name, shortName: p.shortName })),
  }));
}
