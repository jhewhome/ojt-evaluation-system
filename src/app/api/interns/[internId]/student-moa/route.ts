import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { readUpload } from "@/lib/storage";

export async function GET(_request: Request, ctx: RouteContext<"/api/interns/[internId]/student-moa">) {
  const user = await getSessionUser();
  if (!user) return new Response("Not found", { status: 404 });
  const { internId } = await ctx.params;
  const intern = await db.intern.findUnique({ where: { id: internId }, include: { section: true } });
  if (!intern?.studentMoaStoredName) return new Response("Not found", { status: 404 });
  const allowed =
    (user.role === "ADVISER" && intern.section.ownerId === user.id) || (user.role === "STUDENT" && intern.userId === user.id);
  if (!allowed) return new Response("Not allowed", { status: 403 });
  const file = await readUpload(intern.studentMoaStoredName);
  const fileName = (intern.studentMoaFileName ?? "MOA.pdf").replace(/"/g, "");
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": intern.studentMoaMimeType || "application/pdf",
      "Content-Disposition": `inline; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
