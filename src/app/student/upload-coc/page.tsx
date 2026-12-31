import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { internNeedsCoc, internNeedsHteConfirm } from "@/lib/data";
import { uploadMyCoc } from "@/app/actions/student";
import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/ui";

export default async function UploadCocPage() {
  const user = await requireStudent();
  if (user.mustChangePassword) redirect("/account");
  const interns = await db.intern.findMany({
    where: { userId: user.id },
    include: { section: true },
    orderBy: { createdAt: "desc" },
  });
  const intern = interns.find(internNeedsCoc);
  if (!intern) {
    redirect(interns.some(internNeedsHteConfirm) ? "/student/confirm-hte" : "/student");
  }

  return (
    <>
      <PageHeader
        title="Upload your Certificate of Enrollment"
        subtitle={`${intern.section.name} · Upload a PDF copy of your Certificate of Enrollment before you can confirm your HTE or open the evaluations.`}
      />
      <div className="card max-w-2xl space-y-4">
        <p className="text-sm text-stone-600">
          This certificate is your proof that you are enrolled in the OJT subject. The file must be a PDF, up to 10 MB.
        </p>
        <ActionForm action={uploadMyCoc.bind(null, intern.id)} className="space-y-3">
          <div>
            <label className="label">Certificate of Enrollment PDF</label>
            <input
              name="cocPdf"
              type="file"
              accept=".pdf,application/pdf"
              required
              className="w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-stone-100 file:px-3 file:py-1.5 file:text-sm"
            />
          </div>
          <button className="btn-primary">Save certificate</button>
        </ActionForm>
      </div>
    </>
  );
}
