// Writes the tabulation workbook for a section without going through the web app.
// Run: npx tsx --conditions=react-server scripts/export-tabulation.ts [outputDir]
import fs from "fs";
import path from "path";
import { db } from "../src/lib/db";
import { internInclude } from "../src/lib/data";
import { buildTabulation, tabulationFileName } from "../src/lib/tabulation";

async function main() {
  const out = process.argv[2] ?? path.join(process.cwd(), "storage", "preview");
  fs.mkdirSync(out, { recursive: true });
  for (const section of await db.section.findMany()) {
    const interns = await db.intern.findMany({ where: { sectionId: section.id }, include: internInclude });
    const file = path.join(out, tabulationFileName(section, section.adviserNames));
    fs.writeFileSync(file, Buffer.from(await buildTabulation(section, interns)));
    console.log("wrote", file);
  }
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
