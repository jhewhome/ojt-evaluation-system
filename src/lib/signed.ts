import "server-only";
import { revalidatePath } from "next/cache";
import { getDocumentProxy } from "unpdf";
import { db } from "./db";
import { deleteUpload, saveUpload } from "./storage";
import { internLogTarget, logProcess } from "./process-log";
import { FORM_SHORT, type FormKey } from "./forms";

/** Saves (or replaces) the signed scan of one evaluation form. Callers must check access first. */
export async function storeSigned(internId: string, form: FormKey, fd: FormData) {
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file to upload." };

  if (form === "STUDENT_INTERN") {
    if (!fd.get("confirmFinalGrade") || !fd.get("confirmSummaryGrade") || !fd.get("confirmSignatures")) {
      return {
        error:
          "Please confirm that FINAL GRADE, SUMMARY OF GRADE, and all Signature over Full Name sections are filled in before uploading.",
      };
    }
    const isPdf =
      file.type === "application/pdf" || file.type === "" || file.name.toLowerCase().endsWith(".pdf");
    if (isPdf) {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const pdf = await getDocumentProxy(bytes);
        if (pdf.numPages < 3) {
          return {
            error: `This PDF only has ${pdf.numPages} page${pdf.numPages === 1 ? "" : "s"}. The Student-Intern evaluation must include all 3 pages (including page 3 with FINAL GRADE and SUMMARY OF GRADE).`,
          };
        }
      } catch {
        return { error: "Could not read this PDF file. Please make sure it is a valid, unencrypted PDF." };
      }
    }
  } else if (!fd.get("confirmSignatures")) {
    return { error: "Please confirm that all signatory / Signature over Full Name sections are filled up and signed before uploading." };
  }

  let storedName: string;
  try {
    storedName = await saveUpload(file);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const previous = await db.signedUpload.findUnique({ where: { internId_form: { internId, form } } });
  await db.signedUpload.upsert({
    where: { internId_form: { internId, form } },
    create: { internId, form, fileName: file.name, storedName, mimeType: file.type, size: file.size },
    update: { fileName: file.name, storedName, mimeType: file.type, size: file.size, uploadedAt: new Date() },
  });
  if (previous) await deleteUpload(previous.storedName);
  await syncPortfolioFromSigned(internId);
  const intern = await db.intern.findUnique({
    where: { id: internId },
    include: { section: true, user: true },
  });
  if (intern) {
    await logProcess({
      category: "EVALUATION",
      action: previous ? "SIGNED_REPLACED" : "SIGNED_UPLOADED",
      ...internLogTarget(intern),
      detail: `${FORM_SHORT[form]} signed copy`,
    });
  }
  revalidatePath("/", "layout");
  return { ok: "Signed copy uploaded." };
}

/** Portfolio received is automatic: checked only when all 3 signed copies are present. */
export async function syncPortfolioFromSigned(internId: string) {
  const uploads = await db.signedUpload.findMany({ where: { internId }, select: { form: true } });
  const received = (["STUDENT_INTERN", "TRAINING_SUPERVISOR", "HTE"] as FormKey[]).every((form) =>
    uploads.some((upload) => upload.form === form),
  );
  await db.intern.update({ where: { id: internId }, data: { portfolioSubmitted: received } });
}
