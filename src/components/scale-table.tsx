import { LETTERS } from "@/lib/forms";

/** 5-to-1 radio grid with a remarks box per item, matching the paper instruments' layout. */
export function ScaleTable({
  sections,
  scale,
  ratings,
  remarks,
}: {
  sections: { title: string; items: string[] }[];
  scale: { value: number; label: string }[];
  ratings: number[];
  remarks: string[];
}) {
  let index = 0;
  return (
    <div className="overflow-x-auto rounded-lg border border-stone-200">
      <p className="px-3 pt-2 text-xs text-stone-500 md:hidden">Swipe sideways to rate each item.</p>
      <table className="w-full min-w-[640px] text-sm">
        {sections.map((section) => (
          <tbody key={section.title}>
            <tr className="bg-brand text-white">
              <th className="px-3 py-2 text-left font-medium">{section.title}</th>
              {scale.map((s) => (
                <th key={s.value} className="w-12 px-1 py-2 text-center font-medium" title={s.label}>
                  {s.value}
                </th>
              ))}
              <th className="w-48 px-3 py-2 text-left font-medium">Remarks</th>
            </tr>
            {section.items.map((text, i) => {
              const idx = index++;
              return (
                <tr key={idx} className="border-t border-stone-100 odd:bg-white even:bg-stone-50/60">
                  <td className="px-3 py-2">
                    <span className="mr-1.5 font-medium">{LETTERS[i]}.</span>
                    <span dangerouslySetInnerHTML={{ __html: text }} />
                  </td>
                  {scale.map((s) => (
                    <td key={s.value} className="text-center">
                      <label className="flex h-full cursor-pointer justify-center py-2" title={`${s.value} – ${s.label}`}>
                        <input
                          type="radio"
                          name={`rating_${idx}`}
                          value={s.value}
                          defaultChecked={ratings[idx] === s.value}
                          required
                          className="h-4 w-4 accent-[#7b1113]"
                        />
                      </label>
                    </td>
                  ))}
                  <td className="px-2 py-1.5">
                    <input name={`remark_${idx}`} className="input py-1 text-xs" defaultValue={remarks[idx] ?? ""} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
    </div>
  );
}

export function ScaleLegend({ scale }: { scale: { value: number; label: string; pct?: string }[] }) {
  return (
    <div className="flex flex-wrap gap-2 text-xs">
      {scale.map((s) => (
        <span key={s.value} className="rounded-full bg-stone-100 px-2.5 py-1">
          <b>{s.value}</b> – {s.label}
          {s.pct ? ` (${s.pct})` : ""}
        </span>
      ))}
    </div>
  );
}
