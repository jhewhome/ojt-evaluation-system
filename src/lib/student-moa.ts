import "server-only";
import { deleteUpload, saveUpload } from "./storage";
import { db } from "./db";

function moaPdfFromForm(fd: FormData) {
  const file = fd.get("moaPdf");
  if (!(file instanceof File) || file.size === 0) return null;
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) throw new Error("Upload the MOA as a PDF file.");
  if (file.size > 10 * 1024 * 1024) throw new Error("The MOA PDF is larger than 10 MB.");
  return file;
}

export async function storeStudentMoaPdf(internId: string, fd: FormData, alreadyStored: boolean) {
  let file: File | null;
  try {
    file = moaPdfFromForm(fd);
  } catch (e) {
    return { error: (e as Error).message };
  }
  if (!file) {
    if (alreadyStored) return { ok: true as const };
    return { error: "Upload the MOA PDF of your HTE." };
  }
  const storedName = await saveUpload(file);
  const current = await db.intern.findUnique({ where: { id: internId }, select: { studentMoaStoredName: true } });
  await db.intern.update({
    where: { id: internId },
    data: {
      studentMoaFileName: file.name,
      studentMoaStoredName: storedName,
      studentMoaMimeType: "application/pdf",
    },
  });
  if (current?.studentMoaStoredName && current.studentMoaStoredName !== storedName) {
    await deleteUpload(current.studentMoaStoredName);
  }
  return { ok: true as const };
}
