"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { hashPassword, newToken, requireAdviser } from "@/lib/auth";
import { EVALUATIONS_LOCKED_MESSAGE, internEvaluationsReady, isInternOjtStatus, publicAppUrl, supervisorLink } from "@/lib/data";
import { findHteByName, findOrCreateHte, parseHteEval, parseStudentInternEval, parseSupervisorEval, resolveHteForPlacement } from "@/lib/evaluations";
import { ensureDefaultCatalog } from "@/lib/catalog";
import {
  hteInactiveReason,
  mergeMoaFields,
  moaFromForm,
  normalizeMoaStatus,
  parseMoaDate,
  resolveMoaExpiry,
  type MoaFields,
} from "@/lib/hte-moa";
import {
  assignHteForInternProgram,
  assignHteToProgram,
  copyHteVisibility,
  matchProgramsFromCourse,
  mergeHteVisibilityFromForm,
  saveHteVisibility,
} from "@/lib/hte-visibility";
import { loginDetailsEmail } from "@/lib/mail";
import { isSmtpConfigured, sendMail } from "@/lib/mailer";
import { parseOptionalEmail } from "@/lib/validate";
import { deleteUpload, saveUpload } from "@/lib/storage";
import { storeSigned, syncPortfolioFromSigned } from "@/lib/signed";
import { parseStudentFile } from "@/lib/student-import";
import { formatOptionalPersonName, formatPersonName, needsPersonNameFormat } from "@/lib/person-name";
import { adviserLogRef, internLogTarget, logProcess } from "@/lib/process-log";
import { FORM_SHORT, type FormKey } from "@/lib/forms";
import type { ActionResult } from "@/components/action-form";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const opt = (fd: FormData, key: string) => str(fd, key) || null;

async function ownedSection(sectionId: string) {
  const user = await requireAdviser();
  const section = await db.section.findUnique({ where: { id: sectionId } });
  if (!section || section.ownerId !== user.id) throw new Error("Section not found.");
  return section;
}

async function ownedIntern(internId: string) {
  const user = await requireAdviser();
  const intern = await db.intern.findUnique({ where: { id: internId }, include: { section: true, user: true } });
  if (!intern || intern.section.ownerId !== user.id) throw new Error("Student not found.");
  return intern;
}

/* ---------- sections ---------- */

function sectionFields(fd: FormData) {
  return {
    name: str(fd, "name"),
    subjectCode: opt(fd, "subjectCode"),
    program: str(fd, "program"),
    schoolTerm: str(fd, "schoolTerm"),
    academicYear: str(fd, "academicYear"),
    adviserNames: str(fd, "adviserNames"),
    coordinatorName: opt(fd, "coordinatorName"),
  };
}

export async function createSection(fd: FormData): Promise<ActionResult> {
  const user = await requireAdviser();
  const data = sectionFields(fd);
  if (!data.name || !data.program || !data.schoolTerm || !data.academicYear || !data.adviserNames) {
    return { error: "Fill in all section details." };
  }
  const programRecord = await db.program.findUnique({ where: { name: data.program } });
  const section = await db.section.create({
    data: { ...data, collegeId: programRecord?.collegeId ?? null, ownerId: user.id },
  });
  await logProcess({
    category: "ENROLLMENT",
    action: "SECTION_CREATED",
    sectionId: section.id,
    sectionName: section.name,
    targetLabel: section.name,
  });
  return { redirectTo: `/adviser/sections/${section.id}` };
}

export async function updateSection(sectionId: string, fd: FormData): Promise<ActionResult> {
  const section = await ownedSection(sectionId);
  const data = sectionFields(fd);
  if (!data.name || !data.program || !data.schoolTerm || !data.academicYear || !data.adviserNames) {
    return { error: "Fill in all section details." };
  }
  const programRecord = await db.program.findUnique({ where: { name: data.program } });
  await db.section.update({
    where: { id: sectionId },
    data: {
      ...data,
      collegeId: programRecord?.collegeId ?? null,
      archived: fd.get("archived") === "on",
      allowStudentSelfEncode: fd.get("allowStudentSelfEncode") === "on",
    },
  });
  await logProcess({
    category: "ENROLLMENT",
    action: "SECTION_UPDATED",
    sectionId,
    sectionName: data.name,
    targetLabel: data.name,
    detail: fd.get("archived") === "on" ? `Updated archived section. Previous name: ${section.name}.` : `Previous name: ${section.name}.`,
  });
  revalidatePath(`/adviser/sections/${sectionId}`);
  return { ok: "Section saved." };
}

export async function deleteSection(sectionId: string): Promise<ActionResult> {
  const section = await ownedSection(sectionId);
  const adviser = await adviserLogRef(section.ownerId);
  await db.section.delete({ where: { id: sectionId } });
  await logProcess({
    category: "DELETE",
    action: "SECTION_DELETED",
    sectionId,
    sectionName: section.name,
    targetLabel: section.name,
    adviser,
  });
  return { redirectTo: "/adviser" };
}

/* ---------- students ---------- */

const TEMP_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateTempPassword(length = 8) {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += TEMP_ALPHABET[bytes[i] % TEMP_ALPHABET.length];
  }
  return out;
}

type NewStudent = { studentNumber: string; lastName: string; firstName: string; middleName: string | null; email: string | null };

function studentImportSummary(verb: "Added" | "Imported", added: number, skippedNumbers: string[]) {
  const uniqueSkipped = [...new Set(skippedNumbers)];
  const addedText = `${verb} ${added} student${added === 1 ? "" : "s"}`;
  if (!uniqueSkipped.length) return `${addedText}.`;
  return `${addedText}. Skipped duplicate student number${uniqueSkipped.length === 1 ? "" : "s"}: ${uniqueSkipped.join(", ")}.`;
}

async function enrollStudent(sectionId: string, s: NewStudent) {
  const emailCheck = parseOptionalEmail(s.email, "student email");
  if ("error" in emailCheck) throw new Error(emailCheck.error);
  s.email = emailCheck.email;
  s.firstName = formatPersonName(s.firstName);
  s.lastName = formatPersonName(s.lastName);
  s.middleName = formatOptionalPersonName(s.middleName);
  const username = s.studentNumber.toUpperCase();
  let user = await db.user.findUnique({ where: { username } });
  let created = false;
  let tempPassword: string | null = null;
  if (user && user.role !== "STUDENT") throw new Error(`${username} belongs to an adviser account.`);
  if (!user) {
    tempPassword = generateTempPassword();
    user = await db.user.create({
      data: {
        role: "STUDENT",
        username,
        email: s.email,
        firstName: s.firstName,
        middleName: s.middleName,
        lastName: s.lastName,
        passwordHash: await hashPassword(tempPassword),
        tempPassword,
        mustChangePassword: true,
      },
    });
    created = true;
  } else if (
    needsPersonNameFormat(user.firstName) ||
    needsPersonNameFormat(user.lastName) ||
    (user.middleName ? needsPersonNameFormat(user.middleName) : false) ||
    (user.email && user.email !== user.email.toLowerCase())
  ) {
    user = await db.user.update({
      where: { id: user.id },
      data: {
        firstName: formatPersonName(user.firstName),
        lastName: formatPersonName(user.lastName),
        middleName: formatOptionalPersonName(user.middleName),
        email: user.email ? user.email.toLowerCase() : user.email,
      },
    });
  }
  const existing = await db.intern.findUnique({ where: { sectionId_userId: { sectionId, userId: user.id } } });
  if (existing) return { created, enrolled: false, tempPassword, internId: existing.id };
  const intern = await db.intern.create({ data: { sectionId, userId: user.id, supervisorToken: newToken() } });
  return { created, enrolled: true, tempPassword, internId: intern.id };
}

export async function addStudent(sectionId: string, fd: FormData): Promise<ActionResult> {
  const section = await ownedSection(sectionId);
  const s: NewStudent = {
    studentNumber: str(fd, "studentNumber"),
    lastName: str(fd, "lastName"),
    firstName: str(fd, "firstName"),
    middleName: opt(fd, "middleName"),
    email: opt(fd, "email"),
  };
  if (!s.studentNumber || !s.lastName || !s.firstName) return { error: "Student number, last name, and first name are required." };
  const emailCheck = parseOptionalEmail(s.email, "student email");
  if ("error" in emailCheck) return { error: emailCheck.error };
  s.email = emailCheck.email;
  try {
    const r = await enrollStudent(sectionId, s);
    revalidatePath(`/adviser/sections/${sectionId}`);
    if (!r.enrolled) return { error: "That student is already in this section." };
    await logProcess({
      category: "ENROLLMENT",
      action: "STUDENT_ADDED",
      internId: r.internId,
      sectionId,
      sectionName: section.name,
      studentNumber: s.studentNumber.toUpperCase(),
      targetLabel: `${s.lastName}, ${s.firstName} (${s.studentNumber.toUpperCase()})`,
      detail: r.created ? "New student account." : "Existing student account added to this section.",
    });
    return {
      ok: r.created
        ? "Student added. Send login details from their page. After login they still upload a Certificate of Enrollment, then confirm their HTE and MOA."
        : "Existing student account added to this section. They still upload a Certificate of Enrollment for this section, then confirm their HTE and MOA.",
    };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/**
 * Accepts rows pasted from Excel (tab separated) or CSV:
 * Student Number, Last Name, First Name, Middle Name, Email
 */
export async function bulkAddStudents(sectionId: string, fd: FormData): Promise<ActionResult> {
  const section = await ownedSection(sectionId);
  const lines = str(fd, "rows")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: "Paste at least one row." };
  let added = 0;
  const skippedNumbers: string[] = [];
  const problems: string[] = [];
  for (const [i, line] of lines.entries()) {
    const cols = (line.includes("\t") ? line.split("\t") : line.split(",")).map((c) => c.trim());
    const [studentNumber, lastName, firstName, middleName, email] = cols;
    if (!studentNumber || !lastName || !firstName || /student\s*n/i.test(studentNumber)) {
      if (i > 0 || !/student\s*n/i.test(studentNumber ?? "")) problems.push(`Row ${i + 1}: missing student number, last name, or first name.`);
      continue;
    }
    const emailCheck = parseOptionalEmail(email || null, "student email");
    if ("error" in emailCheck) {
      problems.push(`Row ${i + 1}: ${emailCheck.error}`);
      continue;
    }
    try {
      const r = await enrollStudent(sectionId, { studentNumber, lastName, firstName, middleName: middleName || null, email: emailCheck.email });
      if (r.enrolled) {
        added++;
        await logProcess({
          category: "ENROLLMENT",
          action: "STUDENT_PASTED",
          internId: r.internId,
          sectionId,
          sectionName: section.name,
          studentNumber: studentNumber.toUpperCase(),
          targetLabel: `${lastName}, ${firstName} (${studentNumber.toUpperCase()})`,
        });
      } else skippedNumbers.push(studentNumber.toUpperCase());
    } catch (e) {
      problems.push(`Row ${i + 1}: ${(e as Error).message}`);
    }
  }
  if (skippedNumbers.length) {
    await logProcess({
      category: "ENROLLMENT",
      action: "DUPLICATE_SKIPPED",
      sectionId,
      sectionName: section.name,
      targetLabel: section.name,
      detail: `Skipped duplicate student number${skippedNumbers.length === 1 ? "" : "s"}: ${[...new Set(skippedNumbers)].join(", ")}.`,
    });
  }
  revalidatePath(`/adviser/sections/${sectionId}`);
  const summary = studentImportSummary("Added", added, skippedNumbers);
  return problems.length ? { error: `${summary} ${problems.join(" ")}` } : { ok: summary };
}

/** Imports enrolled students from an Excel (.xlsx), CSV (.csv), or PDF (.pdf) class list. */
export async function importStudentsFile(sectionId: string, fd: FormData): Promise<ActionResult> {
  const section = await ownedSection(sectionId);
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an Excel (.xlsx), CSV (.csv), or PDF (.pdf) class list." };
  if (file.size > 10 * 1024 * 1024) return { error: "File is too large (10 MB max)." };
  try {
    const students = await parseStudentFile(file);
    if (!students.length) {
      return { error: "No students were found in that file. Check that it contains PUP student numbers and names." };
    }
    let added = 0;
    const skippedNumbers: string[] = [];
    const problems: string[] = [];
    for (const s of students) {
      try {
        const r = await enrollStudent(sectionId, s);
        if (r.enrolled) {
          added++;
          await logProcess({
            category: "ENROLLMENT",
            action: "STUDENT_IMPORTED",
            internId: r.internId,
            sectionId,
            sectionName: section.name,
            studentNumber: s.studentNumber.toUpperCase(),
            targetLabel: `${s.lastName}, ${s.firstName} (${s.studentNumber.toUpperCase()})`,
            detail: file.name,
          });
        } else skippedNumbers.push(s.studentNumber.toUpperCase());
      } catch (e) {
        problems.push(`${s.studentNumber}: ${(e as Error).message}`);
      }
    }
    if (skippedNumbers.length) {
      await logProcess({
        category: "ENROLLMENT",
        action: "DUPLICATE_SKIPPED",
        sectionId,
        sectionName: section.name,
        targetLabel: section.name,
        detail: `Skipped duplicate student number${skippedNumbers.length === 1 ? "" : "s"}: ${[...new Set(skippedNumbers)].join(", ")}.`,
      });
    }
    revalidatePath(`/adviser/sections/${sectionId}`);
    const summary = studentImportSummary("Imported", added, skippedNumbers);
    return problems.length ? { error: `${summary} ${problems.join(" ")}` } : { ok: summary };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function updateIntern(internId: string, fd: FormData): Promise<ActionResult> {
  const intern = await ownedIntern(internId);
  const lastName = formatPersonName(str(fd, "lastName"));
  const firstName = formatPersonName(str(fd, "firstName"));
  if (!lastName || !firstName) return { error: "First name and last name are required." };
  const studentEmail = parseOptionalEmail(opt(fd, "email"), "student email");
  if ("error" in studentEmail) return { error: studentEmail.error };
  const supervisorEmail = parseOptionalEmail(opt(fd, "supervisorEmail"), "supervisor email");
  if ("error" in supervisorEmail) return { error: supervisorEmail.error };
  const hteName = str(fd, "hteName");
  let hteId: string | null = null;
  if (hteName) {
    const placed = await resolveHteForPlacement(hteName, intern.hteId);
    if ("error" in placed) return { error: placed.error };
    hteId = placed.id;
  }
  if (hteId) {
    const address = opt(fd, "hteAddress");
    const nature = opt(fd, "hteNature");
    await db.hte.update({
      where: { id: hteId },
      data: { ...(address ? { address } : {}), ...(nature ? { natureOfBusiness: nature } : {}) },
    });
    await assignHteForInternProgram(hteId, intern.section.program);
  }
  await db.$transaction([
    db.user.update({
      where: { id: intern.userId },
      data: {
        lastName,
        firstName,
        middleName: formatOptionalPersonName(opt(fd, "middleName")),
        email: studentEmail.email,
      },
    }),
    db.intern.update({
      where: { id: internId },
      data: {
        hteId,
        ...(hteId ? { hteNotPlacedYet: false, hteNotPlacedAt: null } : {}),
        jobDescription: opt(fd, "jobDescription"),
        supervisorName: opt(fd, "supervisorName"),
        supervisorPosition: opt(fd, "supervisorPosition"),
        supervisorEmail: supervisorEmail.email,
        status: (() => {
          const next = isInternOjtStatus(str(fd, "status")) ? str(fd, "status") : intern.status;
          if (hteId && next === "NOT_YET_STARTED") return "ONGOING";
          return next;
        })(),
      },
    }),
  ]);
  await logProcess({
    category: "ENROLLMENT",
    action: "STUDENT_UPDATED",
    ...internLogTarget({ ...intern, user: { ...intern.user, lastName, firstName, middleName: formatOptionalPersonName(opt(fd, "middleName")) } }),
    detail: [
      hteName ? `HTE: ${hteName}` : "No HTE",
      `Status: ${isInternOjtStatus(str(fd, "status")) ? str(fd, "status") : intern.status}`,
    ].join(". "),
  });
  if (hteId && hteId !== intern.hteId) {
    await logProcess({
      category: "HTE",
      action: "HTE_UPDATED",
      ...internLogTarget(intern),
      detail: hteName,
    });
  }
  revalidatePath(`/adviser/interns/${internId}`);
  return { ok: "Saved." };
}

export async function saveSectionGrades(sectionId: string, fd: FormData): Promise<ActionResult> {
  const section = await ownedSection(sectionId);
  const csW = Number(str(fd, "classStandingWeight") || "30");
  const pfW = Number(str(fd, "portfolioWeight") || "30");
  const supW = Number(str(fd, "supervisorWeight") || "40");
  for (const [label, w] of [
    ["Class Standing %", csW],
    ["Portfolio %", pfW],
    ["Training Supervisor %", supW],
  ] as const) {
    if (!Number.isFinite(w) || w < 0 || w > 100) {
      return { error: `${label} must be between 0 and 100.` };
    }
  }
  if (Math.abs(csW + pfW + supW - 100) > 0.01) {
    return { error: `The three grade percentages must add up to 100% (currently ${(csW + pfW + supW).toFixed(1)}%).` };
  }

  const interns = await db.intern.findMany({
    where: { sectionId },
    select: { id: true, classStandingGrade: true, portfolioGrade: true, supervisorGrade: true, user: { select: { username: true } } },
  });
  const internUpdates = [];
  const changedNumbers: string[] = [];
  for (const intern of interns) {
    const rawCs = str(fd, `cs_${intern.id}`);
    const rawPf = str(fd, `pf_${intern.id}`);
    const rawSup = str(fd, `sup_${intern.id}`);
    const cs = rawCs === "" ? null : Number(rawCs);
    const pf = rawPf === "" ? null : Number(rawPf);
    const sup = rawSup === "" ? null : Number(rawSup);
    if (cs !== null && (!Number.isFinite(cs) || cs < 0 || cs > csW)) {
      return { error: `Class Standing points must be between 0 and ${csW}.` };
    }
    if (pf !== null && (!Number.isFinite(pf) || pf < 0 || pf > pfW)) {
      return { error: `Portfolio points must be between 0 and ${pfW}.` };
    }
    if (sup !== null && (!Number.isFinite(sup) || sup < 0 || sup > supW)) {
      return { error: `Training Supervisor points must be between 0 and ${supW}.` };
    }
    if (cs !== intern.classStandingGrade || pf !== intern.portfolioGrade || sup !== intern.supervisorGrade) {
      changedNumbers.push(intern.user.username);
    }
    internUpdates.push(
      db.intern.update({
        where: { id: intern.id },
        data: { classStandingGrade: cs, portfolioGrade: pf, supervisorGrade: sup },
      }),
    );
  }
  await db.$transaction([
    db.section.update({
      where: { id: sectionId },
      data: { classStandingWeight: csW, portfolioWeight: pfW, supervisorWeight: supW },
    }),
    ...internUpdates,
  ]);
  await logProcess({
    category: "GRADE",
    action: "GRADES_SAVED",
    sectionId,
    sectionName: section.name,
    targetLabel: section.name,
    detail: changedNumbers.length
      ? `Updated grades for ${changedNumbers.length} student${changedNumbers.length === 1 ? "" : "s"}: ${changedNumbers.join(", ")}. Weights: ${csW}/${pfW}/${supW}.`
      : `Saved grades with no student grade changes. Weights: ${csW}/${pfW}/${supW}.`,
  });
  revalidatePath(`/adviser/sections/${sectionId}/grades`);
  revalidatePath(`/adviser/sections/${sectionId}`);
  return { ok: "Grades and weights saved." };
}

export async function sendMessageToStudent(internId: string, fd: FormData): Promise<ActionResult> {
  const intern = await ownedIntern(internId);
  const body = str(fd, "body");
  if (!body) return { error: "Type a message first." };
  if (body.length > 1000) return { error: "Message is too long (max 1000 characters)." };
  await db.internMessage.create({ data: { internId: intern.id, fromRole: "ADVISER", body } });
  revalidatePath(`/adviser/interns/${intern.id}`);
  revalidatePath(`/adviser/sections/${intern.sectionId}`);
  return { ok: "Message sent." };
}

export async function sendSupervisorLinkToStudent(internId: string): Promise<ActionResult> {
  const intern = await ownedIntern(internId);
  if (!internEvaluationsReady(intern)) return { error: EVALUATIONS_LOCKED_MESSAGE };
  const link = supervisorLink(intern);
  const body = `Hi ${intern.user.firstName}, you may now send this evaluation link to your Training Supervisor so they can accomplish your Evaluation Instrument for Student-Intern (no login required):\n\n${link}\n\nOnce submitted, download and print the PDF, have it signed, and upload the signed copy here.`;
  await db.$transaction([
    db.internMessage.create({ data: { internId: intern.id, fromRole: "ADVISER", body } }),
    db.intern.update({ where: { id: intern.id }, data: { linkSentAt: new Date() } }),
  ]);
  await logProcess({
    category: "EVALUATION",
    action: "SUPERVISOR_LINK_SENT",
    ...internLogTarget(intern),
  });
  revalidatePath(`/adviser/interns/${intern.id}`);
  revalidatePath("/student");
  return { ok: "Supervisor evaluation link sent to the student via Messages." };
}

export async function regenerateLink(internId: string): Promise<ActionResult> {
  const intern = await ownedIntern(internId);
  await db.intern.update({ where: { id: internId }, data: { supervisorToken: newToken(), linkSentAt: null } });
  await logProcess({
    category: "EVALUATION",
    action: "SUPERVISOR_LINK_REGENERATED",
    ...internLogTarget(intern),
  });
  revalidatePath(`/adviser/interns/${internId}`);
  return { ok: "A new link was created. The old link no longer works." };
}

export async function setSupervisorEditable(internId: string, editable: boolean): Promise<ActionResult> {
  const intern = await ownedIntern(internId);
  await db.intern.update({ where: { id: internId }, data: { supervisorEditable: editable } });
  await logProcess({
    category: "EVALUATION",
    action: "SUPERVISOR_LINK_LOCK_CHANGED",
    ...internLogTarget(intern),
    detail: editable ? "Supervisor can edit again." : "Supervisor link locked.",
  });
  revalidatePath(`/adviser/interns/${internId}`);
  return { ok: editable ? "The supervisor can edit their evaluation again using the same link." : "Supervisor link locked." };
}

export async function clearEvaluation(internId: string, form: FormKey): Promise<ActionResult> {
  const intern = await ownedIntern(internId);
  if (form === "STUDENT_INTERN") {
    await db.studentInternEvaluation.deleteMany({ where: { internId } });
    await db.intern.update({ where: { id: internId }, data: { supervisorEditable: true } });
  } else if (form === "TRAINING_SUPERVISOR") {
    await db.supervisorEvaluation.deleteMany({ where: { internId } });
  } else {
    await db.hteEvaluation.deleteMany({ where: { internId } });
  }
  await logProcess({
    category: "EVALUATION",
    action: "EVALUATION_CLEARED",
    ...internLogTarget(intern),
    detail: FORM_SHORT[form],
  });
  revalidatePath(`/adviser/interns/${internId}`);
  return { ok: "Evaluation cleared." };
}

export async function adviserSaveStudentInternEval(internId: string, fd: FormData): Promise<ActionResult> {
  const intern = await ownedIntern(internId);
  try {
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
          supervisorName: data.evaluatorName || intern.supervisorName,
          supervisorPosition: data.evaluatorPosition || intern.supervisorPosition,
          supervisorEmail: data.evaluatorEmail || intern.supervisorEmail,
        },
      }),
    ]);
    await logProcess({
      category: "EVALUATION",
      action: existingEval ? "EVALUATION_UPDATED" : "EVALUATION_SUBMITTED",
      ...internLogTarget(intern),
      detail: "Student-Intern evaluation encoded by adviser",
    });
    revalidatePath(`/adviser/interns/${internId}`);
    revalidatePath(`/adviser/sections/${intern.sectionId}`);
    return { redirectTo: `/adviser/interns/${internId}` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function adviserSaveSupervisorEval(internId: string, fd: FormData): Promise<ActionResult> {
  const intern = await ownedIntern(internId);
  try {
    const parsed = parseSupervisorEval(fd);
    if ("error" in parsed) return { error: parsed.error };
    const p = parsed.data;
    const existingEval = await db.supervisorEvaluation.count({ where: { internId } });
    const data = {
      ratings: JSON.stringify(p.ratings),
      remarks: JSON.stringify(p.remarks),
      comments: p.comments || null,
      evaluationDate: p.evaluationDate,
    };
    await db.supervisorEvaluation.upsert({ where: { internId }, create: { internId, ...data }, update: data });
    await logProcess({
      category: "EVALUATION",
      action: existingEval ? "EVALUATION_UPDATED" : "EVALUATION_SUBMITTED",
      ...internLogTarget(intern),
      detail: "Training Supervisor evaluation encoded by adviser",
    });
    revalidatePath(`/adviser/interns/${internId}`);
    revalidatePath(`/adviser/sections/${intern.sectionId}`);
    return { redirectTo: `/adviser/interns/${internId}` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function adviserSaveHteEval(internId: string, fd: FormData): Promise<ActionResult> {
  const intern = await ownedIntern(internId);
  try {
    const hteName = str(fd, "hteName");
    if (!hteName) return { error: "Enter the name of the Host Training Establishment." };
    const parsed = parseHteEval(fd);
    if ("error" in parsed) return { error: parsed.error };
    const p = parsed.data;
    const existingEval = await db.hteEvaluation.count({ where: { internId } });
    const data = {
      ratings: JSON.stringify(p.ratings),
      remarks: JSON.stringify(p.remarks),
      strengths: p.strengths || null,
      improvements: p.improvements || null,
      recommendations: p.recommendations || null,
    };
    await db.hteEvaluation.upsert({ where: { internId }, create: { internId, ...data }, update: data });
    const hteAddress = opt(fd, "hteAddress");
    const hteNature = opt(fd, "hteNatureOfBusiness");
    const placed = await resolveHteForPlacement(hteName, intern.hteId);
    if ("error" in placed) return { error: placed.error };
    const hteId = placed.id;
    if (hteId) {
      await db.intern.update({
        where: { id: internId },
        data: {
          hteId,
          hteNotPlacedYet: false,
          hteNotPlacedAt: null,
          ...(intern.status === "NOT_YET_STARTED" ? { status: "ONGOING" } : {}),
        },
      });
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
    await logProcess({
      category: "EVALUATION",
      action: existingEval ? "EVALUATION_UPDATED" : "EVALUATION_SUBMITTED",
      ...internLogTarget(intern),
      detail: "HTE evaluation encoded by adviser",
    });
    revalidatePath(`/adviser/interns/${internId}`);
    revalidatePath(`/adviser/sections/${intern.sectionId}`);
    revalidatePath("/adviser/htes");
    return { redirectTo: `/adviser/interns/${internId}` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function resetStudentPassword(internId: string): Promise<ActionResult> {
  const intern = await ownedIntern(internId);
  const tempPassword = generateTempPassword();
  await db.user.update({
    where: { id: intern.userId },
    data: { passwordHash: await hashPassword(tempPassword), tempPassword, mustChangePassword: true },
  });
  await logProcess({
    category: "ACCOUNT",
    action: "STUDENT_PASSWORD_RESET",
    ...internLogTarget(intern),
  });
  revalidatePath(`/adviser/interns/${intern.id}`);
  return { ok: "Password reset. Use Send login email or Copy password on their page." };
}

export async function resetAndEmailStudentPassword(internId: string): Promise<ActionResult> {
  const adviser = await requireAdviser();
  const intern = await ownedIntern(internId);
  if (!intern.user.email) return { error: "This student has no email address on file. Add their email first." };
  if (!isSmtpConfigured()) {
    return { error: "Direct email sending is not configured yet. Add SMTP_HOST, SMTP_USER, and SMTP_PASS to your environment file." };
  }
  const tempPassword = generateTempPassword();
  await db.user.update({
    where: { id: intern.userId },
    data: { passwordHash: await hashPassword(tempPassword), tempPassword, mustChangePassword: true },
  });
  await logProcess({
    category: "ACCOUNT",
    action: "STUDENT_PASSWORD_RESET",
    ...internLogTarget(intern),
  });
  revalidatePath(`/adviser/interns/${intern.id}`);
  const msg = loginDetailsEmail({
    studentName: intern.user.firstName,
    studentNumber: intern.user.username,
    tempPassword,
    appUrl: publicAppUrl(),
  });
  try {
    await sendMail({ to: intern.user.email, subject: msg.subject, text: msg.body, replyTo: adviser.email });
    await logProcess({
      category: "ACCOUNT",
      action: "LOGIN_EMAIL_SENT",
      ...internLogTarget(intern),
      detail: "Sent after password reset.",
    });
    return { ok: `New temporary password emailed to ${intern.user.email}. Their old password no longer works.` };
  } catch (e) {
    await logProcess({
      category: "ACCOUNT",
      action: "LOGIN_EMAIL_FAILED",
      ...internLogTarget(intern),
      detail: "Password was reset, but the email failed.",
      success: false,
    });
    return { error: `The password was reset, but the email failed (${(e as Error).message}). Use Copy password on this page instead.` };
  }
}

export async function sendStudentLoginEmail(internId: string): Promise<ActionResult> {
  const adviser = await requireAdviser();
  const intern = await ownedIntern(internId);
  if (!intern.user.tempPassword) return { error: "This student has already changed their password. Reset it first if they need a new temporary password." };
  if (!intern.user.email) return { error: "This student has no email address on file. Add their email first." };
  if (!isSmtpConfigured()) {
    return { error: "Direct email sending is not configured yet. Add SMTP_HOST, SMTP_USER, and SMTP_PASS to your environment file." };
  }
  const msg = loginDetailsEmail({
    studentName: intern.user.firstName,
    studentNumber: intern.user.username,
    tempPassword: intern.user.tempPassword,
    appUrl: publicAppUrl(),
  });
  try {
    await sendMail({ to: intern.user.email, subject: msg.subject, text: msg.body, replyTo: adviser.email });
    await logProcess({
      category: "ACCOUNT",
      action: "LOGIN_EMAIL_SENT",
      ...internLogTarget(intern),
    });
    return { ok: `Login details sent to ${intern.user.email}.` };
  } catch (e) {
    await logProcess({
      category: "ACCOUNT",
      action: "LOGIN_EMAIL_FAILED",
      ...internLogTarget(intern),
      success: false,
    });
    return { error: `Failed to send email: ${(e as Error).message}` };
  }
}

export async function sendAllSectionLoginEmails(sectionId: string): Promise<ActionResult> {
  const adviser = await requireAdviser();
  const section = await ownedSection(sectionId);
  if (!isSmtpConfigured()) {
    return { error: "Direct email sending is not configured yet. Add SMTP_HOST, SMTP_USER, and SMTP_PASS to your environment file." };
  }
  const interns = await db.intern.findMany({
    where: { sectionId: section.id },
    include: { user: true },
  });
  const needsLogin = (i: (typeof interns)[number]) => Boolean(i.user.tempPassword || i.user.mustChangePassword);
  const pending = interns.filter((i) => needsLogin(i) && i.user.email);
  const missingEmail = interns.filter((i) => needsLogin(i) && !i.user.email).length;
  if (pending.length === 0) {
    return {
      error: missingEmail
        ? `No pending students have an email address on file (${missingEmail} missing email).`
        : "No students in this section still have a temporary password.",
    };
  }

  let sent = 0;
  const failed: string[] = [];
  const url = publicAppUrl();

  for (const intern of pending) {
    let tempPassword = intern.user.tempPassword;
    if (!tempPassword) {
      tempPassword = generateTempPassword();
      await db.user.update({
        where: { id: intern.userId },
        data: { passwordHash: await hashPassword(tempPassword), tempPassword, mustChangePassword: true },
      });
    }
    const msg = loginDetailsEmail({
      studentName: intern.user.firstName,
      studentNumber: intern.user.username,
      tempPassword,
      appUrl: url,
    });
    try {
      await sendMail({ to: intern.user.email!, subject: msg.subject, text: msg.body, replyTo: adviser.email });
      sent++;
      await logProcess({
        category: "ACCOUNT",
        action: "LOGIN_EMAIL_SENT",
        ...internLogTarget({ ...intern, section }),
      });
    } catch {
      failed.push(intern.user.email!);
      await logProcess({
        category: "ACCOUNT",
        action: "LOGIN_EMAIL_FAILED",
        ...internLogTarget({ ...intern, section }),
        success: false,
      });
    }
  }

  const parts = [`Sent login details to ${sent} student${sent === 1 ? "" : "s"}.`];
  if (missingEmail) parts.push(`${missingEmail} skipped (no email on file).`);
  if (failed.length) parts.push(`${failed.length} failed (${failed.slice(0, 3).join(", ")}${failed.length > 3 ? "…" : ""}).`);
  revalidatePath(`/adviser/sections/${section.id}`);
  return sent > 0 ? { ok: parts.join(" ") } : { error: parts.join(" ") };
}

export async function removeIntern(internId: string): Promise<ActionResult> {
  const intern = await ownedIntern(internId);
  const adviser = await adviserLogRef(intern.section.ownerId);
  await db.intern.delete({ where: { id: internId } });
  await logProcess({
    category: "DELETE",
    action: "STUDENT_REMOVED",
    ...internLogTarget(intern),
    adviser,
  });
  return { redirectTo: `/adviser/sections/${intern.sectionId}` };
}

/* ---------- signed copies ---------- */

export async function adviserUploadSigned(internId: string, form: FormKey, fd: FormData): Promise<ActionResult> {
  await ownedIntern(internId);
  return storeSigned(internId, form, fd);
}

export async function adviserDeleteSigned(uploadId: string): Promise<ActionResult> {
  const user = await requireAdviser();
  const upload = await db.signedUpload.findUnique({ where: { id: uploadId }, include: { intern: { include: { section: true } } } });
  if (!upload || upload.intern.section.ownerId !== user.id) return { error: "File not found." };
  await db.signedUpload.delete({ where: { id: uploadId } });
  await deleteUpload(upload.storedName);
  await syncPortfolioFromSigned(upload.internId);
  const intern = await db.intern.findUnique({
    where: { id: upload.internId },
    include: { section: true, user: true },
  });
  if (intern) {
    await logProcess({
      category: "DELETE",
      action: "SIGNED_DELETED",
      ...internLogTarget(intern),
      detail: `${FORM_SHORT[upload.form as FormKey] ?? upload.form} signed copy`,
    });
  }
  revalidatePath(`/adviser/interns/${upload.internId}`);
  revalidatePath("/student");
  return { ok: "Signed copy removed." };
}

/* ---------- HTE directory ---------- */

function moaPdfFromForm(fd: FormData) {
  const file = fd.get("moaPdf");
  if (!(file instanceof File) || file.size === 0) return null;
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) throw new Error("Upload the MOA as a PDF file.");
  if (file.size > 10 * 1024 * 1024) throw new Error("The MOA PDF is larger than 10 MB.");
  return file;
}

async function storeMoaPdf(hteId: string, file: File) {
  const storedName = await saveUpload(file);
  const current = await db.hte.findUnique({ where: { id: hteId }, select: { moaStoredName: true } });
  await db.hte.update({
    where: { id: hteId },
    data: { moaFileName: file.name, moaStoredName: storedName, moaMimeType: "application/pdf" },
  });
  if (current?.moaStoredName && current.moaStoredName !== storedName) await deleteUpload(current.moaStoredName);
}

/** Adds one HTE by hand. A new HTE needs an active MOA and the MOA PDF. */
export async function createHte(fd: FormData): Promise<ActionResult> {
  await requireAdviser();
  const name = str(fd, "name").replace(/\s+/g, " ");
  if (!name) return { error: "The HTE name is required." };
  const moa = moaFromForm(fd);
  let pdf: File | null;
  try {
    pdf = moaPdfFromForm(fd);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const beforeCount = await db.hte.count();
  const known = await findHteByName(name);
  if (!known) {
    const reason = hteInactiveReason(moa);
    if (reason) return { error: `${reason} A new HTE can be added only with an active MOA.` };
    if (!pdf) return { error: "Upload the MOA PDF before adding this HTE." };
  }
  const existing = await findOrCreateHte(name);
  if (!existing) return { error: "The HTE name is required." };
  const isNew = (await db.hte.count()) > beforeCount;
  const hte = await db.hte.findUnique({ where: { id: existing } });
  if (hte) {
    await db.hte.update({
      where: { id: existing },
      data: {
        address: isNew ? opt(fd, "address") : (hte.address ?? opt(fd, "address")),
        natureOfBusiness: isNew ? opt(fd, "natureOfBusiness") : (hte.natureOfBusiness ?? opt(fd, "natureOfBusiness")),
        ...(isNew ? moa : mergeMoaFields(hte, { ...moa, moaInactive: hte.moaInactive || moa.moaInactive })),
        moaInactive: isNew ? moa.moaInactive : hte.moaInactive || moa.moaInactive,
      },
    });
  }
  if (pdf) {
    try {
      await storeMoaPdf(existing, pdf);
    } catch (e) {
      if (isNew) await db.hte.delete({ where: { id: existing } });
      return { error: (e as Error).message };
    }
  }
  try {
    if (isNew) await saveHteVisibility(existing, fd);
    else await mergeHteVisibilityFromForm(existing, fd);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/adviser/htes");
  await logProcess({
    category: "HTE",
    action: isNew ? "HTE_ADDED" : "HTE_EDITED",
    targetLabel: hte?.name ?? name,
    detail: pdf ? "Saved with MOA PDF." : "Saved HTE directory row.",
  });
  return { ok: `Saved "${hte?.name ?? name}" to the HTE directory.` };
}

/**
 * Imports HTEs from an Excel (.xlsx) or CSV (.csv) list.
 * The first column is the HTE name. Optional "Address" and "Nature of business" columns are read when the header row names them.
 */
type HteRow = {
  name: string;
  address: string | null;
  natureOfBusiness: string | null;
  course: string | null;
  moaStatus: string | null;
  dateNotarized: string | null;
  moaValidity: string | null;
  moaExpiry: string | null;
  moaLink: string | null;
};

/**
 * Reads one tab. A header row naming an HTE/company column is required, except for
 * CSV files (allowNoHeader), where the first column is taken as the name.
 * Returns null when the tab has no usable HTE table (for example a cover or notes sheet).
 */
function findHteNameCol(header: string[]) {
  const company = header.findIndex(
    (h) => /(company|establishment)/.test(h) && !/(contact|email|address|person)/.test(h),
  );
  if (company >= 0) return company;
  const namedHte = header.findIndex((h) => /\bhte\b/.test(h) && /(name|company)/.test(h));
  if (namedHte >= 0) return namedHte;
  return header.findIndex(
    (h) => /(name|hte|company|establishment)/.test(h) && !/(student|supervisor|contact|person|email|course)/.test(h),
  );
}

function parseHteRows(rows: string[][], allowNoHeader: boolean): HteRow[] | null {
  let nameCol = 0;
  let addressCol = -1;
  let natureCol = -1;
  let courseCol = -1;
  let moaStatusCol = -1;
  let notarizedCol = -1;
  let validityCol = -1;
  let expiryCol = -1;
  let moaLinkCol = -1;
  let start = -1;
  for (let i = 0; i < Math.min(12, rows.length); i++) {
    const header = rows[i].map((c) => c.toLowerCase());
    const idx = findHteNameCol(header);
    if (idx >= 0) {
      start = i + 1;
      nameCol = idx;
      addressCol = header.findIndex((h) => h.includes("address") && !h.includes("email"));
      natureCol = header.findIndex((h) => h.includes("nature") || h.includes("business"));
      courseCol = header.findIndex((h) => h === "course" || /(^|\s)course(\s|$)/.test(h));
      moaStatusCol = header.findIndex((h) => h.includes("moa status") || h === "moa");
      notarizedCol = header.findIndex((h) => h.includes("date notarized") || h.includes("notarized"));
      validityCol = header.findIndex((h) => h.includes("validity"));
      expiryCol = header.findIndex((h) => h.includes("expiry"));
      moaLinkCol = header.findIndex((h) => (h.includes("scanned") && h.includes("moa")) || h.includes("link to scanned"));
      break;
    }
  }
  if (start < 0) {
    if (!allowNoHeader) return null;
    start = 0;
  }
  const out: HteRow[] = [];
  for (const r of rows.slice(start)) {
    const name = (r[nameCol] ?? "").replace(/\s+/g, " ").trim();
    if (!name) continue;
    out.push({
      name,
      address: addressCol >= 0 ? (r[addressCol] ?? "").trim() || null : null,
      natureOfBusiness: natureCol >= 0 ? (r[natureCol] ?? "").trim() || null : null,
      course: courseCol >= 0 ? (r[courseCol] ?? "").replace(/\s+/g, " ").trim() || null : null,
      moaStatus: moaStatusCol >= 0 ? (r[moaStatusCol] ?? "").trim() || null : null,
      dateNotarized: notarizedCol >= 0 ? (r[notarizedCol] ?? "").trim() || null : null,
      moaValidity: validityCol >= 0 ? (r[validityCol] ?? "").trim() || null : null,
      moaExpiry: expiryCol >= 0 ? (r[expiryCol] ?? "").trim() || null : null,
      moaLink: moaLinkCol >= 0 ? (r[moaLinkCol] ?? "").trim() || null : null,
    });
  }
  return out;
}

function cellToText(v: unknown): string {
  if (v == null) return "";
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    const utcDateOnly = v.getUTCHours() === 0 && v.getUTCMinutes() === 0 && v.getUTCSeconds() === 0;
    const y = utcDateOnly ? v.getUTCFullYear() : v.getFullYear();
    const m = String((utcDateOnly ? v.getUTCMonth() : v.getMonth()) + 1).padStart(2, "0");
    const d = String(utcDateOnly ? v.getUTCDate() : v.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  if (typeof v === "object") {
    if ("richText" in v && Array.isArray((v as { richText: { text?: string }[] }).richText)) {
      return (v as { richText: { text?: string }[] }).richText.map((r) => r.text ?? "").join("");
    }
    if ("text" in v) return String((v as { text: unknown }).text ?? "");
    if ("result" in v) return cellToText((v as { result: unknown }).result);
  }
  return String(v);
}

function importedMoa(row: HteRow): MoaFields {
  const dateNotarized = parseMoaDate(row.dateNotarized);
  return {
    moaStatus: normalizeMoaStatus(row.moaStatus),
    dateNotarized,
    moaValidity: row.moaValidity,
    moaExpiry: resolveMoaExpiry({ dateNotarized, validity: row.moaValidity, expiryText: row.moaExpiry }),
    moaLink: row.moaLink,
    moaInactive: false,
  };
}

async function copyMoaToTarget(fromId: string, toId: string) {
  const [from, to] = await Promise.all([
    db.hte.findUnique({ where: { id: fromId } }),
    db.hte.findUnique({ where: { id: toId } }),
  ]);
  if (!from || !to) return;
  const merged = mergeMoaFields(to, from);
  const takeFile = !to.moaStoredName && from.moaStoredName;
  await db.hte.update({
    where: { id: toId },
    data: {
      ...merged,
      moaInactive: to.moaInactive || from.moaInactive,
      ...(takeFile
        ? { moaFileName: from.moaFileName, moaStoredName: from.moaStoredName, moaMimeType: from.moaMimeType }
        : {}),
    },
  });
  if (from.moaStoredName && from.moaStoredName !== (takeFile ? from.moaStoredName : to.moaStoredName)) {
    await deleteUpload(from.moaStoredName);
  }
}

export async function importHtes(fd: FormData): Promise<ActionResult> {
  await requireAdviser();
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an Excel (.xlsx) or CSV (.csv) file." };
  if (file.size > 5 * 1024 * 1024) return { error: "File is too large (5 MB max)." };

  const lower = file.name.toLowerCase();
  if (lower.endsWith(".xls")) {
    return { error: "Old .xls format is not supported. Open it in Excel and Save As .xlsx or .csv first." };
  }

  type Row = HteRow;
  const sheets: { name: string; rows: string[][] }[] = [];
  const isXlsx = lower.endsWith(".xlsx");
  try {
    if (isXlsx) {
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(Buffer.from(await file.arrayBuffer()) as unknown as Parameters<typeof wb.xlsx.load>[0]);
      for (const ws of wb.worksheets) {
        const sheetRows: string[][] = [];
        ws.eachRow((row) => {
          const cells: string[] = [];
          const lastCol = Math.max(row.cellCount, ws.columnCount || 0, 20);
          for (let c = 1; c <= lastCol; c++) {
            cells.push(cellToText(row.getCell(c).value).trim());
          }
          if (cells.some(Boolean)) sheetRows.push(cells);
        });
        sheets.push({ name: ws.name, rows: sheetRows });
      }
    } else {
      const text = await file.text();
      const rows: string[][] = text
        .split(/\r?\n/)
        .filter((l) => l.trim())
        .map((l) => {
          const out: string[] = [];
          let cur = "";
          let quoted = false;
          for (const ch of l) {
            if (ch === '"') quoted = !quoted;
            else if (ch === "," && !quoted) {
              out.push(cur.trim());
              cur = "";
            } else cur += ch;
          }
          out.push(cur.trim());
          return out;
        });
      sheets.push({ name: file.name, rows });
    }
  } catch (e) {
    return { error: `Could not read the file: ${(e as Error).message}` };
  }

  // Every tab with an HTE table is read; cover/notes tabs without one are skipped.
  const parsed: Row[] = [];
  const tabSummary: string[] = [];
  const skippedTabs: string[] = [];
  for (const sheet of sheets) {
    const found = parseHteRows(sheet.rows, !isXlsx);
    if (!found) {
      skippedTabs.push(sheet.name);
      continue;
    }
    parsed.push(...found);
    tabSummary.push(`${sheet.name} (${found.length})`);
  }
  if (!parsed.length) {
    return { error: "No HTE names were found. Each tab needs a header row with a “Company Name” or “HTE” column." };
  }

  await ensureDefaultCatalog();
  const programs = await db.program.findMany({ select: { id: true, name: true, shortName: true, collegeId: true } });
  let added = 0;
  let existed = 0;
  let assigned = 0;
  const unmatchedCourses = new Set<string>();
  for (const p of parsed) {
    const before = await db.hte.count();
    const id = await findOrCreateHte(p.name);
    if (!id) continue;
    if ((await db.hte.count()) > before) added++;
    else existed++;
    if (p.address || p.natureOfBusiness) {
      const hte = await db.hte.findUnique({ where: { id } });
      if (hte && (!hte.address || !hte.natureOfBusiness)) {
        await db.hte.update({
          where: { id },
          data: { address: hte.address ?? p.address, natureOfBusiness: hte.natureOfBusiness ?? p.natureOfBusiness },
        });
      }
    }
    if (p.course) {
      const matched = matchProgramsFromCourse(p.course, programs);
      if (matched.length) {
        for (const program of matched) await assignHteToProgram(id, program.id);
        assigned++;
      } else unmatchedCourses.add(p.course);
    }
    const imported = importedMoa(p);
    if (imported.dateNotarized || imported.moaStatus || imported.moaValidity || imported.moaExpiry || imported.moaLink) {
      const hte = await db.hte.findUnique({ where: { id } });
      if (hte) {
        const merged = mergeMoaFields(hte, imported);
        await db.hte.update({ where: { id }, data: { ...merged, moaInactive: hte.moaInactive } });
      }
    }
  }
  revalidatePath("/adviser/htes");
  const skippedNote = skippedTabs.length ? ` Skipped tabs with no HTE table: ${skippedTabs.join(", ")}.` : "";
  const assignedNote = assigned ? ` Assigned a course on ${assigned} row(s).` : "";
  const unmatchedNote = unmatchedCourses.size
    ? ` Unmatched COURSE values: ${[...unmatchedCourses].slice(0, 5).join(", ")}.`
    : "";
  await logProcess({
    category: "HTE",
    action: "HTE_IMPORTED",
    targetLabel: file.name,
    detail: `${added} new HTE(s) added, ${existed} already in the directory.`,
  });
  return {
    ok: `Imported ${parsed.length} row(s) from ${tabSummary.length} tab(s) — ${tabSummary.join(", ")}: ${added} new HTE(s) added, ${existed} already in the directory.${assignedNote}${unmatchedNote}${skippedNote}`,
  };
}

export async function updateHte(hteId: string, fd: FormData): Promise<ActionResult> {
  await requireAdviser();
  const name = str(fd, "name").replace(/\s+/g, " ");
  if (!name) return { error: "The HTE name is required." };
  const clash = await db.hte.findFirst({ where: { name, NOT: { id: hteId } } });
  if (clash) return { error: "Another HTE already uses that name. Use “Merge into” instead." };
  let pdf: File | null;
  try {
    pdf = moaPdfFromForm(fd);
  } catch (e) {
    return { error: (e as Error).message };
  }
  await db.hte.update({
    where: { id: hteId },
    data: { name, address: opt(fd, "address"), natureOfBusiness: opt(fd, "natureOfBusiness"), ...moaFromForm(fd) },
  });
  if (pdf) {
    try {
      await storeMoaPdf(hteId, pdf);
    } catch (e) {
      return { error: (e as Error).message };
    }
  }
  try {
    await saveHteVisibility(hteId, fd);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/adviser/htes");
  await logProcess({
    category: "HTE",
    action: "HTE_EDITED",
    targetLabel: name,
    detail: pdf ? "Updated with MOA PDF." : "Updated HTE directory row.",
  });
  return { ok: "Saved." };
}

export async function mergeHte(sourceId: string, fd: FormData): Promise<ActionResult> {
  await requireAdviser();
  const targetId = str(fd, "targetId");
  if (!targetId || targetId === sourceId) return { error: "Choose a different HTE to merge into." };
  const [source, target] = await Promise.all([
    db.hte.findUnique({ where: { id: sourceId }, select: { name: true } }),
    db.hte.findUnique({ where: { id: targetId }, select: { name: true } }),
  ]);
  await copyHteVisibility(sourceId, targetId);
  await copyMoaToTarget(sourceId, targetId);
  await db.$transaction([
    db.intern.updateMany({ where: { hteId: sourceId }, data: { hteId: targetId } }),
    db.hte.delete({ where: { id: sourceId } }),
  ]);
  await logProcess({
    category: "HTE",
    action: "HTE_MERGED",
    targetLabel: target?.name ?? targetId,
    detail: `Merged ${source?.name ?? sourceId} into ${target?.name ?? targetId}.`,
  });
  revalidatePath("/adviser/htes");
  return { ok: "Merged." };
}

function hteDuplicateKey(h: { name: string; address: string | null; natureOfBusiness: string | null }) {
  const norm = (s: string | null) =>
    (s ?? "")
      .trim()
      .replace(/\s+/g, " ")
      .toLowerCase();
  return `${norm(h.name)}|${norm(h.address)}|${norm(h.natureOfBusiness)}`;
}

export async function mergeDuplicateHtes(): Promise<ActionResult> {
  await requireAdviser();
  const all = await db.hte.findMany({
    include: { _count: { select: { interns: true } } },
    orderBy: { name: "asc" },
  });
  const groups = new Map<string, typeof all>();
  for (const h of all) {
    const key = hteDuplicateKey(h);
    const list = groups.get(key) ?? [];
    list.push(h);
    groups.set(key, list);
  }

  let mergedCount = 0;
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    group.sort((a, b) => b._count.interns - a._count.interns || a.id.localeCompare(b.id));
    const [primary, ...dupes] = group;
    const dupeIds = dupes.map((d) => d.id);
    for (const dupeId of dupeIds) {
      await copyHteVisibility(dupeId, primary.id);
      await copyMoaToTarget(dupeId, primary.id);
    }
    await db.$transaction([
      db.intern.updateMany({ where: { hteId: { in: dupeIds } }, data: { hteId: primary.id } }),
      db.hte.deleteMany({ where: { id: { in: dupeIds } } }),
    ]);
    mergedCount += dupeIds.length;
  }

  revalidatePath("/adviser/htes");
  if (mergedCount === 0) return { ok: "No exact duplicates found." };
  await logProcess({
    category: "HTE",
    action: "HTE_DUPLICATES_MERGED",
    detail: `Merged ${mergedCount} duplicate HTE${mergedCount === 1 ? "" : "s"}.`,
  });
  return { ok: `Merged ${mergedCount} duplicate HTE${mergedCount === 1 ? "" : "s"}.` };
}
