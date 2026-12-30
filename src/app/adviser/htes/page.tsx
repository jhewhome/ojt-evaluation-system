import Link from "next/link";
import { db } from "@/lib/db";
import { createHte, importHtes, mergeDuplicateHtes, mergeHte, updateHte } from "@/app/actions/adviser";
import { ActionForm } from "@/components/action-form";
import { HteFilters } from "@/components/hte-filters";
import { HteReportFilters } from "@/components/hte-report-filters";
import { HteSearch } from "@/components/hte-search";
import { HteMoaFields } from "@/components/hte-moa-fields";
import { HteVisibilityFields } from "@/components/hte-visibility-fields";
import { PageHeader, Pill } from "@/components/ui";
import { getCollegesWithPrograms } from "@/lib/catalog";
import { formatMoaDate } from "@/lib/hte-moa";
import { hteExportHref, hteListHref, loadHteList, type HteListFilters, type HteListRow } from "@/lib/hte-list";
import { hteReportExportHref, hteReportHref, loadHteReport, type HteReportFilters as ReportFilters, type HteReportRow } from "@/lib/hte-report";

const PAGE_SIZE = 25;

type Tab = "list" | "add" | "import" | "report";
type CatalogCollege = { id: string; name: string; shortName: string };
type CatalogProgram = { id: string; name: string; shortName: string | null; collegeId: string };

function duplicateKey(h: { name: string; address: string | null; natureOfBusiness: string | null }) {
  const norm = (s: string | null) => (s ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  return `${norm(h.name)}|${norm(h.address)}|${norm(h.natureOfBusiness)}`;
}

export default async function HtesPage({ searchParams }: PageProps<"/adviser/htes">) {
  const sp = await searchParams;
  const tab: Tab = sp.tab === "add" || sp.tab === "import" || sp.tab === "report" ? sp.tab : "list";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const collegeId = typeof sp.college === "string" ? sp.college.trim() : "";
  const program = typeof sp.program === "string" ? sp.program.trim() : "";
  const status = sp.status === "active" || sp.status === "inactive" ? sp.status : "";
  const rawPage = typeof sp.page === "string" ? parseInt(sp.page, 10) : 1;
  const filters: HteListFilters = { q, collegeId, program, status };
  const reportFilters: ReportFilters = { collegeId, program };
  const [allHtes, filteredHtes, suggestionHtes, colleges, reportRows] = await Promise.all([
    db.hte.findMany({ include: { _count: { select: { interns: true } } }, orderBy: { name: "asc" } }),
    loadHteList(filters),
    loadHteList({ q: "", collegeId, program, status }),
    getCollegesWithPrograms({ diplomasOnly: true }),
    tab === "report" ? loadHteReport(reportFilters) : Promise.resolve([] as HteReportRow[]),
  ]);

  const catalogColleges = colleges.map((c) => ({ id: c.id, name: c.name, shortName: c.shortName }));
  const catalogPrograms = colleges.flatMap((c) =>
    c.programs.map((p) => ({ id: p.id, name: p.name, shortName: p.shortName, collegeId: c.id })),
  );

  const tabs: { id: Tab; label: string; href: string }[] = [
    { id: "list", label: `HTE list (${allHtes.length})`, href: "/adviser/htes" },
    { id: "report", label: "Suggested HTEs", href: "/adviser/htes?tab=report" },
    { id: "add", label: "Add HTE", href: "/adviser/htes?tab=add" },
    { id: "import", label: "Import from file", href: "/adviser/htes?tab=import" },
  ];
  const downloadHref = tab === "report" ? hteReportExportHref(reportFilters) : hteExportHref(filters);
  const downloadLabel = tab === "report" ? "Download HTE report (.xlsx)" : "Download HTE list (.xlsx)";

  return (
    <>
      <PageHeader
        title="HTE Directory"
        subtitle="Host Training Establishments shared by all sections. An HTE can accept interns when its MOA Date Notarized is filled and the MOA has not expired. Add a new HTE only with an active MOA and the MOA PDF."
      />

      <div className="mb-6 flex flex-wrap items-end justify-between gap-2 border-b border-stone-200">
        <nav className="flex flex-wrap gap-1">
          {tabs.map((t) => (
            <Link
              key={t.id}
              href={t.href}
              className={`-mb-px rounded-t-lg border px-4 py-2 text-sm font-medium transition ${
                tab === t.id
                  ? "border-stone-200 border-b-white bg-white text-stone-900"
                  : "border-transparent text-stone-500 hover:text-stone-800"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <a href={downloadHref} className="btn mb-1.5 bg-emerald-700 text-white hover:bg-emerald-800">
          {downloadLabel}
        </a>
      </div>

      {tab === "add" && <AddTab colleges={catalogColleges} programs={catalogPrograms} />}
      {tab === "import" && <ImportTab />}
      {tab === "report" && (
        <ReportTab
          rows={reportRows}
          colleges={catalogColleges}
          programs={catalogPrograms}
          filters={reportFilters}
          rawPage={rawPage}
        />
      )}
      {tab === "list" && (
        <ListTab
          allHtes={allHtes}
          filteredHtes={filteredHtes}
          suggestionHtes={suggestionHtes}
          colleges={catalogColleges}
          programs={catalogPrograms}
          filters={filters}
          rawPage={rawPage}
        />
      )}
    </>
  );
}

function ReportTab({
  rows,
  colleges,
  programs,
  filters,
  rawPage,
}: {
  rows: HteReportRow[];
  colleges: CatalogCollege[];
  programs: CatalogProgram[];
  filters: ReportFilters;
  rawPage: number;
}) {
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.min(rawPage, totalPages) : 1;
  const start = (page - 1) * PAGE_SIZE;
  const pageRows = rows.slice(start, start + PAGE_SIZE);
  const suggestedCount = rows.filter((row) => row.suggested).length;
  const filterNote = [filters.program, filters.collegeId && colleges.find((c) => c.id === filters.collegeId)?.shortName]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <div className="card mb-4 space-y-3">
        <div>
          <h2 className="font-semibold">Suggested HTEs</h2>
          <p className="text-sm text-stone-600">
            Ranked by student HTE reviews and intern count. An HTE is labeled Suggested when its MOA is active, at least 2
            interns have trained there, at least 2 HTE evaluations are submitted, and the average score is 3.51 or higher
            (Compliant or Full Compliant).
          </p>
        </div>
        <HteReportFilters
          colleges={colleges}
          programs={programs.map((p) => ({ name: p.name, collegeId: p.collegeId, shortName: p.shortName }))}
          collegeId={filters.collegeId}
          program={filters.program}
        />
        <p className="text-xs text-stone-600">
          {rows.length === 0
            ? "0 HTEs with interns"
            : `Showing ${start + 1}–${Math.min(start + PAGE_SIZE, rows.length)} of ${rows.length} HTE${rows.length === 1 ? "" : "s"} with interns`}
          {filterNote && ` in ${filterNote}`}
          {rows.length > 0 && ` · ${suggestedCount} suggested`}
        </p>
      </div>

      {pageRows.length === 0 ? (
        <div className="card text-center text-sm text-stone-600">
          No HTEs have interns yet{filterNote ? ` for ${filterNote}` : ""}. The ranking appears after students are placed
          and the HTE evaluation is submitted.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
          <table className="table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Company</th>
                <th>Course</th>
                <th>Interns</th>
                <th>Average HTE score</th>
                <th>Suggested</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row) => (
                <tr key={row.id}>
                  <td className="whitespace-nowrap font-medium text-stone-700">{row.rank}</td>
                  <td>
                    <div className="font-medium text-stone-900">{row.name}</div>
                    {!row.active && <div className="text-xs text-stone-500">MOA inactive</div>}
                  </td>
                  <td>{row.courses.join(", ") || "—"}</td>
                  <td className="whitespace-nowrap">{row.internCount}</td>
                  <td>
                    {row.averageScore === null ? (
                      <span className="text-stone-500">No review yet</span>
                    ) : (
                      <>
                        <div className="font-medium text-stone-900">{row.averageScore.toFixed(2)}</div>
                        <div className="text-xs text-stone-500">
                          {row.interpretation}
                          {` · ${row.reviewCount} review${row.reviewCount === 1 ? "" : "s"}`}
                        </div>
                      </>
                    )}
                  </td>
                  <td>{row.suggested ? <Pill tone="emerald">Suggested</Pill> : <span className="text-stone-400">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between gap-2 text-sm">
          {page > 1 ? (
            <Link href={hteReportHref(page - 1, filters)} className="btn-secondary btn-sm">
              ← Previous
            </Link>
          ) : (
            <span className="btn-secondary btn-sm cursor-not-allowed opacity-50">← Previous</span>
          )}
          <span className="text-xs text-stone-600">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link href={hteReportHref(page + 1, filters)} className="btn-secondary btn-sm">
              Next →
            </Link>
          ) : (
            <span className="btn-secondary btn-sm cursor-not-allowed opacity-50">Next →</span>
          )}
        </div>
      )}
    </>
  );
}

function AddTab({ colleges, programs }: { colleges: CatalogCollege[]; programs: CatalogProgram[] }) {
  return (
    <div className="card space-y-4">
      <div>
        <h2 className="font-semibold">Add an HTE</h2>
        <p className="text-sm text-stone-600">
          A new HTE can be added only with an active MOA. Fill Date Notarized, confirm the MOA has not expired, and upload the MOA PDF.
          If the name already exists (ignoring capitals and extra spaces), it will not be duplicated.
        </p>
      </div>
      <ActionForm action={createHte} className="space-y-4" resetOnSuccess>
        <div>
          <label className="label">HTE name</label>
          <input name="name" className="input" placeholder="Adventus IT Services (Philippines) Inc." required />
        </div>
        <div>
          <label className="label">Address (optional)</label>
          <input name="address" className="input" />
        </div>
        <div>
          <label className="label">Nature of business (optional)</label>
          <input name="natureOfBusiness" className="input" />
        </div>
        <HteMoaFields requireActive />
        <HteVisibilityFields colleges={colleges} programs={programs} />
        <div className="flex items-center gap-3 pt-2">
          <button className="btn-primary">Add HTE</button>
          <Link href="/adviser/htes" className="link text-sm">
            Back to HTE list
          </Link>
        </div>
      </ActionForm>
    </div>
  );
}

function ImportTab() {
  return (
    <div className="card max-w-2xl space-y-4">
      <div>
        <h2 className="font-semibold">Import HTEs from a file</h2>
        <p className="text-sm text-stone-600">
          Upload an Excel (.xlsx) or CSV (.csv) file, including an OJT database sheet. Tabs with a <b>Company Name</b> / <b>HTE</b> header
          import the company, plus <b>Address</b>, <b>Nature of business</b>, <b>Course</b>, <b>MOA Status</b>, <b>Date Notarized</b>,{" "}
          <b>Validity</b>, <b>Expiry Date</b>, and <b>Link to Scanned MOA</b> when those columns are present. Date Notarized validates the
          HTE. Companies from the OJT database can be imported even when the MOA is inactive; only HTEs with an active MOA can accept
          interns. Upload the MOA PDF on the HTE after import. Existing names are kept, and a COURSE value such as Diploma in
          Information Technology is assigned to that HTE.
        </p>
      </div>
      <ActionForm action={importHtes} className="space-y-4" resetOnSuccess>
        <div>
          <label className="label">HTE list file</label>
          <input
            name="file"
            type="file"
            accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            required
            className="w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-stone-100 file:px-3 file:py-1.5 file:text-sm"
          />
        </div>
        <div className="flex items-center gap-3 pt-2">
          <button className="btn-primary">Import HTEs</button>
          <Link href="/adviser/htes" className="link text-sm">
            Back to HTE list
          </Link>
        </div>
      </ActionForm>
    </div>
  );
}

type HteRow = {
  id: string;
  name: string;
  address: string | null;
  natureOfBusiness: string | null;
  _count: { interns: number };
};

function moaSummary(h: HteListRow) {
  if (h.active) {
    return h.moaExpiry ? `MOA notarized ${formatMoaDate(h.dateNotarized)} · expires ${formatMoaDate(h.moaExpiry)}` : `MOA notarized ${formatMoaDate(h.dateNotarized)}`;
  }
  if (h.moaInactive) return "Marked inactive";
  if (h.moaStatus === "WITHOUT_MOA") return "Without MOA";
  if (!h.dateNotarized) return "No Date Notarized yet";
  if (h.moaStatus === "ON_PROCESS") return "MOA on process";
  if (h.moaExpiry) return `MOA expired ${formatMoaDate(h.moaExpiry)}`;
  return "Inactive";
}

function courseSummary(h: HteListRow) {
  if (h.visibleToAll) return "All courses and departments";
  const bits = [
    h.programs.length ? `Assigned: ${h.programs.join(", ")}` : "No course assigned",
    h.extraCourses.length ? `Also: ${h.extraCourses.join(", ")}` : "",
    h.extraColleges.length ? `Depts: ${h.extraColleges.join(", ")}` : "",
  ].filter(Boolean);
  return bits.join(" · ");
}

function ListTab({
  allHtes,
  filteredHtes,
  suggestionHtes,
  colleges,
  programs,
  filters,
  rawPage,
}: {
  allHtes: HteRow[];
  filteredHtes: HteListRow[];
  suggestionHtes: HteListRow[];
  colleges: CatalogCollege[];
  programs: CatalogProgram[];
  filters: HteListFilters;
  rawPage: number;
}) {
  const { q, collegeId, program, status } = filters;
  const filtered = filteredHtes;

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.min(rawPage, totalPages) : 1;
  const start = (page - 1) * PAGE_SIZE;
  const htes = filtered.slice(start, start + PAGE_SIZE);

  const seenKeys = new Set<string>();
  let duplicateCount = 0;
  for (const h of allHtes) {
    const key = duplicateKey(h);
    if (seenKeys.has(key)) duplicateCount++;
    else seenKeys.add(key);
  }

  const suggestions = suggestionHtes.map((h) => ({
    id: h.id,
    name: h.name,
    address: h.address,
    natureOfBusiness: h.natureOfBusiness,
  }));
  const filterNote = [program, collegeId && colleges.find((c) => c.id === collegeId)?.shortName, status === "active" ? "active" : status === "inactive" ? "inactive" : ""].filter(Boolean).join(" · ");

  return (
    <>
      <div className="card mb-4 space-y-3">
        <HteSearch items={suggestions} initialQuery={q} collegeId={collegeId} program={program} status={status} />
        <HteFilters
          colleges={colleges}
          programs={programs.map((p) => ({ name: p.name, collegeId: p.collegeId, shortName: p.shortName }))}
          collegeId={collegeId}
          program={program}
          status={status}
          q={q}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-stone-600">
            {filtered.length === 0
              ? "0 HTEs"
              : `Showing ${start + 1}–${Math.min(start + PAGE_SIZE, filtered.length)} of ${filtered.length} HTE${filtered.length === 1 ? "" : "s"}`}
            {q && ` matching “${q}”`}
            {filterNote && ` in ${filterNote}`}
          </p>
          {duplicateCount > 0 && (
            <ActionForm
              action={mergeDuplicateHtes}
              className="flex items-center gap-2"
              confirm={`Merge ${duplicateCount} duplicate HTE${duplicateCount === 1 ? "" : "s"} with the same name, address, and nature of business?`}
            >
              <span className="text-xs text-amber-700">
                {duplicateCount} exact duplicate{duplicateCount === 1 ? "" : "s"} found
              </span>
              <button className="btn-secondary btn-sm">Merge duplicates</button>
            </ActionForm>
          )}
        </div>
      </div>

      {htes.length === 0 ? (
        <div className="card text-center text-sm text-stone-600">
          {q || collegeId || program || status ? (
            <>
              No HTEs match the current search or filter. Assign a course or fill Date Notarized on the HTE, or{" "}
              <Link href="/adviser/htes?tab=add" className="link">
                add it as a new HTE
              </Link>
              .
            </>
          ) : (
            <>
              No HTEs yet.{" "}
              <Link href="/adviser/htes?tab=add" className="link">
                Add one
              </Link>{" "}
              or{" "}
              <Link href="/adviser/htes?tab=import" className="link">
                import a list
              </Link>
              .
            </>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
          {htes.map((h, i) => (
            <details key={h.id} className={`group ${i > 0 ? "border-t border-stone-100" : ""}`}>
              <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-3 hover:bg-stone-50 sm:items-center [&::-webkit-details-marker]:hidden">
                <span className="mt-0.5 text-stone-400 transition group-open:rotate-90 sm:mt-0">›</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-stone-900">{h.name}</div>
                  <div className="truncate text-xs text-stone-500">
                    {[h.natureOfBusiness, h.address].filter(Boolean).join(" · ") || "No address or nature of business yet"}
                  </div>
                  <div className="truncate text-xs text-stone-500">{courseSummary(h)}</div>
                  <div className="truncate text-xs text-stone-500">
                    {moaSummary(h)}
                    {h.moaFileName ? " · MOA PDF uploaded" : " · MOA PDF not uploaded"}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className={`rounded-full px-2 py-0.5 text-xs ${h.active ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-600"}`}>
                    {h.active ? "Active" : "Inactive"}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      h.internCount > 0 ? "bg-brand/10 text-brand" : "bg-stone-100 text-stone-500"
                    }`}
                  >
                    {h.internCount} intern{h.internCount === 1 ? "" : "s"}
                  </span>
                </div>
              </summary>
              <div className="space-y-6 border-t border-stone-100 bg-stone-50/60 px-4 py-4">
                <ActionForm action={updateHte.bind(null, h.id)} className="space-y-3">
                  <div>
                    <label className="label">Name</label>
                    <input name="name" className="input" defaultValue={h.name} required />
                  </div>
                  <div>
                    <label className="label">Address</label>
                    <input name="address" className="input" defaultValue={h.address ?? ""} />
                  </div>
                  <div>
                    <label className="label">Nature of business</label>
                    <input name="natureOfBusiness" className="input" defaultValue={h.natureOfBusiness ?? ""} />
                  </div>
                  <HteMoaFields
                    values={{
                      moaStatus: h.moaStatus,
                      dateNotarized: h.dateNotarized,
                      moaValidity: h.moaValidity,
                      moaExpiry: h.moaExpiry,
                      moaLink: h.moaLink,
                      moaFileName: h.moaFileName,
                      moaInactive: h.moaInactive,
                    }}
                  />
                  <div className="flex flex-wrap gap-3">
                    {h.moaFileName && (
                      <a href={`/api/htes/${h.id}/moa`} target="_blank" rel="noreferrer" className="link text-xs">
                        Open uploaded MOA PDF
                      </a>
                    )}
                    {h.moaLink && (
                      <a href={h.moaLink} target="_blank" rel="noreferrer" className="link text-xs">
                        Open scanned MOA
                      </a>
                    )}
                  </div>
                  <HteVisibilityFields
                    colleges={colleges}
                    programs={programs}
                    assignedProgramIds={h.assignedProgramIds}
                    visibleProgramIds={h.visibleProgramIds}
                    visibleCollegeIds={h.visibleCollegeIds}
                    visibleToAll={h.visibleToAll}
                  />
                  <button className="btn-primary btn-sm">Save changes</button>
                </ActionForm>
                <ActionForm
                  action={mergeHte.bind(null, h.id)}
                  className="max-w-xl space-y-3 border-t border-stone-200 pt-4"
                  confirm={`Move all interns from "${h.name}" to the selected HTE and delete "${h.name}"?`}
                >
                  <div>
                    <label className="label">Merge into</label>
                    <select name="targetId" className="input" defaultValue="" required>
                      <option value="" disabled>
                        Choose the correct HTE…
                      </option>
                      {allHtes
                        .filter((o) => o.id !== h.id)
                        .map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name}
                          </option>
                        ))}
                    </select>
                    <p className="hint">Use this when the same company was entered twice with different spellings.</p>
                  </div>
                  <button className="btn-secondary btn-sm">Merge</button>
                </ActionForm>
              </div>
            </details>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between gap-2 text-sm">
          {page > 1 ? (
            <Link href={hteListHref(page - 1, filters)} className="btn-secondary btn-sm">
              ← Previous
            </Link>
          ) : (
            <span className="btn-secondary btn-sm cursor-not-allowed opacity-50">← Previous</span>
          )}
          <span className="text-xs text-stone-600">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link href={hteListHref(page + 1, filters)} className="btn-secondary btn-sm">
              Next →
            </Link>
          ) : (
            <span className="btn-secondary btn-sm cursor-not-allowed opacity-50">Next →</span>
          )}
        </div>
      )}
    </>
  );
}
