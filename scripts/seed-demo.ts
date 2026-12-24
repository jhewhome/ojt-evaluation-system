// Fills a database with a demo section so the system can be tried out.
// Run against a separate file so your real data stays clean, e.g. in PowerShell:
//   $env:DATABASE_URL="file:./demo.db"; npx prisma db push; npx tsx ./scripts/seed-demo.ts
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";

const db = new PrismaClient();
const token = () => randomBytes(24).toString("base64url");

async function main() {
  const adviser = await db.user.upsert({
    where: { username: "demo@pup.edu.ph" },
    update: {},
    create: {
      role: "ADVISER",
      username: "demo@pup.edu.ph",
      email: "demo@pup.edu.ph",
      firstName: "Demo",
      lastName: "Adviser",
      passwordHash: await bcrypt.hash("demo1234", 10),
    },
  });

  const section = await db.section.create({
    data: {
      name: "DCPET 3-1",
      program: "Diploma in Computer Engineering Technology",
      schoolTerm: "2nd Semester",
      academicYear: "2025-2026",
      adviserNames: "Demo Adviser",
      ownerId: adviser.id,
    },
  });

  const htes = await Promise.all(
    [
      { name: "Cornersteel Systems Corporation", address: "Pasig City, Metro Manila", natureOfBusiness: "Manufacturing" },
      { name: "Knowles Training Institute", address: "Makati City, Metro Manila", natureOfBusiness: "Training and Development" },
    ].map((h) => db.hte.upsert({ where: { name: h.name }, update: {}, create: h })),
  );

  const students = [
    { no: "2023-00001-TG-0", last: "Adison", first: "Alliah Haz", middle: "Reyes", hte: 0, sup: "Edmund Valen Jr", pos: "Engineering Supervisor" },
    { no: "2023-00002-TG-0", last: "Alfaro", first: "Xander", middle: "Dela Cruz", hte: 1, sup: "Mark Erick V. Cabral", pos: "HR Officer" },
    { no: "2023-00003-TG-0", last: "Banzuela", first: "Nicole", middle: "Balila", hte: 1, sup: "Mark Erick V. Cabral", pos: "HR Officer" },
    { no: "2023-00004-TG-0", last: "Castro", first: "Jedi", middle: "Pantino", hte: null, sup: null, pos: null },
  ];

  for (const [i, s] of students.entries()) {
    const user = await db.user.upsert({
      where: { username: s.no },
      update: {},
      create: {
        role: "STUDENT",
        username: s.no,
        firstName: s.first,
        middleName: s.middle,
        lastName: s.last,
        email: `${s.first.split(" ")[0].toLowerCase()}@example.com`,
        passwordHash: await bcrypt.hash(s.no, 10),
        mustChangePassword: true,
      },
    });
    const intern = await db.intern.create({
      data: {
        sectionId: section.id,
        userId: user.id,
        hteId: s.hte === null ? null : htes[s.hte].id,
        supervisorName: s.sup,
        supervisorPosition: s.pos,
        supervisorEmail: s.sup ? `${s.sup.split(" ")[0].toLowerCase()}@example.com` : null,
        jobDescription: s.hte === null ? null : "Assists the team with daily technical tasks and documentation.",
        supervisorToken: token(),
        status: i < 3 ? "COMPLETED" : "ONGOING",
      },
    });

    if (i < 2) {
      await db.studentInternEvaluation.create({
        data: {
          internId: intern.id,
          ratings: JSON.stringify(i === 0 ? [8, 8, 8, 8, 8, 4, 4, 8, 8, 13, 4] : [10, 10, 10, 9, 9, 4, 4, 10, 9, 15, 5]),
          technicalSkills: JSON.stringify(["3D printing", "AutoCAD drafting", "Technical documentation"]),
          recommendation: "Keep developing confidence when presenting work to clients.",
          evaluatorName: s.sup!,
          evaluatorPosition: s.pos!,
          evaluatorEmail: `${s.sup!.split(" ")[0].toLowerCase()}@example.com`,
          evaluationDate: new Date(),
        },
      });
      await db.intern.update({ where: { id: intern.id }, data: { supervisorEditable: false } });
    }
    if (i < 3) {
      await db.supervisorEvaluation.create({
        data: {
          internId: intern.id,
          ratings: JSON.stringify(Array.from({ length: 27 }, (_, k) => (k % 4 === 0 ? 4 : 5))),
          remarks: JSON.stringify(Array(27).fill("")),
          comments: "My supervisor was approachable and gave clear instructions.",
        },
      });
      await db.hteEvaluation.create({
        data: {
          internId: intern.id,
          ratings: JSON.stringify([5, 5, 4, 5, 5, 5, 5, 4, 5]),
          remarks: JSON.stringify(Array(9).fill("")),
          strengths: "Well-structured internship program.",
          improvements: "More tasks related to our specialization.",
          recommendations: "Continue the good training practices.",
        },
      });
    }
  }
  console.log("Demo data created. Adviser login: demo@pup.edu.ph / demo1234. Student login: 2023-00001-TG-0 / 2023-00001-TG-0");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
