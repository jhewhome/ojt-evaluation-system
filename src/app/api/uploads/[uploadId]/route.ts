import { type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { readUpload } from "@/lib/storage";

export async function GET(_request: NextRequest, ctx: RouteContext<"/api/uploads/[uploadId]">) {
  const { uploadId } = await ctx.params;
  const user = await getSessionUser();
  const upload = await db.signedUpload.findUnique({ where: { id: uploadId }, include: { intern: { include: { section: true } } } });
  if (!upload || !user) return new Response("Not found", { status: 404 });
  const allowed =
    (user.role === "ADVISER" && upload.intern.section.ownerId === user.id) ||
    (user.role === "STUDENT" && upload.intern.userId === user.id);
  if (!allowed) return new Response("Not allowed", { status: 403 });
  const file = await readUpload(upload.storedName);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": upload.mimeType,
      "Content-Disposition": `inline; filename="${upload.fileName.replace(/"/g, "")}"`,
      "Cache-Control": "no-store",
    },
  });
}
