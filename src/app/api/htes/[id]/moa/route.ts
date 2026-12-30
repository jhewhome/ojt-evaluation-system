import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { readUpload } from "@/lib/storage";

export async function GET(_request: Request, ctx: RouteContext<"/api/htes/[id]/moa">) {
  const user = await getSessionUser();
  if (user?.role !== "ADVISER") return new Response("Not allowed", { status: 403 });
  const { id } = await ctx.params;
  const hte = await db.hte.findUnique({ where: { id } });
  if (!hte?.moaStoredName) return new Response("Not found", { status: 404 });
  const file = await readUpload(hte.moaStoredName);
  const fileName = (hte.moaFileName ?? "MOA.pdf").replace(/"/g, "");
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": hte.moaMimeType || "application/pdf",
      "Content-Disposition": `inline; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
