import "server-only";
import { db } from "./db";

type CatalogCollegeSeed = {
  name: string;
  shortName: string;
  programs: { name: string; shortName: string }[];
};

/** PUP Sta. Mesa colleges and courses used for section setup and HTE assignment. */
export const PUP_CATALOG: CatalogCollegeSeed[] = [
  {
    name: "College of Accountancy and Finance",
    shortName: "CAF",
    programs: [
      { name: "Bachelor of Science in Accountancy", shortName: "BSA" },
      { name: "Bachelor of Science in Business Administration Major in Financial Management", shortName: "BSBAFM" },
      { name: "Bachelor of Science in Management Accounting", shortName: "BSMA" },
    ],
  },
  {
    name: "College of Architecture and Fine Arts",
    shortName: "CAFA",
    programs: [
      { name: "Bachelor of Science in Architecture", shortName: "BS-ARCHI" },
      { name: "Bachelor of Science in Interior Design", shortName: "BSID" },
      { name: "Bachelor of Science in Environmental Planning", shortName: "BSEP" },
    ],
  },
  {
    name: "College of Arts and Letters",
    shortName: "CAL",
    programs: [
      { name: "Batsilyer ng Artes sa Filipinolohiya", shortName: "ABF" },
      { name: "Bachelor of Arts in Philosophy", shortName: "AB-PHILO" },
      { name: "Bachelor of Arts in English Language Studies", shortName: "ABELS" },
      { name: "Bachelor of Arts in Literary and Cultural Studies", shortName: "ABLCS" },
      { name: "Bachelor of Performing Arts major in Theater Arts", shortName: "BPEA" },
    ],
  },
  {
    name: "College of Business Administration",
    shortName: "CBA",
    programs: [
      { name: "Bachelor of Science in Business Administration major in Marketing Management", shortName: "BSBA-MM" },
      { name: "Bachelor of Science in Business Administration major in Human Resource Management", shortName: "BSBAHRM" },
      { name: "Bachelor of Science in Entrepreneurship", shortName: "BSENTREP" },
      { name: "Bachelor of Science in Office Administration", shortName: "BSOA" },
    ],
  },
  {
    name: "College of Communication",
    shortName: "COC",
    programs: [
      { name: "Bachelor in Advertising and Public Relations", shortName: "BAPR" },
      { name: "Bachelor of Arts in Broadcasting", shortName: "BABR" },
      { name: "Bachelor of Arts in Communication Research", shortName: "BACR" },
      { name: "Bachelor of Arts in Journalism", shortName: "BAJ" },
    ],
  },
  {
    name: "College of Computer and Information Sciences",
    shortName: "CCIS",
    programs: [
      { name: "Bachelor of Science in Computer Science", shortName: "BSCS" },
      { name: "Bachelor of Science in Information Technology", shortName: "BSIT" },
    ],
  },
  {
    name: "College of Education",
    shortName: "COED",
    programs: [
      { name: "Bachelor of Elementary Education", shortName: "BEED" },
      { name: "Bachelor of Technology and Livelihood Education major in Home Economics", shortName: "BTLEDHE" },
      { name: "Bachelor of Technology and Livelihood Education major in Industrial Arts", shortName: "BTLEDIA" },
      { name: "Bachelor of Technology and Livelihood Education major in Information and Communication Technology", shortName: "BTLEDICT" },
      { name: "Bachelor of Secondary Education major in English", shortName: "BSEDEN" },
      { name: "Bachelor of Secondary Education major in Filipino", shortName: "BSEDFL" },
      { name: "Bachelor of Secondary Education major in Mathematics", shortName: "BSEDMT" },
      { name: "Bachelor of Secondary Education major in Social Studies", shortName: "BSEDSS" },
      { name: "Bachelor of Secondary Education major in Science", shortName: "BSEDSC" },
      { name: "Bachelor of Library and Information Science", shortName: "BLIS" },
      { name: "Bachelor of Early Childhood Education", shortName: "BECED" },
    ],
  },
  {
    name: "College of Engineering",
    shortName: "CE",
    programs: [
      { name: "Bachelor of Science in Civil Engineering", shortName: "BSCE" },
      { name: "Bachelor of Science in Computer Engineering", shortName: "BSCPE" },
      { name: "Bachelor of Science in Electrical Engineering", shortName: "BSEE" },
      { name: "Bachelor of Science in Electronics Engineering", shortName: "BS-ECE" },
      { name: "Bachelor of Science in Industrial Engineering", shortName: "BSIE" },
      { name: "Bachelor of Science in Mechanical Engineering", shortName: "BSME" },
      { name: "Bachelor of Science in Railway Engineering Management", shortName: "BSREM" },
    ],
  },
  {
    name: "College of Human Kinetics",
    shortName: "CHK",
    programs: [
      { name: "Bachelor of Physical Education", shortName: "BPED" },
      { name: "Bachelor of Science in Exercises and Sports Sciences", shortName: "BSESS" },
    ],
  },
  {
    name: "College of Political Science and Public Administration",
    shortName: "CPSPA",
    programs: [
      { name: "Bachelor of Arts in Political Science", shortName: "BAPS" },
      { name: "Bachelor of Public Administration", shortName: "BPA" },
      { name: "Bachelor of Arts in Political Economy", shortName: "BAPE" },
      { name: "Bachelor of Public Administration with Specialization in Fiscal Administration", shortName: "BPAFA" },
    ],
  },
  {
    name: "College of Science",
    shortName: "CS",
    programs: [
      { name: "Bachelor of Science in Biology", shortName: "BSBIO" },
      { name: "Bachelor of Science in Chemistry", shortName: "BSCHEM" },
      { name: "Bachelor of Science in Mathematics", shortName: "BSMATH" },
      { name: "Bachelor of Science in Applied Mathematics", shortName: "BSAPMATH" },
      { name: "Bachelor of Science in Statistics", shortName: "BSSTAT" },
      { name: "Bachelor of Science in Physics", shortName: "BSPHY" },
      { name: "Bachelor of Science in Nutrition and Dietetics", shortName: "BSND" },
      { name: "Bachelor of Science in Food Technology", shortName: "BSFT" },
    ],
  },
  {
    name: "College of Social Sciences and Development",
    shortName: "CSSD",
    programs: [
      { name: "Bachelor of Arts in History", shortName: "BAH" },
      { name: "Bachelor of Science in Economics", shortName: "BSE" },
      { name: "Bachelor of Science in Psychology", shortName: "BSPSY" },
      { name: "Bachelor of Arts in Sociology", shortName: "ABS" },
      { name: "Bachelor of Science in Cooperatives", shortName: "BSC" },
      { name: "Bachelor of Arts in Philippine Studies", shortName: "BAPHS" },
    ],
  },
  {
    name: "College of Tourism, Hospitality and Transportation Management",
    shortName: "CTHTM",
    programs: [
      { name: "Bachelor of Science in Hospitality Management", shortName: "BSHM" },
      { name: "Bachelor of Science in Tourism Management", shortName: "BSTM" },
      { name: "Bachelor of Science in Transportation Management", shortName: "BSTRM" },
    ],
  },
  {
    name: "Institute of Technology",
    shortName: "ITECH",
    programs: [
      { name: "Diploma in Information Technology", shortName: "DIT" },
      { name: "Diploma in Office Management Technology", shortName: "DOMT" },
      { name: "Diploma in Computer Engineering Technology", shortName: "DCPET" },
      { name: "Diploma in Electrical Engineering Technology", shortName: "DEET" },
      { name: "Diploma in Electronics Engineering Technology", shortName: "DECET" },
      { name: "Diploma in Mechanical Engineering Technology", shortName: "DMET" },
      { name: "Diploma in Civil Engineering Technology", shortName: "DCVET" },
      { name: "Diploma in Railway Engineering Management Technology", shortName: "DREMT" },
    ],
  },
  {
    name: "Open University System",
    shortName: "OUS",
    programs: [
      { name: "Bachelor of Science in Office Administration (Open University)", shortName: "BSOA-OUS" },
      { name: "Bachelor of Science in Entrepreneurship (Open University)", shortName: "BSENTREP-OUS" },
      { name: "Bachelor of Science in Business Administration major in Human Resource Management (Open University)", shortName: "BSBAHRM-OUS" },
      { name: "Bachelor of Science in Business Administration major in Marketing Management (Open University)", shortName: "BSBA-MM-OUS" },
      { name: "Bachelor of Arts in Broadcasting (Open University)", shortName: "BABR-OUS" },
      { name: "Bachelor of Public Administration (Open University)", shortName: "BPA-OUS" },
      { name: "Bachelor of Public Administration major in Public Financial Management", shortName: "BPAPFM" },
      { name: "Bachelor of Science in Tourism Management (Open University)", shortName: "BSTM-OUS" },
      { name: "Bachelor of Public Administration with Specialization in Fiscal Administration (Open University)", shortName: "BPAFA-OUS" },
    ],
  },
];

/**
 * Ensures the PUP college and course catalog exists, and promotes the
 * earliest adviser to Admin if no admin exists yet.
 */
export async function ensureDefaultCatalog() {
  for (const college of PUP_CATALOG) {
    const saved = await db.college.upsert({
      where: { name: college.name },
      update: { shortName: college.shortName },
      create: { name: college.name, shortName: college.shortName },
    });
    for (const program of college.programs) {
      await db.program.upsert({
        where: { name: program.name },
        update: { shortName: program.shortName, collegeId: saved.id },
        create: { name: program.name, shortName: program.shortName, collegeId: saved.id },
      });
    }
  }
  if ((await db.user.count({ where: { role: "ADVISER", isAdmin: true } })) === 0) {
    const first = await db.user.findFirst({ where: { role: "ADVISER" }, orderBy: { createdAt: "asc" } });
    if (first) await db.user.update({ where: { id: first.id }, data: { isAdmin: true } });
  }
}

export function isDiplomaProgram(program: { name: string }) {
  return /^diploma\b/i.test(program.name.trim());
}

export async function getCollegesWithPrograms(opts?: { diplomasOnly?: boolean }) {
  await ensureDefaultCatalog();
  const colleges = await db.college.findMany({
    orderBy: { name: "asc" },
    include: {
      programs: { orderBy: { name: "asc" } },
      _count: { select: { sections: true } },
    },
  });
  if (!opts?.diplomasOnly) return colleges;
  return colleges
    .map((college) => ({
      ...college,
      programs: college.programs.filter(isDiplomaProgram),
    }))
    .filter((college) => college.programs.length > 0);
}

export async function getProgramGroups() {
  const colleges = await getCollegesWithPrograms({ diplomasOnly: true });
  return colleges.map((c) => ({
    collegeId: c.id,
    collegeName: c.name,
    shortName: c.shortName,
    programs: c.programs.map((p) => ({ id: p.id, name: p.name, shortName: p.shortName })),
  }));
}
