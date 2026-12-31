import { type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { formStatus, fullName, getIntern, internEvaluationsReady } from "@/lib/data";
import { FORM_SLUGS, type FormKey } from "@/lib/forms";
import { buildDoc, renderPdf } from "@/lib/pdf";

const FILE_TITLES: Record<FormKey, string> = {
  STUDENT_INTERN: "Evaluation-Instrument-for-Student-Intern",
  TRAINING_SUPERVISOR: "Evaluation-Instrument-for-Training-Supervisor",
  HTE: "Evaluation-Instrument-for-HTE",
};

export async function GET(request: NextRequest, ctx: RouteContext<"/api/pdf/[internId]/[form]">) {
  const { internId, form: slug } = await ctx.params;
  const form = FORM_SLUGS[slug];
  if (!form) return new Response("Unknown form", { status: 404 });

  const intern = await getIntern(internId);
  if (!intern) return new Response("Not found", { status: 404 });

  const token = request.nextUrl.searchParams.get("token");
  const user = await getSessionUser();
  const allowed =
    (user?.role === "ADVISER" && intern.section.ownerId === user.id) ||
    (user?.role === "STUDENT" && intern.userId === user.id) ||
    (form === "STUDENT_INTERN" && token !== null && token === intern.supervisorToken);
  if (!allowed) return new Response("Not allowed", { status: 403 });
  if (user?.role === "STUDENT" && !internEvaluationsReady(intern) && formStatus(intern, form) === "NOT_STARTED") {
    return new Response("Not allowed", { status: 403 });
  }

  try {
    const pdf = await renderPdf(buildDoc(intern, form));
    const name = `${FILE_TITLES[form]}_${fullName(intern.user).replace(/[^A-Za-z0-9]+/g, "_")}.pdf`;
    const disposition = request.nextUrl.searchParams.get("download") ? "attachment" : "inline";
    return new Response(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="${name}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error(e);
    return new Response(
      "Could not generate the PDF. Check that BROWSER_PATH in .env points to Microsoft Edge or Google Chrome.",
      { status: 500 },
    );
  }
}
