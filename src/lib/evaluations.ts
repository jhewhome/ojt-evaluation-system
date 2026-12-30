import "server-only";
import { HTE_ITEMS, STUDENT_INTERN_ITEMS, TRAINING_SUPERVISOR_COUNT } from "./forms";
import { db } from "./db";
import { isValidEmail } from "./validate";
import { hteInactiveReason } from "./hte-moa";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

type Parsed<T> = { error: string } | { data: T };

export function parseStudentInternEval(fd: FormData): Parsed<{
  ratings: number[];
  technicalSkills: string[];
  jobDescription: string;
  recommendation: string;
  evaluatorName: string;
  evaluatorPosition: string;
  evaluatorEmail: string;
  evaluationDate: Date;
  signature: string | null;
}> {
  const ratings: number[] = [];
  for (let i = 0; i < STUDENT_INTERN_ITEMS.length; i++) {
    const raw = str(fd, `rating_${i}`);
    const n = Number(raw);
    const max = STUDENT_INTERN_ITEMS[i].max;
    if (raw === "" || !Number.isFinite(n)) return { error: `Enter a rating for criterion ${i + 1}.` };
    if (n < 0 || n > max) return { error: `Criterion ${i + 1} must be between 0% and ${max}%.` };
    ratings.push(Math.round(n * 100) / 100);
  }
  // Criterion 10 "Please specify" lines are optional
  const technicalSkills = [0, 1, 2, 3, 4].map((i) => str(fd, `skill_${i}`)).filter(Boolean);
  const evaluatorName = str(fd, "evaluatorName");
  const evaluatorPosition = str(fd, "evaluatorPosition");
  const evaluatorEmail = str(fd, "evaluatorEmail");
  const date = str(fd, "evaluationDate");
  if (!evaluatorName || !evaluatorPosition || !evaluatorEmail) return { error: "Fill in your name, position, and email address." };
  if (!isValidEmail(evaluatorEmail)) return { error: "Enter a valid evaluator email address." };
  if (!date) return { error: "Enter the date of evaluation." };
  const evaluationDate = new Date(`${date}T00:00:00`);
  if (Number.isNaN(evaluationDate.getTime())) return { error: "Enter a valid date of evaluation." };
  const signature = str(fd, "signature");
  if (signature && !signature.startsWith("data:image/png;base64,")) return { error: "The signature could not be read. Clear it and sign again." };
  return {
    data: {
      ratings,
      technicalSkills,
      jobDescription: str(fd, "jobDescription"),
      recommendation: str(fd, "recommendation"),
      evaluatorName,
      evaluatorPosition,
      evaluatorEmail,
      evaluationDate,
      signature: signature || null,
    },
  };
}

function parseScale(fd: FormData, count: number, label: (i: number) => string) {
  const ratings: number[] = [];
  const remarks: string[] = [];
  for (let i = 0; i < count; i++) {
    const n = Number(str(fd, `rating_${i}`));
    if (![1, 2, 3, 4, 5].includes(n)) return { error: `Choose a rating for ${label(i)}.` } as const;
    ratings.push(n);
    remarks.push(str(fd, `remark_${i}`));
  }
  return { ratings, remarks } as const;
}

export function parseSupervisorEval(
  fd: FormData,
): Parsed<{ ratings: number[]; remarks: string[]; comments: string; evaluationDate: Date }> {
  const r = parseScale(fd, TRAINING_SUPERVISOR_COUNT, (i) => `item ${i + 1}`);
  if ("error" in r) return { error: r.error! };
  const dateStr = str(fd, "evaluationDate");
  if (!dateStr) return { error: "Enter the date of evaluation." };
  const evaluationDate = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(evaluationDate.getTime())) return { error: "Enter a valid date of evaluation." };
  return { data: { ratings: [...r.ratings], remarks: [...r.remarks], comments: str(fd, "comments"), evaluationDate } };
}

export function parseHteEval(fd: FormData): Parsed<{
  ratings: number[];
  remarks: string[];
  strengths: string;
  improvements: string;
  recommendations: string;
}> {
  const r = parseScale(fd, HTE_ITEMS.length, (i) => `indicator ${"ABCDEFGHI"[i]}`);
  if ("error" in r) return { error: r.error! };
  return {
    data: {
      ratings: [...r.ratings],
      remarks: [...r.remarks],
      strengths: str(fd, "strengths"),
      improvements: str(fd, "improvements"),
      recommendations: str(fd, "recommendations"),
    },
  };
}

/** Lowercase letters and digits only, so "K-GOLD Beauty" and "KGOLD BEAUTY" compare equal. */
function normalizeName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export async function findHteByName(name: string) {
  const clean = name.replace(/\s+/g, " ").trim();
  if (!clean) return null;
  const key = normalizeName(clean);
  const all = await db.hte.findMany();
  return all.find((h) => normalizeName(h.name) === key) ?? null;
}

/** Finds an HTE by name ignoring case and punctuation, creating it if none matches. */
export async function findOrCreateHte(name: string) {
  const existing = await findHteByName(name);
  if (existing) return existing.id;
  const clean = name.replace(/\s+/g, " ").trim();
  if (!clean) return null;
  return (await db.hte.create({ data: { name: clean } })).id;
}

/**
 * Resolves an HTE for intern placement. New companies must be added in the HTE Directory
 * with an active MOA. An intern may keep their current HTE even if that MOA later expires.
 */
export async function resolveHteForPlacement(name: string, currentHteId?: string | null) {
  const match = await findHteByName(name);
  if (!match) {
    return { error: "This HTE is not in the directory. Ask the internship adviser to add it with an active MOA and the MOA PDF." };
  }
  if (match.id !== currentHteId) {
    const reason = hteInactiveReason(match);
    if (reason) return { error: `${reason} It cannot accept interns until the MOA is active.` };
  }
  return { id: match.id };
}

/** Student confirmation always requires the HTE to exist and have an active MOA. */
export async function resolveHteForStudentConfirm(name: string) {
  const match = await findHteByName(name);
  if (!match) {
    return { error: "This HTE is not in the directory. Ask the internship adviser to add it with an active MOA and the MOA PDF." };
  }
  const reason = hteInactiveReason(match);
  if (reason) return { error: `${reason} It cannot accept interns until the MOA is active.` };
  return { hte: match };
}
