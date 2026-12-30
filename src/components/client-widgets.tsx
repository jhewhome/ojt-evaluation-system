"use client";

import { useEffect, useRef, useState } from "react";

export function CopyButton({ text, label = "Copy link" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn-secondary btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          const area = document.createElement("textarea");
          area.value = text;
          area.setAttribute("readonly", "");
          area.style.position = "fixed";
          area.style.left = "-9999px";
          document.body.appendChild(area);
          area.select();
          document.execCommand("copy");
          area.remove();
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? "Copied!" : label}
    </button>
  );
}

/** Draw-with-mouse/finger signature; stores a PNG data URL in a hidden input. */
export function SignaturePad({ name, initial }: { name: string; initial?: string | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [value, setValue] = useState(initial ?? "");
  const drawing = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = canvas.offsetWidth * ratio;
    canvas.height = canvas.offsetHeight * ratio;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0b1f5c";
    if (initial) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, canvas.offsetWidth, canvas.offsetHeight);
      img.src = initial;
    }
  }, [initial]);

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  return (
    <div>
      <canvas
        ref={canvasRef}
        className="h-36 w-full max-w-md touch-none rounded-lg border border-dashed border-stone-400 bg-white"
        onPointerDown={(e) => {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {}
          drawing.current = true;
          const ctx = e.currentTarget.getContext("2d")!;
          const p = point(e);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const ctx = e.currentTarget.getContext("2d")!;
          const p = point(e);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }}
        onPointerUp={(e) => {
          drawing.current = false;
          setValue(e.currentTarget.toDataURL("image/png"));
        }}
      />
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={() => {
            const c = canvasRef.current!;
            c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
            setValue("");
          }}
        >
          Clear signature
        </button>
        <span className="text-xs text-stone-500">{value ? "Signature captured." : "Optional — leave blank to sign the printed copy by hand."}</span>
      </div>
      <input type="hidden" name={name} value={value} />
    </div>
  );
}

/** Number inputs for the 11 weighted criteria with a running total. */
export function WeightedRatings({
  items,
  initial,
  skills = [],
}: {
  items: { text: string; max: number; group: string; technical?: boolean }[];
  initial: (number | null)[];
  skills?: string[];
}) {
  const [values, setValues] = useState<string[]>(items.map((_, i) => (initial[i] ?? "").toString()));
  const total = values.reduce((sum, v) => sum + (Number(v) || 0), 0);
  let lastGroup = "";

  return (
    <div className="overflow-x-auto rounded-lg border border-stone-200">
      <table className="table min-w-[520px]">
        <thead>
          <tr>
            <th>Criteria</th>
            <th className="w-28 text-center">Maximum</th>
            <th className="w-32 text-center">Rating (%)</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => {
            const header =
              item.group !== lastGroup ? (
                <tr key={`g${i}`}>
                  <td colSpan={3} className="bg-brand-light font-semibold text-brand">
                    {item.group}
                  </td>
                </tr>
              ) : null;
            lastGroup = item.group;
            const over = Number(values[i]) > item.max;
            return [
              header,
              <tr key={i}>
                <td>
                  <span className="mr-1 font-medium">{i + 1}.</span>
                  {item.text}
                  {item.technical && (
                    <div className="mt-2 space-y-1.5">
                      <span className="block text-xs text-stone-500">
                        Please specify (optional). The 15% is distributed across the skills listed.
                      </span>
                      {[0, 1, 2].map((k) => (
                        <input
                          key={k}
                          name={`skill_${k}`}
                          defaultValue={skills[k] ?? ""}
                          placeholder={`Skill ${k + 1}`}
                          className="input py-1.5 text-sm"
                        />
                      ))}
                    </div>
                  )}
                </td>
                <td className="text-center text-stone-600">{item.max}%</td>
                <td className="text-center">
                  <input
                    name={`rating_${i}`}
                    type="number"
                    required
                    min={0}
                    max={item.max}
                    step="any"
                    inputMode="decimal"
                    value={values[i]}
                    onChange={(e) => setValues((v) => v.map((x, k) => (k === i ? e.target.value : x)))}
                    className={`input w-24 text-center ${over ? "border-red-500" : ""}`}
                  />
                </td>
              </tr>,
            ];
          })}
          <tr>
            <td className="text-right font-semibold" colSpan={2}>
              TOTAL RATING (100%)
            </td>
            <td className="text-center text-lg font-bold text-brand">{Number(total.toFixed(2))}%</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
