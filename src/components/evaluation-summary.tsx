import {
  AGREE_MEAN,
  COMPLIANCE_MEAN,
  TRAINING_SUPERVISOR_SECTIONS,
  formatPercent,
  interpret,
  mean,
  parseJson,
  type FormKey,
} from "@/lib/forms";
import type { FullIntern } from "@/lib/data";

/** One-line result of an evaluation: total rating or weighted mean with its interpretation. */
export function EvaluationSummary({ intern, form }: { intern: FullIntern; form: FormKey }) {
  if (form === "STUDENT_INTERN") {
    const ev = intern.studentInternEval;
    if (!ev) return null;
    const total = parseJson<number[]>(ev.ratings, []).reduce((a, b) => a + (Number(b) || 0), 0);
    return (
      <p className="text-sm">
        Total rating: <b>{formatPercent(Number(total.toFixed(2)))}</b> · by {ev.evaluatorName}
        {ev.signature ? " · e-signed" : ""}
      </p>
    );
  }
  if (form === "TRAINING_SUPERVISOR") {
    const ev = intern.supervisorEval;
    if (!ev) return null;
    const ratings = parseJson<number[]>(ev.ratings, []);
    const overall = mean(ratings);
    let k = 0;
    const parts = TRAINING_SUPERVISOR_SECTIONS.map((s) => {
      const m = mean(ratings.slice(k, k + s.items.length));
      k += s.items.length;
      return { title: s.title.replace(/^[IVX]+\.\s*/, ""), m };
    });
    return (
      <div className="text-sm">
        <p>
          Weighted mean: <b>{overall.toFixed(2)}</b> ({interpret(overall, AGREE_MEAN)})
        </p>
        <p className="mt-1 text-xs text-stone-500">{parts.map((p) => `${p.title} ${p.m.toFixed(2)}`).join(" · ")}</p>
      </div>
    );
  }
  const ev = intern.hteEval;
  if (!ev) return null;
  const overall = mean(parseJson<number[]>(ev.ratings, []));
  return (
    <p className="text-sm">
      Weighted mean: <b>{overall.toFixed(2)}</b> ({interpret(overall, COMPLIANCE_MEAN)})
    </p>
  );
}
