import "server-only";
import ExcelJS from "exceljs";
import { extractText } from "unpdf";

export type ImportedStudent = {
  studentNumber: string;
  lastName: string;
  firstName: string;
  middleName: string | null;
  email: string | null;
};

// Matches PUP student numbers such as 2024-07369-MN-0 or 2022-00123-TG-0.
const PUP_NO = /\b\d{4}-\d{4,6}-[A-Z]{2,4}-\d+\b/i;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/;

function clean(s: string) {
  return s.replace(/["\t\r\n]+/g, " ").replace(/\s+/g, " ").trim();
}

function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return String(v).trim();
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("text" in v && typeof v.text === "string") return v.text.trim();
    if ("richText" in v && Array.isArray(v.richText)) return v.richText.map((r) => r.text).join("").trim();
    if ("result" in v && v.result !== undefined && v.result !== null) return String(v.result).trim();
  }
  return "";
}

/** Splits "LAST, FIRST MIDDLE" (or "LAST, FIRST M.") into parts. */
function splitFullName(raw: string): { lastName: string; firstName: string; middleName: string | null } | null {
  const s = clean(raw);
  if (!s) return null;
  if (s.includes(",")) {
    const [last, ...rest] = s.split(",");
    const lastName = clean(last);
    const given = clean(rest.join(" "));
    if (!lastName || !given) return null;
    const words = given.split(" ");
    if (words.length >= 2) {
      const lastWord = words[words.length - 1];
      // Treat a trailing initial (e.g. "M." or "M") or a 3+ word given name's last token as middle name.
      if (/^[A-Z]\.?$/i.test(lastWord) || words.length >= 3) {
        return { lastName, firstName: words.slice(0, -1).join(" "), middleName: lastWord };
      }
    }
    return { lastName, firstName: given, middleName: null };
  }
  const words = s.split(" ");
  if (words.length < 2) return null;
  return { lastName: words[words.length - 1], firstName: words.slice(0, -1).join(" "), middleName: null };
}

/** RFC-4180 CSV parser that handles quoted fields and escaped quotes. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function parseTableRows(rows: string[][]): ImportedStudent[] {
  // 1. Look for a header row in the first 20 rows.
  let headerIdx = -1;
  let colNo = -1;
  let colLast = -1;
  let colFirst = -1;
  let colMiddle = -1;
  let colFull = -1;
  let colEmail = -1;

  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    const norm = rows[i].map((c) => clean(c).toLowerCase());
    const no = norm.findIndex((c) => /student\s*(no|num|#)|^stud\.?\s*no|^id\s*no/.test(c));
    if (no === -1) continue;
    headerIdx = i;
    colNo = no;
    colLast = norm.findIndex((c) => /last\s*name|surname|family\s*name/.test(c));
    colFirst = norm.findIndex((c) => /first\s*name|given\s*name/.test(c));
    colMiddle = norm.findIndex((c) => /middle\s*(name|initial)|^m\.?i\.?$/.test(c));
    colFull = norm.findIndex((c) => /^name$|student\s*name|full\s*name|name\s*of\s*(student|intern)/.test(c));
    colEmail = norm.findIndex((c) => /e-?mail/.test(c));
    break;
  }

  const out: ImportedStudent[] = [];

  if (headerIdx !== -1 && (colLast !== -1 || colFull !== -1)) {
    for (let i = headerIdx + 1; i < rows.length; i++) {
      const r = rows[i];
      const studentNumber = clean(r[colNo] ?? "").toUpperCase();
      if (!studentNumber || !/\d/.test(studentNumber)) continue;

      let lastName = "";
      let firstName = "";
      let middleName: string | null = null;

      if (colLast !== -1 && colFirst !== -1) {
        lastName = clean(r[colLast] ?? "");
        firstName = clean(r[colFirst] ?? "");
        middleName = colMiddle !== -1 ? clean(r[colMiddle] ?? "") || null : null;
      } else if (colFull !== -1) {
        const parts = splitFullName(r[colFull] ?? "");
        if (!parts) continue;
        ({ lastName, firstName, middleName } = parts);
      }
      if (!lastName || !firstName) continue;

      const emailCell = colEmail !== -1 ? clean(r[colEmail] ?? "") : r.find((c) => EMAIL_RE.test(c)) ?? "";
      const email = emailCell.match(EMAIL_RE)?.[0] ?? null;
      out.push({ studentNumber, lastName, firstName, middleName, email });
    }
    return dedupe(out);
  }

  // 2. Fallback: find rows containing a PUP student number and read the adjacent cells.
  for (const r of rows) {
    const noIdx = r.findIndex((c) => PUP_NO.test(c));
    if (noIdx === -1) continue;
    const studentNumber = r[noIdx].match(PUP_NO)![0].toUpperCase();
    const after = r.slice(noIdx + 1).map(clean);
    const email = r.map((c) => c.match(EMAIL_RE)?.[0]).find(Boolean) ?? null;

    if (after[0]?.includes(",")) {
      const parts = splitFullName(after[0]);
      if (parts) out.push({ studentNumber, ...parts, email });
    } else if (after[0] && after[1]) {
      out.push({
        studentNumber,
        lastName: after[0],
        firstName: after[1],
        middleName: after[2] && !EMAIL_RE.test(after[2]) && !/\d/.test(after[2]) ? after[2] : null,
        email,
      });
    }
  }
  return dedupe(out);
}

async function parseExcel(buffer: Buffer): Promise<ImportedStudent[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as Parameters<ExcelJS.Workbook["xlsx"]["load"]>[0]);
  for (const ws of wb.worksheets) {
    const rows: string[][] = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const vals: string[] = [];
      row.eachCell({ includeEmpty: true }, (cell, col) => {
        vals[col - 1] = cellText(cell.value);
      });
      if (vals.some(Boolean)) rows.push(vals);
    });
    const parsed = parseTableRows(rows);
    if (parsed.length) return parsed;
  }
  return [];
}

async function parsePdf(buffer: Buffer): Promise<ImportedStudent[]> {
  const { text } = await extractText(new Uint8Array(buffer), { mergePages: true });
  const out: ImportedStudent[] = [];
  const re = new RegExp(PUP_NO.source, "gi");
  const matches = [...text.matchAll(re)];

  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const studentNumber = m[0].toUpperCase();
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index! : text.length;
    // Take only up to the first newline if the PDF preserved line breaks, otherwise the segment before the next student number.
    const rawSegment = text.slice(start, end).split(/\r?\n/)[0] ?? "";
    const email = rawSegment.match(EMAIL_RE)?.[0] ?? null;

    // Strip email, course/section codes, gender, enrollment status, and trailing numbers.
    let namePart = rawSegment
      .replace(EMAIL_RE, " ")
      .replace(/\b(officially\s+enrolled|enrolled|regular|irregular|male|female|m|f)\b.*$/i, "")
      .replace(/\b[A-Z]{2,6}\s*\d{1,4}(?:-\d+)?\b.*$/, "")
      .replace(/\b\d+\b.*$/, "")
      .trim();
    namePart = clean(namePart);

    const parts = splitFullName(namePart);
    if (parts) out.push({ studentNumber, ...parts, email });
  }
  return dedupe(out);
}

function dedupe(list: ImportedStudent[]): ImportedStudent[] {
  const seen = new Set<string>();
  return list.filter((s) => {
    if (seen.has(s.studentNumber)) return false;
    seen.add(s.studentNumber);
    return true;
  });
}

export async function parseStudentFile(file: File): Promise<ImportedStudent[]> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const buffer = Buffer.from(await file.arrayBuffer());
  if (ext === "xlsx") return parseExcel(buffer);
  if (ext === "csv") return parseTableRows(parseCsv(buffer.toString("utf8")));
  if (ext === "pdf") return parsePdf(buffer);
  throw new Error("Unsupported file type. Upload an Excel (.xlsx), CSV (.csv), or PDF (.pdf) file.");
}
