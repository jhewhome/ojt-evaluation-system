import "server-only";
import path from "path";
import ExcelJS from "exceljs";
import { listName, type FullIntern } from "./data";
import { HTE_ITEMS, STUDENT_INTERN_ITEMS, TRAINING_SUPERVISOR_COUNT, parseJson } from "./forms";

const TEMPLATE = path.join(process.cwd(), "templates", "tabulation-template.xlsx");

type Section = { name: string; program: string; adviserNames: string };
type Cell = string | number | null;

/**
 * Writes rows starting at the template's single formatted data row,
 * copying that row's per-column style and height to every student row.
 * Free-text columns wrap, and the row grows to fit since Excel won't auto-fit on open.
 */
function fillSheet(ws: ExcelJS.Worksheet, firstRow: number, lastCol: number, rows: Cell[][], textCols: number[]) {
  const template = ws.getRow(firstRow);
  const styles = Array.from({ length: lastCol }, (_, i) => structuredClone(template.getCell(i + 1).style));
  const height = template.height || 15;
  rows.forEach((values, i) => {
    const row = ws.getRow(firstRow + i);
    let lines = 1;
    for (let c = 1; c <= lastCol; c++) {
      const cell = row.getCell(c);
      const value = values[c - 1] ?? null;
      cell.style = structuredClone(styles[c - 1]);
      cell.value = value;
      if (typeof value === "number" && cell.numFmt?.includes("%") && !Number.isInteger(Math.round(value * 1e6) / 1e4)) {
        cell.numFmt = "0.0%";
      }
      if (textCols.includes(c)) {
        cell.alignment = { ...cell.alignment, wrapText: true, vertical: "middle" };
        const charsPerLine = Math.max(10, (ws.getColumn(c).width ?? 10) * 0.95);
        if (typeof value === "string") lines = Math.max(lines, Math.ceil(value.length / charsPerLine));
      }
    }
    row.height = Math.max(height, lines * 13 + 4);
  });
}

export type TabulationData = {
  studentIntern: Cell[][];
  trainingSupervisor: Cell[][];
  hte: Cell[][];
};

export function buildTabulationData(interns: FullIntern[]): TabulationData {
  const sorted = [...interns].sort((a, b) => listName(a.user).localeCompare(listName(b.user)));

  const studentIntern: Cell[][] = sorted.map((intern, i) => {
    const ev = intern.studentInternEval;
    const ratings = parseJson<(number | null)[]>(ev?.ratings, []);
    const scores = STUDENT_INTERN_ITEMS.map((_, k) =>
      ev && ratings[k] !== null && ratings[k] !== undefined ? Number(ratings[k]) / 100 : null,
    );
    return [i + 1, listName(intern.user), intern.hte?.name ?? "", ...scores, ev?.recommendation || null];
  });

  const trainingSupervisor: Cell[][] = sorted.map((intern, i) => {
    const ev = intern.supervisorEval;
    const ratings = parseJson<number[]>(ev?.ratings, []);
    const scores = Array.from({ length: TRAINING_SUPERVISOR_COUNT }, (_, k) => (ev ? (ratings[k] ?? null) : null));
    const supervisor = intern.studentInternEval?.evaluatorName || intern.supervisorName || "";
    return [i + 1, listName(intern.user), intern.hte?.name ?? "", supervisor, ...scores, ev?.comments || null];
  });

  const hte: Cell[][] = sorted.map((intern, i) => {
    const ev = intern.hteEval;
    const ratings = parseJson<number[]>(ev?.ratings, []);
    const scores = HTE_ITEMS.map((_, k) => (ev ? (ratings[k] ?? null) : null));
    return [
      i + 1,
      listName(intern.user),
      intern.hte?.name ?? "",
      ...scores,
      ev?.strengths || null,
      ev?.improvements || null,
      ev?.recommendations || null,
    ];
  });

  return { studentIntern, trainingSupervisor, hte };
}

export async function buildTabulation(section: Section, interns: FullIntern[]) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(TEMPLATE);
  const data = buildTabulationData(interns);

  // Student Intern sheet: weighted ratings stored as fractions (8% -> 0.08) under a 0% number format.
  const si = wb.getWorksheet("Student Intern")!;
  si.getCell("C2").value = section.name;
  si.getCell("C3").value = section.adviserNames.toUpperCase();
  fillSheet(si, 7, 15, data.studentIntern, [15]);

  // Training Supervisor sheet: 27 ratings (1-5) plus the student's comments.
  const ts = wb.getWorksheet("Training Supervisor")!;
  ts.getCell("D2").value = section.name;
  ts.getCell("D3").value = section.adviserNames.toUpperCase();
  fillSheet(ts, 6, 32, data.trainingSupervisor, [32]);

  // HTE Evaluation sheet: 9 performance indicators plus strengths, improvements, recommendations.
  const hte = wb.getWorksheet("HTE Evaluation")!;
  hte.getCell("D2").value = section.name;
  hte.getCell("D3").value = section.adviserNames.toUpperCase();
  fillSheet(hte, 6, 15, data.hte, [13, 14, 15]);

  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function tabulationFileName(section: Section, adviserNames: string) {
  const clean = (s: string) => s.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const advisers = adviserNames
    .split("/")
    .map((n) => clean(n.trim()))
    .filter(Boolean)
    .join("_");
  return `Evaluation-Instrument-Tabulation_${clean(section.name)}${advisers ? `_${advisers}` : ""}.xlsx`;
}
