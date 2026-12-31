import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { internNeedsCoc, internNeedsHteConfirm } from "@/lib/data";
import { formatMoaDate, hteInactiveReason, hteIsActive } from "@/lib/hte-moa";
import { loadHteList } from "@/lib/hte-list";
import { confirmMyHte } from "@/app/actions/student";
import { StudentHteConfirmForm } from "@/components/student-hte-confirm-form";
import { PageHeader } from "@/components/ui";

export default async function ConfirmHtePage() {
  const user = await requireStudent();
  if (user.mustChangePassword) redirect("/account");
  const interns = await db.intern.findMany({
    where: { userId: user.id },
    include: { hte: true, section: true },
    orderBy: { createdAt: "desc" },
  });
  if (interns.some(internNeedsCoc)) redirect("/student/upload-coc");
  const intern = interns.find(internNeedsHteConfirm);
  if (!intern) redirect("/student");

  const [all, matched] = await Promise.all([
    loadHteList({ q: "", collegeId: "", program: "", status: "" }),
    loadHteList({ q: "", collegeId: intern.section.collegeId ?? "", program: intern.section.program, status: "" }),
  ]);
  const visible = new Map<string, (typeof all)[number]>();
  for (const h of all) {
    if (h.unassigned || h.visibleToAll) visible.set(h.id, h);
  }
  for (const h of matched) visible.set(h.id, h);
  if (intern.hte) {
    const current = all.find((h) => h.id === intern.hte?.id);
    if (current) visible.set(current.id, current);
  }

  const htes = [...visible.values()]
    .filter((h) => h.active || h.id === intern.hte?.id)
    .map((h) => ({
      name: h.name,
      address: h.address,
      natureOfBusiness: h.natureOfBusiness,
      active: h.active,
      reason: hteInactiveReason(h),
      dateNotarized: formatMoaDate(h.dateNotarized),
      hasDirectoryPdf: Boolean(h.moaFileName),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const currentActive = intern.hte ? hteIsActive(intern.hte) : false;

  return (
    <>
      <PageHeader
        title="Confirm your HTE and MOA"
        subtitle={`${intern.section.name} · Choose your Host Training Establishment and upload the MOA PDF so it can be checked against the directory. If OJT has not started, mark that you are not yet placed.`}
      />
      <div className="card max-w-2xl space-y-4">
        {intern.hte && !currentActive && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Your current HTE does not have an active MOA. Choose an HTE with an active MOA, or ask your internship adviser.
          </p>
        )}
        {htes.every((h) => !h.active) && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            No HTE in the directory has an active MOA yet. An HTE becomes active after Date Notarized is filled and the MOA has not expired.
          </p>
        )}
        <StudentHteConfirmForm
          action={confirmMyHte.bind(null, intern.id)}
          htes={htes}
          currentName={intern.hte?.name}
          currentFileName={intern.studentMoaFileName}
        />
      </div>
    </>
  );
}
