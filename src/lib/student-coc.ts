import "server-only";
import { deleteUpload, saveUpload } from "./storage";
import { db } from "./db";

function cocPdfFromForm(fd: FormData) {
  const file = fd.get("cocPdf");
  if (!(file instanceof File) || file.size === 0) return null;
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) throw new Error("Upload the Certificate of Enrollment as a PDF file.");
  if (file.size > 10 * 1024 * 1024) throw new Error("The Certificate of Enrollment PDF is larger than 10 MB.");
  return file;
}

export async function storeStudentCocPdf(internId: string, fd: FormData, alreadyStored: boolean) {
  let file: File | null;
  try {
    file = cocPdfFromForm(fd);
  } catch (e) {
    return { error: (e as Error).message };
  }
  if (!file) {
    if (alreadyStored) return { ok: true as const };
    return { error: "Upload a PDF copy of your Certificate of Enrollment." };
  }
  const storedName = await saveUpload(file);
  const current = await db.intern.findUnique({ where: { id: internId }, select: { cocStoredName: true } });
  await db.intern.update({
    where: { id: internId },
    data: {
      cocFileName: file.name,
      cocStoredName: storedName,
      cocMimeType: "application/pdf",
      cocUploadedAt: new Date(),
    },
  });
  if (current?.cocStoredName && current.cocStoredName !== storedName) {
    await deleteUpload(current.cocStoredName);
  }
  return { ok: true as const };
}
