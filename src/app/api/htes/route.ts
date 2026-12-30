import { type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { buildHteWorkbook, loadHteList } from "@/lib/hte-list";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (user?.role !== "ADVISER") return new Response("Not allowed", { status: 403 });

  const sp = request.nextUrl.searchParams;
  const filters = {
    q: (sp.get("q") ?? "").trim(),
    collegeId: (sp.get("college") ?? "").trim(),
    program: (sp.get("program") ?? "").trim(),
    status: (sp.get("status") ?? "").trim(),
  };
  const rows = await loadHteList(filters);
  const bits = [filters.program && `Course: ${filters.program}`, filters.q && `search: ${filters.q}`].filter(Boolean);
  const title = bits.length ? `HTE Directory (${bits.join(", ")})` : "HTE Directory";
  const file = await buildHteWorkbook(rows, title);
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="HTE-Directory_${stamp}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
