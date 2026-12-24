// Renders the three forms with sample answers so the layout can be checked without the web app.
// Run: npx tsx --conditions=react-server scripts/preview-pdfs.ts [outputDir]
import fs from "fs";
import path from "path";
import { buildDoc, renderPdf } from "../src/lib/pdf";
import type { FullIntern } from "../src/lib/data";
import type { FormKey } from "../src/lib/forms";

const now = new Date();
const sample = {
  id: "sample",
  user: { firstName: "Alliah Haz", middleName: "Santos", lastName: "Adison" },
  section: {
    name: "DCPET 3-1",
    program: "Diploma in Computer Engineering Technology",
    schoolTerm: "2nd Semester",
    academicYear: "2024-2025",
    adviserNames: "Jerome De Guzman",
    coordinatorName: "",
  },
  hte: {
    name: "Cornersteel System Corporation",
    address: "123 Sample St., Quezon City",
    natureOfBusiness: "Manufacturing",
  },
  jobDescription: "Assists the engineering team with 3D printing, CAD drafting, and documentation of project deliverables.",
  supervisorName: "Edmund Valen Jr",
  supervisorPosition: "Engineering Supervisor",
  supervisorEmail: "edmund@example.com",
  uploads: [],
  studentInternEval: {
    ratings: JSON.stringify([8, 9, 10, 8, 9, 4, 4.5, 9, 9, 13, 5]),
    technicalSkills: JSON.stringify(["3D printing and prototyping", "AutoCAD drafting", "Technical documentation"]),
    jobDescription: null,
    recommendation:
      "Continue building confidence in handling client-facing tasks. Explore advanced CAD tools and keep practicing documentation discipline.",
    evaluatorName: "Edmund Valen Jr",
    evaluatorPosition: "Engineering Supervisor",
    evaluatorEmail: "edmund@example.com",
    evaluationDate: now,
    signature: null,
  },
  supervisorEval: {
    ratings: JSON.stringify(Array.from({ length: 27 }, (_, i) => 5 - (i % 3))),
    remarks: JSON.stringify(Array.from({ length: 27 }, (_, i) => (i % 7 === 0 ? "Very helpful" : ""))),
    comments:
      "My supervisor was very approachable and made it easy to ask questions. Regular check-ins kept us on track and gave timely feedback.",
  },
  hteEval: {
    ratings: JSON.stringify([5, 5, 4, 5, 5, 5, 4, 3, 5]),
    remarks: JSON.stringify(["", "Clear orientation", "", "", "", "", "", "", ""]),
    strengths: "Highly hands-on in supporting interns, even in a hybrid setup.",
    improvements: "Release of allowance is sometimes delayed.",
    recommendations: "Give the interns their allowance on time.",
  },
} as unknown as FullIntern;

async function main() {
  const out = process.argv[2] ?? path.join(process.cwd(), "storage", "preview");
  fs.mkdirSync(out, { recursive: true });
  for (const form of ["STUDENT_INTERN", "TRAINING_SUPERVISOR", "HTE"] as FormKey[]) {
    const pdf = await renderPdf(buildDoc(sample, form));
    const file = path.join(out, `${form}.pdf`);
    fs.writeFileSync(file, pdf);
    console.log("wrote", file);
  }
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
