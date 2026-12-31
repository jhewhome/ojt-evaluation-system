import "server-only";
import { notFound, redirect } from "next/navigation";
import { requireStudent } from "./auth";
import { getIntern, internEvaluationsReady, internNeedsCoc, internNeedsHteConfirm } from "./data";

export async function getMyIntern(internId: string) {
  const user = await requireStudent();
  const intern = await getIntern(internId);
  if (!intern || intern.userId !== user.id) notFound();
  if (internNeedsCoc(intern)) redirect("/student/upload-coc");
  if (internNeedsHteConfirm(intern)) redirect("/student/confirm-hte");
  if (!internEvaluationsReady(intern)) redirect("/student");
  return intern;
}
