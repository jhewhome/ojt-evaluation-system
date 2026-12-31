"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { parseHteEval, parseStudentInternEval, parseSupervisorEval, resolveHteForPlacement, resolveHteForStudentConfirm } from "@/lib/evaluations";
import { assignHteForInternProgram } from "@/lib/hte-visibility";
import { parseOptionalEmail } from "@/lib/validate";
import { storeSigned } from "@/lib/signed";
import { storeStudentMoaPdf } from "@/lib/student-moa";
import { storeStudentCocPdf } from "@/lib/student-coc";
import { EVALUATIONS_LOCKED_MESSAGE, internEvaluationsReady, internNeedsCoc, internNeedsHteConfirm } from "@/lib/data";
import { internLogTarget, logProcess } from "@/lib/process-log";
import type { FormKey } from "@/lib/forms";
import type { ActionResult } from "@/components/action-form";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const opt = (fd: FormData, key: string) => str(fd, key) || null;

async function myIntern(internId: string) {
  const user = await requireStudent();
  const intern = await db.intern.findUnique({ where: { id: internId }, include: { uploads: true, section: true, hte: true, user: true } });
  if (!intern || intern.userId !== user.id) throw new Error("Internship not found.");
  return intern;
}

const isSigned = (intern: { uploads: { form: string }[] }, form: FormKey) => intern.uploads.some((u) => u.form === form);

function evaluationsLocked(intern: {
  status: string;
  hteId: string | null;
  hteNotPlacedYet: boolean;
  cocStoredName: string | null;
}) {
  return internEvaluationsReady(intern) ? null : { error: EVALUATIONS_LOCKED_MESSAGE };
}

export async function uploadMyCoc(internId: string, fd: FormData): Promise<ActionResult> {
  const intern = await myIntern(internId);
  const replacing = Boolean(intern.cocStoredName);
  const stored = await storeStudentCocPdf(intern.id, fd, replacing);
  if ("error" in stored) return { error: stored.error };
  if (fd.get("cocPdf") instanceof File && (fd.get("cocPdf") as File).size > 0) {
    await logProcess({
      category: "CERTIFICATE",
      action: replacing ? "COC_REPLACED" : "COC_UPLOADED",
      ...internLogTarget(intern),
      detail: (fd.get("cocPdf") as File).name,
    });
  }
  revalidatePath("/student");
  revalidatePath("/student/upload-coc");
  revalidatePath("/student/confirm-hte");
  revalidatePath(`/adviser/interns/${intern.id}`);
  const remaining = await db.intern.findMany({ where: { userId: intern.userId } });
  if (remaining.some(internNeedsCoc)) return { redirectTo: "/student/upload-coc" };
  if (remaining.some(internNeedsHteConfirm)) return { redirectTo: "/student/confirm-hte" };
  return { redirectTo: "/student?saved=coc" };
}

export async function updateMyInternship(internId: string, fd: FormData): Promise<ActionResult> {
  const intern = await myIntern(internId);
  if (internNeedsCoc(intern)) return { error: "Upload your Certificate of Enrollment PDF first." };
  const hteName = str(fd, "hteName");
  if (!hteName) return { error: "Enter the name of your Host Training Establishment." };
  const supervisorEmail = parseOptionalEmail(opt(fd, "supervisorEmail"), "supervisor email");
  if ("error" in supervisorEmail) return { error: supervisorEmail.error };
  const placed = await resolveHteForPlacement(hteName, intern.hteId);
  if ("error" in placed) return { error: placed.error };
  const hteId = placed.id;
  if (hteId) {
    const address = opt(fd, "hteAddress");
    const nature = opt(fd, "hteNature");
    await db.hte.update({
      where: { id: hteId },
      data: { ...(address ? { address } : {}), ...(nature ? { natureOfBusiness: nature } : {}) },
    });
    await assignHteForInternProgram(hteId, intern.section.program);
  }
  const stored = await storeStudentMoaPdf(intern.id, fd, Boolean(intern.studentMoaStoredName) && intern.hteId === hteId);
  if ("error" in stored) return { error: stored.error };
  await db.intern.update({
    where: { id: intern.id },
    data: {
      hteId,
      jobDescription: opt(fd, "jobDescription"),
      supervisorName: opt(fd, "supervisorName"),
      supervisorPosition: opt(fd, "supervisorPosition"),
      supervisorEmail: supervisorEmail.email,
      hteMoaConfirmedAt: new Date(),
      hteNotPlacedYet: false,
      hteNotPlacedAt: null,
      ...(intern.status === "NOT_YET_STARTED" ? { status: "ONGOING" } : {}),
    },
  });
  await logProcess({
    category: "HTE",
    action: "HTE_UPDATED",
    ...internLogTarget(intern),
    detail: hteName,
  });
  revalidatePath("/student");
  revalidatePath(`/adviser/interns/${intern.id}`);
  return { ok: "Internship details saved." };
}

export async function confirmMyHte(internId: string, fd: FormData): Promise<ActionResult> {
  const intern = await myIntern(internId);
  if (internNeedsCoc(intern)) return { error: "Upload your Certificate of Enrollment PDF first." };
  if (fd.get("notPlaced") === "on") {
    await db.intern.update({
      where: { id: intern.id },
      data: {
        hteNotPlacedYet: true,
        hteNotPlacedAt: new Date(),
        hteMoaConfirmedAt: null,
        ...(intern.status === "COMPLETED" || intern.status === "DROPPED" ? {} : { status: "NOT_YET_STARTED" }),
      },
    });
    await logProcess({
      category: "HTE",
      action: "HTE_NOT_PLACED",
      ...internLogTarget(intern),
    });
    revalidatePath("/student");
    return { redirectTo: "/student" };
  }
  const hteName = str(fd, "hteName");
  if (!hteName) return { error: "Choose your Host Training Establishment from the list." };
  const placed = await resolveHteForStudentConfirm(hteName);
  if ("error" in placed) return { error: placed.error };
  const stored = await storeStudentMoaPdf(intern.id, fd, Boolean(intern.studentMoaStoredName) && intern.hteId === placed.hte.id);
  if ("error" in stored) return { error: stored.error };
  await assignHteForInternProgram(placed.hte.id, intern.section.program);
  await db.intern.update({
    where: { id: intern.id },
    data: {
      hteId: placed.hte.id,
      hteMoaConfirmedAt: new Date(),
      hteNotPlacedYet: false,
      hteNotPlacedAt: null,
      ...(intern.status === "NOT_YET_STARTED" || intern.status === "ONGOING" ? { status: "ONGOING" } : {}),
    },
  });
  await logProcess({
    category: "HTE",
    action: "HTE_CONFIRMED",
    ...internLogTarget(intern),
    detail: placed.hte.name,
  });
  revalidatePath("/student");
  revalidatePath(`/adviser/interns/${intern.id}`);
  return { redirectTo: "/student?saved=hte-moa" };
}

export async function submitStudentInternEvalByStudent(internId: string, fd: FormData): Promise<ActionResult> {
  const intern = await myIntern(internId);
  const locked = evaluationsLocked(intern);
  if (locked) return locked;
  if (!intern.section.allowStudentSelfEncode) {
    return { error: "Only your training supervisor can fill out this evaluation." };
  }
  if (isSigned(intern, "STUDENT_INTERN")) {
    return { error: "This evaluation already has a signed copy and can no longer be edited." };
  }
  const parsed = parseStudentInternEval(fd);
  if ("error" in parsed) return { error: parsed.error };
  const p = parsed.data;
  const existingEval = await db.studentInternEvaluation.count({ where: { internId } });
  const data = {
    ratings: JSON.stringify(p.ratings),
    technicalSkills: JSON.stringify(p.technicalSkills),
    jobDescription: p.jobDescription || null,
    recommendation: p.recommendation || null,
    evaluatorName: p.evaluatorName,
    evaluatorPosition: p.evaluatorPosition,
    evaluatorEmail: p.evaluatorEmail,
    evaluationDate: p.evaluationDate,
  };
  await db.$transaction([
    db.studentInternEvaluation.upsert({ where: { internId }, create: { internId, ...data }, update: data }),
    db.intern.update({
      where: { id: internId },
      data: {
        supervisorEditable: false,
        supervisorName: p.evaluatorName || intern.supervisorName,
        supervisorPosition: p.evaluatorPosition || intern.supervisorPosition,
        supervisorEmail: p.evaluatorEmail || intern.supervisorEmail,
      },
    }),
  ]);
  await logProcess({
    category: "EVALUATION",
    action: existingEval ? "EVALUATION_UPDATED" : "EVALUATION_SUBMITTED",
    ...internLogTarget(intern),
    detail: "Student-Intern evaluation",
  });
  revalidatePath("/student");
  return { redirectTo: "/student?saved=student-intern" };
}

export async function submitSupervisorEval(internId: string, fd: FormData): Promise<ActionResult> {
  const intern = await myIntern(internId);
  const locked = evaluationsLocked(intern);
  if (locked) return locked;
  if (isSigned(intern, "TRAINING_SUPERVISOR")) return { error: "This evaluation already has a signed copy and can no longer be edited." };
  const parsed = parseSupervisorEval(fd);
  if ("error" in parsed) return { error: parsed.error };
  const existingEval = await db.supervisorEvaluation.count({ where: { internId } });
  const data = {
    ratings: JSON.stringify(parsed.data.ratings),
    remarks: JSON.stringify(parsed.data.remarks),
    comments: parsed.data.comments || null,
    evaluationDate: parsed.data.evaluationDate,
  };
  await db.supervisorEvaluation.upsert({ where: { internId }, create: { internId, ...data }, update: data });
  await logProcess({
    category: "EVALUATION",
    action: existingEval ? "EVALUATION_UPDATED" : "EVALUATION_SUBMITTED",
    ...internLogTarget(intern),
    detail: "Training Supervisor evaluation",
  });
  revalidatePath("/student");
  return { redirectTo: "/student?saved=training-supervisor" };
}

export async function submitHteEval(internId: string, fd: FormData): Promise<ActionResult> {
  const intern = await myIntern(internId);
  const locked = evaluationsLocked(intern);
  if (locked) return locked;
  if (isSigned(intern, "HTE")) return { error: "This evaluation already has a signed copy and can no longer be edited." };
  const hteName = str(fd, "hteName");
  if (!hteName) return { error: "Enter the name of your Host Training Establishment." };
  const parsed = parseHteEval(fd);
  if ("error" in parsed) return { error: parsed.error };
  const existingEval = await db.hteEvaluation.count({ where: { internId } });
  const data = {
    ratings: JSON.stringify(parsed.data.ratings),
    remarks: JSON.stringify(parsed.data.remarks),
    strengths: parsed.data.strengths || null,
    improvements: parsed.data.improvements || null,
    recommendations: parsed.data.recommendations || null,
  };
  await db.hteEvaluation.upsert({ where: { internId }, create: { internId, ...data }, update: data });
  const hteAddress = opt(fd, "hteAddress");
  const hteNature = opt(fd, "hteNatureOfBusiness");
  if (hteName) {
    const placed = await resolveHteForPlacement(hteName, intern.hteId);
    if ("error" in placed) return { error: placed.error };
    const hteId = placed.id;
    if (hteId) {
      await db.intern.update({ where: { id: internId }, data: { hteId } });
      if (hteAddress !== null || hteNature !== null) {
        await db.hte.update({
          where: { id: hteId },
          data: {
            ...(hteAddress !== null ? { address: hteAddress } : {}),
            ...(hteNature !== null ? { natureOfBusiness: hteNature } : {}),
          },
        });
      }
      await assignHteForInternProgram(hteId, intern.section.program);
    }
  }
  await logProcess({
    category: "EVALUATION",
    action: existingEval ? "EVALUATION_UPDATED" : "EVALUATION_SUBMITTED",
    ...internLogTarget(intern),
    detail: "HTE evaluation",
  });
  revalidatePath("/student");
  return { redirectTo: "/student?saved=hte" };
}

export async function sendMessageToAdviser(internId: string, fd: FormData): Promise<ActionResult> {
  const intern = await myIntern(internId);
  const body = str(fd, "body");
  if (!body) return { error: "Type a message first." };
  if (body.length > 1000) return { error: "Message is too long (max 1000 characters)." };
  await db.internMessage.create({ data: { internId: intern.id, fromRole: "STUDENT", body } });
  revalidatePath("/student");
  return { ok: "Message sent to your adviser." };
}

export async function studentUploadSigned(internId: string, form: FormKey, fd: FormData): Promise<ActionResult> {
  const intern = await myIntern(internId);
  const locked = evaluationsLocked(intern);
  if (locked) return locked;
  const submitted =
    form === "STUDENT_INTERN"
      ? await db.studentInternEvaluation.count({ where: { internId } })
      : form === "TRAINING_SUPERVISOR"
        ? await db.supervisorEvaluation.count({ where: { internId } })
        : await db.hteEvaluation.count({ where: { internId } });
  if (!submitted) return { error: "This evaluation has not been submitted yet." };
  return storeSigned(intern.id, form, fd);
}
