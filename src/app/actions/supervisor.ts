"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { parseStudentInternEval } from "@/lib/evaluations";
import { EVALUATIONS_LOCKED_MESSAGE, internEvaluationsReady } from "@/lib/data";
import type { ActionResult } from "@/components/action-form";

export async function submitStudentInternEval(token: string, fd: FormData): Promise<ActionResult> {
  const intern = await db.intern.findUnique({ where: { supervisorToken: token }, include: { uploads: true } });
  if (!intern) return { error: "This evaluation link is no longer valid. Please contact the internship adviser." };
  if (!internEvaluationsReady(intern)) return { error: EVALUATIONS_LOCKED_MESSAGE };
  const locked = !intern.supervisorEditable || intern.uploads.some((u) => u.form === "STUDENT_INTERN");
  if (locked) return { error: "This evaluation has already been submitted. Contact the internship adviser if you need to change it." };

  const parsed = parseStudentInternEval(fd);
  if ("error" in parsed) return { error: parsed.error };
  const d = parsed.data;
  const data = {
    ratings: JSON.stringify(d.ratings),
    technicalSkills: JSON.stringify(d.technicalSkills),
    jobDescription: d.jobDescription || null,
    recommendation: d.recommendation || null,
    evaluatorName: d.evaluatorName,
    evaluatorPosition: d.evaluatorPosition,
    evaluatorEmail: d.evaluatorEmail,
    evaluationDate: d.evaluationDate,
    signature: d.signature,
    submittedAt: new Date(),
  };
  await db.$transaction([
    db.studentInternEvaluation.upsert({ where: { internId: intern.id }, create: { internId: intern.id, ...data }, update: data }),
    db.intern.update({
      where: { id: intern.id },
      data: {
        supervisorEditable: false,
        supervisorName: d.evaluatorName,
        supervisorPosition: d.evaluatorPosition,
        supervisorEmail: d.evaluatorEmail,
        ...(d.jobDescription ? { jobDescription: d.jobDescription } : {}),
      },
    }),
  ]);
  revalidatePath(`/evaluate/${token}`);
  return { redirectTo: `/evaluate/${token}?done=1` };
}
