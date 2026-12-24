import "server-only";
import ExcelJS from "exceljs";
import { listName, type FullIntern } from "./data";
import { parseJson } from "./forms";

type SectionWeights = {
  name: string;
  subjectCode?: string | null;
  classStandingWeight: number;
  portfolioWeight: number;
  supervisorWeight: number;
};

const FILL_INPUT: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF3CD" } };
const FILL_CALC: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF2F2F2" } };
const FILL_HEAD: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF7B1113" } };
const thin: Partial<ExcelJS.Border> = { style: "thin", color: { argb: "FFBFBFBF" } };
const BORDER: Partial<ExcelJS.Borders> = { top: thin, left: thin, bottom: thin, right: thin };

const HEADER_ROW = 3;
const FIRST_ROW = 4;

/**
 * PUP percentage-to-grade equivalents used by the class record (exact match on whole percentages).
 * Each entry is [lowest percentage in the band, grade point].
 */
const EQUIVALENT_BANDS: [number, number][] = [
  [95, 1.0],
  [88, 1.25],
  [83, 1.5],
  [78, 1.75],
  [73, 2.0],
  [67, 2.25],
  [59, 2.5],
  [52, 2.75],
  [47, 3.0],
  [39, 3.25],
  [34, 3.5],
  [26, 3.75],
  [19, 4.0],
  [12, 4.25],
  [6, 4.5],
  [2, 4.75],
  [0, 5.0],
];

function equivalentFor(percent: number) {
  return EQUIVALENT_BANDS.find(([min]) => percent >= min)?.[1] ?? 5;
}

/**
 * Builds an editable gradesheet that follows the coordinator's class record.
 * Yellow cells are inputs (grade points typed by the adviser). Grey cells calculate automatically.
 *   Training Supervisor total rating (100%) = manual points / TS weight x 100, or the Student-Intern evaluation total if no manual points
 *   Adviser Final Grade (100%) = Class Standing points + Portfolio points + Training Supervisor points
 *   Total = average of Adviser Final Grade and Training Supervisor total rating
 *   Final Grade (1.00-5.00) = PUP equivalent of the Total, rounded to a whole percent first
 */
export async function buildGradesheet(section: SectionWeights, interns: FullIntern[]) {
  const wb = new ExcelJS.Workbook();
  wb.calcProperties.fullCalcOnLoad = true;
  const ws = wb.addWorksheet("Gradesheet");
  const eq = wb.addWorksheet("equivalent");
  const sorted = [...interns].sort((a, b) => listName(a.user).localeCompare(listName(b.user)));

  // The Training Supervisor weight is written into the formulas; the column headers show all weights
  const wSup = String(section.supervisorWeight);

  ws.getCell("A1").value = `OJT Gradesheet — ${section.name}${section.subjectCode ? ` (${section.subjectCode})` : ""}`;
  ws.getCell("A1").font = { bold: true, size: 14, color: { argb: "FF7B1113" } };
  ws.getCell("A2").value =
    "Adviser reference only. Yellow cells are inputs (type the Grade Obtained points). Grey cells calculate automatically.";
  ws.getCell("A2").font = { italic: true, color: { argb: "FF666666" } };

  const headers = [
    "No.",
    "Student Number",
    "Last Name",
    "First Name",
    "Middle Name",
    "HTE",
    `Class Standing (points of ${section.classStandingWeight})`,
    `Portfolio (points of ${section.portfolioWeight})`,
    `Training Supervisor — manual points (optional, of ${section.supervisorWeight})`,
    "Student-Intern evaluation total (%)",
    "Training Supervisor total rating (100%)",
    `Training Supervisor (points of ${section.supervisorWeight})`,
    "Adviser Final Grade (100%)",
    "Total (average of Adviser and Training Supervisor)",
    "Final Grade (1.00–5.00)",
  ];
  const headerRow = ws.getRow(HEADER_ROW);
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.fill = FILL_HEAD;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.alignment = { wrapText: true, vertical: "middle", horizontal: "center" };
    cell.border = BORDER;
  });
  headerRow.height = 58;

  sorted.forEach((intern, i) => {
    const r = FIRST_ROW + i;
    const ev = intern.studentInternEval;
    const ratings = parseJson<(number | null)[]>(ev?.ratings, []);
    const evalTotal = ev && ratings.length ? ratings.reduce<number>((sum, v) => sum + (Number(v) || 0), 0) : null;

    ws.getCell(`A${r}`).value = i + 1;
    ws.getCell(`B${r}`).value = intern.user.username;
    ws.getCell(`C${r}`).value = intern.user.lastName;
    ws.getCell(`D${r}`).value = intern.user.firstName;
    ws.getCell(`E${r}`).value = intern.user.middleName ?? "";
    ws.getCell(`F${r}`).value = intern.hte?.name ?? "";
    ws.getCell(`G${r}`).value = intern.classStandingGrade ?? null;
    ws.getCell(`H${r}`).value = intern.portfolioGrade ?? null;
    ws.getCell(`I${r}`).value = intern.supervisorGrade ?? null;
    ws.getCell(`J${r}`).value = evalTotal;
    ws.getCell(`K${r}`).value = {
      formula: `IFERROR(IF(ISNUMBER(I${r}),I${r}/${wSup}*100,IF(ISNUMBER(J${r}),J${r},"")),"")`,
    };
    ws.getCell(`L${r}`).value = { formula: `IF(ISNUMBER(K${r}),K${r}*${wSup}/100,"")` };
    ws.getCell(`M${r}`).value = {
      formula: `IF(AND(ISNUMBER(G${r}),ISNUMBER(H${r}),ISNUMBER(L${r})),G${r}+H${r}+L${r},"")`,
    };
    ws.getCell(`N${r}`).value = {
      formula: `IF(AND(ISNUMBER(K${r}),ISNUMBER(M${r})),(K${r}+M${r})/2,"")`,
    };
    ws.getCell(`O${r}`).value = {
      formula: `IFERROR(VLOOKUP(ROUND(N${r},0),equivalent!$B$4:$C$104,2,FALSE),"")`,
    };

    for (const col of ["G", "H", "I"]) ws.getCell(`${col}${r}`).fill = FILL_INPUT;
    for (const col of ["J", "K", "L", "M", "N", "O"]) ws.getCell(`${col}${r}`).fill = FILL_CALC;
    for (const col of ["G", "H", "I", "J", "K", "L", "M", "N", "O"]) ws.getCell(`${col}${r}`).numFmt = "0.00";
    for (let c = 1; c <= 15; c++) ws.getRow(r).getCell(c).border = BORDER;
    for (const col of ["C", "D", "E", "F"]) ws.getCell(`${col}${r}`).alignment = { wrapText: true, vertical: "middle" };
  });

  const widths = [6, 16, 20, 22, 16, 30, 16, 16, 22, 18, 20, 20, 20, 24, 18];
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
  ws.views = [{ state: "frozen", xSplit: 5, ySplit: HEADER_ROW }];

  // Lookup table, same layout as the class record: B4:C104 = percentage 100 down to 0 and its grade point
  eq.getCell("B3").value = "Percentage";
  eq.getCell("C3").value = "Equivalent";
  eq.getCell("B3").font = { bold: true };
  eq.getCell("C3").font = { bold: true };
  for (let p = 100; p >= 0; p--) {
    const r = 4 + (100 - p);
    eq.getCell(`B${r}`).value = p;
    eq.getCell(`C${r}`).value = equivalentFor(p);
    eq.getCell(`C${r}`).numFmt = "0.00";
  }
  eq.getColumn(2).width = 14;
  eq.getColumn(3).width = 14;

  return Buffer.from(await wb.xlsx.writeBuffer());
}
