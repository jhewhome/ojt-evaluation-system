import { type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { internInclude } from "@/lib/data";
import { buildTabulation, tabulationFileName } from "@/lib/tabulation";

export async function GET(_request: NextRequest, ctx: RouteContext<"/api/tabulation/[sectionId]">) {
  const { sectionId } = await ctx.params;
  const user = await getSessionUser();
  const section = await db.section.findUnique({ where: { id: sectionId } });
  if (!section || user?.role !== "ADVISER" || section.ownerId !== user.id) {
    return new Response("Not allowed", { status: 403 });
  }
  const interns = await db.intern.findMany({ where: { sectionId }, include: internInclude });
  const file = await buildTabulation(section, interns);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${tabulationFileName(section, section.adviserNames)}"`,
      "Cache-Control": "no-store",
    },
  });
}
