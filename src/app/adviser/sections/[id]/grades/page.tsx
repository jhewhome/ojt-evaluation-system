import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdviser } from "@/lib/auth";
import { internInclude, listName } from "@/lib/data";
import { parseJson } from "@/lib/forms";
import { saveSectionGrades } from "@/app/actions/adviser";
import { GradesheetTable, type GradeRow } from "@/components/gradesheet-table";
import { PageHeader } from "@/components/ui";

export default async function SectionGradesheetPage({ params }: PageProps<"/adviser/sections/[id]/grades">) {
  const user = await requireAdviser();
  const { id } = await params;
  const section = await db.section.findFirst({ where: { id, ownerId: user.id } });
  if (!section) notFound();

  const interns = await db.intern.findMany({ where: { sectionId: section.id }, include: internInclude });
  const sorted = [...interns].sort((a, b) => listName(a.user).localeCompare(listName(b.user)));

  const rows: GradeRow[] = sorted.map((intern) => {
    const ratings = parseJson<(number | null)[]>(intern.studentInternEval?.ratings, []);
    const supervisorTotal =
      intern.studentInternEval && ratings.length
        ? ratings.reduce<number>((sum, v) => sum + (Number(v) || 0), 0)
        : null;
    return {
      id: intern.id,
      studentNumber: intern.user.username,
      name: listName(intern.user),
      hte: intern.hte?.name ?? "",
      status: intern.status,
      supervisorTotal,
      supervisorGrade: intern.supervisorGrade,
      classStandingGrade: intern.classStandingGrade,
      portfolioGrade: intern.portfolioGrade,
    };
  });

  return (
    <>
      <PageHeader
        back={{ href: `/adviser/sections/${section.id}`, label: section.name }}
        title={`Gradesheet — ${section.name}`}
        subtitle="Adviser reference only (not shown to students and not printed on the PDF)."
      />
      <GradesheetTable
        sectionName={section.name}
        excelUrl={`/api/gradesheet/${section.id}`}
        initialWeights={{
          classStanding: section.classStandingWeight,
          portfolio: section.portfolioWeight,
          supervisor: section.supervisorWeight,
        }}
        rows={rows}
        action={saveSectionGrades.bind(null, section.id)}
      />
    </>
  );
}
