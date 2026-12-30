import "server-only";
import ExcelJS from "exceljs";
import { db } from "./db";
import { COMPLIANCE_MEAN, interpret, mean, parseJson } from "./forms";
import { hteIsActive } from "./hte-moa";

export type HteReportFilters = {
  collegeId: string;
  program: string;
};

export type HteReportRow = {
  id: string;
  rank: number;
  name: string;
  courses: string[];
  internCount: number;
  reviewCount: number;
  averageScore: number | null;
  interpretation: string;
  suggested: boolean;
  active: boolean;
};

const SUGGESTED_MIN_INTERNS = 2;
const SUGGESTED_MIN_REVIEWS = 2;
const SUGGESTED_MIN_SCORE = 3.51;

export function hteReportHref(page: number, filters: HteReportFilters) {
  const params = new URLSearchParams();
  params.set("tab", "report");
  if (filters.collegeId) params.set("college", filters.collegeId);
  if (filters.program) params.set("program", filters.program);
  if (page > 1) params.set("page", String(page));
  return `/adviser/htes?${params.toString()}`;
}

export function hteReportExportHref(filters: HteReportFilters) {
  const params = new URLSearchParams();
  if (filters.collegeId) params.set("college", filters.collegeId);
  if (filters.program) params.set("program", filters.program);
  const qs = params.toString();
  return qs ? `/api/htes/report?${qs}` : "/api/htes/report";
}

function evaluationMean(ratingsJson: string) {
  const value = mean(parseJson<number[]>(ratingsJson, []));
  return value > 0 ? value : null;
}

function courseLabel(name: string, shortName: string | null | undefined) {
  return shortName || name;
}

/** Ranked HTEs that have accepted interns, using intern count and student HTE reviews. */
export async function loadHteReport(filters: HteReportFilters): Promise<HteReportRow[]> {
  const [htes, programs] = await Promise.all([
    db.hte.findMany({
      include: {
        interns: {
          select: {
            section: { select: { program: true, collegeId: true } },
            hteEval: { select: { ratings: true } },
          },
        },
      },
    }),
    db.program.findMany({ select: { name: true, shortName: true, collegeId: true } }),
  ]);

  const programByName = new Map(programs.map((p) => [p.name, p]));
  const rows = htes
    .map((h) => {
      const interns = h.interns.filter((intern) => {
        if (filters.program && intern.section.program !== filters.program) return false;
        if (filters.collegeId && intern.section.collegeId !== filters.collegeId) return false;
        return true;
      });
      if (interns.length === 0) return null;

      const scores = interns
        .map((intern) => (intern.hteEval ? evaluationMean(intern.hteEval.ratings) : null))
        .filter((score): score is number => score !== null);
      const averageScore = scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : null;
      const courses = [
        ...new Set(
          interns.map((intern) => {
            const program = programByName.get(intern.section.program);
            return courseLabel(intern.section.program, program?.shortName);
          }),
        ),
      ].sort((a, b) => a.localeCompare(b));
      const active = hteIsActive(h);
      const suggested =
        active &&
        interns.length >= SUGGESTED_MIN_INTERNS &&
        scores.length >= SUGGESTED_MIN_REVIEWS &&
        averageScore !== null &&
        averageScore >= SUGGESTED_MIN_SCORE;

      return {
        id: h.id,
        rank: 0,
        name: h.name,
        courses,
        internCount: interns.length,
        reviewCount: scores.length,
        averageScore,
        interpretation: averageScore === null ? "" : interpret(averageScore, COMPLIANCE_MEAN),
        suggested,
        active,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null)
    .sort((a, b) => {
      if (a.suggested !== b.suggested) return a.suggested ? -1 : 1;
      const scoreA = a.averageScore ?? -1;
      const scoreB = b.averageScore ?? -1;
      if (scoreA !== scoreB) return scoreB - scoreA;
      if (a.internCount !== b.internCount) return b.internCount - a.internCount;
      return a.name.localeCompare(b.name);
    });

  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}

export async function buildHteReportWorkbook(rows: HteReportRow[], title: string) {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Suggested HTEs");
  sheet.columns = [
    { header: "Rank", key: "rank", width: 8 },
    { header: "Company", key: "name", width: 42 },
    { header: "Course", key: "courses", width: 28 },
    { header: "Interns", key: "interns", width: 12 },
    { header: "Reviews", key: "reviews", width: 12 },
    { header: "Average HTE score", key: "score", width: 18 },
    { header: "Interpretation", key: "interpretation", width: 22 },
    { header: "Suggested", key: "suggested", width: 12 },
    { header: "MOA", key: "moa", width: 12 },
  ];
  sheet.getRow(1).font = { bold: true };
  rows.forEach((row) => {
    sheet.addRow({
      rank: row.rank,
      name: row.name,
      courses: row.courses.join("; "),
      interns: row.internCount,
      reviews: row.reviewCount,
      score: row.averageScore === null ? "" : Number(row.averageScore.toFixed(2)),
      interpretation: row.interpretation,
      suggested: row.suggested ? "Yes" : "No",
      moa: row.active ? "Active" : "Inactive",
    });
  });
  sheet.insertRow(1, [title]);
  sheet.mergeCells(1, 1, 1, 9);
  sheet.getRow(1).font = { bold: true, size: 14 };
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}
