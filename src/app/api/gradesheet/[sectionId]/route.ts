import { type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { internInclude } from "@/lib/data";
import { buildGradesheet } from "@/lib/gradesheet";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ sectionId: string }> }) {
  const { sectionId } = await params;
  const user = await getSessionUser();
  const section = await db.section.findUnique({ where: { id: sectionId } });
  if (!section || user?.role !== "ADVISER" || section.ownerId !== user.id) {
    return new Response("Not allowed", { status: 403 });
  }
  const interns = await db.intern.findMany({ where: { sectionId }, include: internInclude });
  const file = await buildGradesheet(section, interns);
  const safeName = section.name.replace(/[^A-Za-z0-9]+/g, "_");
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="OJT-Gradesheet_${safeName}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
