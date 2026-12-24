import "server-only";
import { notFound } from "next/navigation";
import { requireStudent } from "./auth";
import { getIntern } from "./data";

export async function getMyIntern(internId: string) {
  const user = await requireStudent();
  const intern = await getIntern(internId);
  if (!intern || intern.userId !== user.id) notFound();
  return intern;
}
