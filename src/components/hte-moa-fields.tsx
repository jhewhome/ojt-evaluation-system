import { dateInputValue, MOA_STATUS_OPTIONS } from "@/lib/hte-moa";

export function HteMoaFields({
  values,
  requireActive = false,
}: {
  values?: {
    moaStatus?: string | null;
    dateNotarized?: Date | null;
    moaValidity?: string | null;
    moaExpiry?: Date | null;
    moaLink?: string | null;
    moaFileName?: string | null;
    moaInactive?: boolean;
  };
  requireActive?: boolean;
}) {
  return (
    <div className="space-y-3 rounded-lg border border-stone-200 bg-white p-3">
      <div>
        <h3 className="text-sm font-semibold text-stone-900">MOA / Memorandum of Agreement</h3>
        <p className="text-xs text-stone-500">
          {requireActive
            ? "A new HTE can be added only when the MOA is active: Date Notarized is filled, the MOA has not expired, and the MOA PDF is uploaded."
            : "The HTE can accept interns when Date Notarized is filled and the MOA has not expired. Use Mark as inactive to turn it off even if the MOA is still valid."}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">MOA status</label>
          <select name="moaStatus" className="input" defaultValue={values?.moaStatus ?? (requireActive ? "WITH_MOA" : "")} required={requireActive}>
            {MOA_STATUS_OPTIONS.map((o) => (
              <option key={o.value || "unset"} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Date notarized</label>
          <input
            name="dateNotarized"
            type="date"
            className="input"
            defaultValue={dateInputValue(values?.dateNotarized)}
            required={requireActive}
          />
        </div>
        <div>
          <label className="label">Validity</label>
          <input
            name="moaValidity"
            className="input"
            placeholder="3 years"
            defaultValue={values?.moaValidity ?? ""}
          />
        </div>
        <div>
          <label className="label">Expiry date</label>
          <input name="moaExpiry" type="date" className="input" defaultValue={dateInputValue(values?.moaExpiry)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Link to scanned MOA</label>
          <input name="moaLink" className="input" placeholder="https://…" defaultValue={values?.moaLink ?? ""} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">{requireActive ? "MOA PDF" : "MOA PDF (optional)"}</label>
          <input
            name="moaPdf"
            type="file"
            accept=".pdf,application/pdf"
            required={requireActive && !values?.moaFileName}
            className="w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-stone-100 file:px-3 file:py-1.5 file:text-sm"
          />
          {values?.moaFileName ? (
            <p className="hint">Current file: {values.moaFileName}. Upload a new PDF to replace it.</p>
          ) : (
            <p className="hint">Upload the notarized MOA as a PDF.</p>
          )}
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm text-stone-700">
        <input type="checkbox" name="moaInactive" value="on" defaultChecked={values?.moaInactive ?? false} className="h-4 w-4 accent-[#7b1113]" />
        Mark as inactive
      </label>
    </div>
  );
}
