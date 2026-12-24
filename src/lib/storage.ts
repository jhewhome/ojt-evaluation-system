import "server-only";
import fs from "fs/promises";
import path from "path";
import { randomBytes } from "crypto";

const ROOT = path.join(process.env.STORAGE_DIR || path.join(process.cwd(), "storage"), "uploads");

export const ALLOWED_UPLOADS: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/png": ".png",
};

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export async function saveUpload(file: File) {
  const ext = ALLOWED_UPLOADS[file.type];
  if (!ext) throw new Error("Upload a PDF, JPG, or PNG file.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("The file is larger than 10 MB.");
  await fs.mkdir(ROOT, { recursive: true });
  const storedName = `${Date.now()}-${randomBytes(6).toString("hex")}${ext}`;
  await fs.writeFile(path.join(ROOT, storedName), Buffer.from(await file.arrayBuffer()));
  return storedName;
}

export async function readUpload(storedName: string) {
  return fs.readFile(path.join(ROOT, path.basename(storedName)));
}

export async function deleteUpload(storedName: string) {
  await fs.rm(path.join(ROOT, path.basename(storedName)), { force: true });
}
