import { db } from "@/lib/db";
import { createHte, importHtes, mergeHte, updateHte } from "@/app/actions/adviser";
import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/ui";

export default async function HtesPage() {
  const htes = await db.hte.findMany({ include: { _count: { select: { interns: true } } }, orderBy: { name: "asc" } });

  return (
    <>
      <PageHeader
        title="HTE Directory"
        subtitle="Host Training Establishments shared by all sections. Add new ones here, import a list, fix spelling, and merge duplicates so the tabulation uses one consistent name."
      />

      <div className="mb-8 grid gap-6 md:grid-cols-2">
        <div className="card space-y-4">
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
            <div className="pt-2">
              <button className="btn-primary">Add HTE</button>
            </div>
          </ActionForm>
        </div>

        <div className="card space-y-4">
          <div>
            <h2 className="font-semibold">Import HTEs from a list</h2>
            <p className="text-sm text-stone-600">
              Upload an Excel (.xlsx) or CSV (.csv) file. The first column must be the HTE name. If the first row has headers, you can
              also include <b>Address</b> and <b>Nature of business</b> columns.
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
            <div className="pt-2">
              <button className="btn-secondary">Import HTEs</button>
            </div>
          </ActionForm>
        </div>
      </div>

      <div className="space-y-3">
        {htes.length === 0 && <p className="text-sm text-stone-600">No HTEs yet. They are added when you or your students enter an internship.</p>}
        {htes.map((h) => (
          <details key={h.id} className="card py-3">
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
              <span className="font-medium">{h.name}</span>
              <span className="text-xs text-stone-500">
                {h._count.interns} intern{h._count.interns === 1 ? "" : "s"}
                {!h.address && " · no address yet"}
              </span>
            </summary>
            <div className="mt-4 grid gap-6 md:grid-cols-3">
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
                <button className="btn-primary btn-sm">Save</button>
              </ActionForm>
              <ActionForm
                action={mergeHte.bind(null, h.id)}
                className="space-y-3"
                confirm={`Move all interns from "${h.name}" to the selected HTE and delete "${h.name}"?`}
              >
                <div>
                  <label className="label">Merge into</label>
                  <select name="targetId" className="input" defaultValue="">
                    <option value="" disabled>
                      Choose the correct HTE…
                    </option>
                    {htes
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
    </>
  );
}
