import Link from "next/link";
import { db } from "@/lib/db";
import { createHte, importHtes, mergeDuplicateHtes, mergeHte, updateHte } from "@/app/actions/adviser";
import { ActionForm } from "@/components/action-form";
import { HteSearch } from "@/components/hte-search";
import { PageHeader } from "@/components/ui";

const PAGE_SIZE = 25;

type Tab = "list" | "add" | "import";

function listHref(page: number, q: string) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/adviser/htes?${qs}` : "/adviser/htes";
}

function duplicateKey(h: { name: string; address: string | null; natureOfBusiness: string | null }) {
  const norm = (s: string | null) => (s ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  return `${norm(h.name)}|${norm(h.address)}|${norm(h.natureOfBusiness)}`;
}

export default async function HtesPage({ searchParams }: PageProps<"/adviser/htes">) {
  const sp = await searchParams;
  const tab: Tab = sp.tab === "add" || sp.tab === "import" ? sp.tab : "list";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const rawPage = typeof sp.page === "string" ? parseInt(sp.page, 10) : 1;
  const allHtes = await db.hte.findMany({ include: { _count: { select: { interns: true } } }, orderBy: { name: "asc" } });

  const tabs: { id: Tab; label: string; href: string }[] = [
    { id: "list", label: `HTE list (${allHtes.length})`, href: "/adviser/htes" },
    { id: "add", label: "Add HTE", href: "/adviser/htes?tab=add" },
    { id: "import", label: "Import from file", href: "/adviser/htes?tab=import" },
  ];

  return (
    <>
      <PageHeader
        title="HTE Directory"
        subtitle="Host Training Establishments shared by all sections. Fix spelling and merge duplicates so the tabulation uses one consistent name."
      />

      <nav className="mb-6 flex gap-1 border-b border-stone-200">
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

      {tab === "add" && <AddTab />}
      {tab === "import" && <ImportTab />}
      {tab === "list" && <ListTab allHtes={allHtes} q={q} rawPage={rawPage} />}
    </>
  );
}

function AddTab() {
  return (
    <div className="card max-w-2xl space-y-4">
      <div>
        <h2 className="font-semibold">Add an HTE</h2>
        <p className="text-sm text-stone-600">If the name already exists (ignoring capitals and extra spaces), it will not be duplicated.</p>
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
          Upload an Excel (.xlsx) or CSV (.csv) file. All tabs with a <b>Company Name</b> / <b>HTE</b> header are imported
          automatically, along with <b>Address</b> and <b>Nature of business</b> columns when present. Existing names are skipped.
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

function ListTab({ allHtes, q, rawPage }: { allHtes: HteRow[]; q: string; rawPage: number }) {
  const qLower = q.toLowerCase();
  const filtered = q
    ? allHtes.filter(
        (h) =>
          h.name.toLowerCase().includes(qLower) ||
          (h.address ?? "").toLowerCase().includes(qLower) ||
          (h.natureOfBusiness ?? "").toLowerCase().includes(qLower),
      )
    : allHtes;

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

  const suggestions = allHtes.map((h) => ({
    id: h.id,
    name: h.name,
    address: h.address,
    natureOfBusiness: h.natureOfBusiness,
  }));

  return (
    <>
      <div className="card mb-4 space-y-3">
        <HteSearch items={suggestions} initialQuery={q} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-stone-600">
            {filtered.length === 0
              ? "0 HTEs"
              : `Showing ${start + 1}–${Math.min(start + PAGE_SIZE, filtered.length)} of ${filtered.length} HTE${filtered.length === 1 ? "" : "s"}`}
            {q && ` matching “${q}”`}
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
          {q ? (
            <>
              No HTEs match “{q}”.{" "}
              <Link href="/adviser/htes?tab=add" className="link">
                Add it as a new HTE
              </Link>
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
              <summary className="flex cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden gap-3 px-4 py-3 hover:bg-stone-50">
                <span className="text-stone-400 transition group-open:rotate-90">›</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-stone-900">{h.name}</div>
                  <div className="truncate text-xs text-stone-500">
                    {[h.natureOfBusiness, h.address].filter(Boolean).join(" · ") || "No address or nature of business yet"}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${
                    h._count.interns > 0 ? "bg-brand/10 text-brand" : "bg-stone-100 text-stone-500"
                  }`}
                >
                  {h._count.interns} intern{h._count.interns === 1 ? "" : "s"}
                </span>
              </summary>
              <div className="grid gap-6 border-t border-stone-100 bg-stone-50/60 px-4 py-4 md:grid-cols-3">
                <ActionForm action={updateHte.bind(null, h.id)} className="space-y-3 md:col-span-2">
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
                  <button className="btn-primary btn-sm">Save changes</button>
                </ActionForm>
                <ActionForm
                  action={mergeHte.bind(null, h.id)}
                  className="space-y-3"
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
            <Link href={listHref(page - 1, q)} className="btn-secondary btn-sm">
              ← Previous
            </Link>
          ) : (
            <span className="btn-secondary btn-sm cursor-not-allowed opacity-50">← Previous</span>
          )}
          <span className="text-xs text-stone-600">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link href={listHref(page + 1, q)} className="btn-secondary btn-sm">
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
