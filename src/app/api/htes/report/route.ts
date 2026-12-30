import { type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { buildHteReportWorkbook, loadHteReport } from "@/lib/hte-report";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (user?.role !== "ADVISER") return new Response("Not allowed", { status: 403 });

  const sp = request.nextUrl.searchParams;
  const filters = {
    collegeId: (sp.get("college") ?? "").trim(),
    program: (sp.get("program") ?? "").trim(),
  };
  const rows = await loadHteReport(filters);
  const title = filters.program ? `Suggested HTEs (${filters.program})` : "Suggested HTEs";
  const file = await buildHteReportWorkbook(rows, title);
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="HTE-Report_${stamp}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
