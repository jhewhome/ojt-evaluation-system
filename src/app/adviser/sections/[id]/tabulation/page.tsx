import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdviser } from "@/lib/auth";
import { internInclude } from "@/lib/data";
import { buildTabulationData } from "@/lib/tabulation";
import { PageHeader } from "@/components/ui";
import { TabulationPreview } from "@/components/tabulation-preview";

export default async function SectionTabulationPage({ params }: PageProps<"/adviser/sections/[id]/tabulation">) {
  const user = await requireAdviser();
  const { id } = await params;
  const section = await db.section.findFirst({ where: { id, ownerId: user.id } });
  if (!section) notFound();

  const interns = await db.intern.findMany({ where: { sectionId: section.id }, include: internInclude });
  const data = buildTabulationData(interns);

  return (
    <>
      <PageHeader
        back={{ href: `/adviser/sections/${section.id}`, label: section.name }}
        title={`Tabulation preview — ${section.name}`}
        subtitle="Review all three sheets before downloading the Excel file for the OJT coordinator."
        actions={
          <a href={`/api/tabulation/${section.id}`} className="btn-primary w-full sm:w-auto">
            Download tabulation (.xlsx)
          </a>
        }
      />
      <TabulationPreview sectionName={section.name} adviserNames={section.adviserNames} data={data} />
    </>
  );
}
