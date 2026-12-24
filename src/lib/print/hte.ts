import "server-only";
import { COMPLIANCE_MEAN, COMPLIANCE_SCALE, HTE_ITEMS, LETTERS, parseJson } from "../forms";
import { fullName, type FullIntern } from "../data";
import { CHECK, documentHtml, esc, type PrintDoc } from "./shared";

const CSS = `
  body { font-family: "Century Gothic", Questrial, Arial, sans-serif; font-size: 11pt; }
  h1 { font-size: 11.5pt; text-align: center; margin: 14px 0 24px; }
  .indent { padding-left: 0.4in; padding-right: 0.4in; }
  .info { width: 6.45in; font-weight: bold; line-height: 1.3; margin-bottom: 26px; }
  .info .line { font-weight: normal; font-family: Calibri, Arial, sans-serif; }
  .info .gap { height: 14px; }

  .legend-title { font-weight: bold; margin-bottom: 8px; }
  .legend { display: flex; gap: 0.12in; margin-bottom: 8px; font-family: Cambria, "Times New Roman", serif; font-size: 7.5pt; }
  .legend .desc { border: 1px solid #000; padding: 6px 8px; width: 2.75in; height: 0.95in; display: flex; gap: 12px; white-space: nowrap; }
  .legend .num { border: 1px solid #000; padding: 4px 8px; flex: 1; }
  .legend .num table th, .legend .num table td { padding: 0 6px; text-align: left; line-height: 1.15; }

  table.rate { font-family: Arial, Helvetica, sans-serif; font-size: 10.5pt; }
  table.rate td { border: 1px solid #000; padding: 3px 5px; }
  table.rate tr.head td { background: #7b1113; color: #fff; font-weight: bold; text-align: center; border-color: #7b1113; padding: 1px 4px; }
  table.rate td.n { width: 0.27in; text-align: center; vertical-align: middle; }
  table.rate td.rem { width: 1.55in; font-family: Calibri, Arial, sans-serif; font-size: 9.5pt; }
  table.rate td.item { width: 3.3in; text-align: justify; padding-left: 0.42in; text-indent: -0.24in; }
  table.rate td.item .l { display: inline-block; width: 0.24in; text-indent: 0; }

  .block { margin-top: 14px; }
  .block .t { font-weight: bold; margin-bottom: 4px; }
  .block .ruled { --lines: 3; font-family: Calibri, Arial, sans-serif; font-size: 10.5pt; }
  .short { width: 2.5in; border-bottom: 1px solid #000; height: 14px; }

  .sign { margin-top: 18px; }
  .sign .t { font-weight: bold; margin-bottom: 18px; }
  .sign .who { width: 2.05in; }
  .sign .cap { font-family: Arial, sans-serif; font-size: 10pt; white-space: nowrap; }
`;

export function hteDoc(intern: FullIntern): PrintDoc {
  const ev = intern.hteEval;
  const ratings = parseJson<number[]>(ev?.ratings, []);
  const remarks = parseJson<string[]>(ev?.remarks, []);
  const hte = intern.hte;

  const rows = HTE_ITEMS.map((text, i) => {
    const value = ratings[i];
    return `<tr class="avoid-break"><td class="item"><span class="l">${LETTERS[i]}.</span>${text}</td>${[5, 4, 3, 2, 1]
      .map((v) => `<td class="n">${value === v ? CHECK : ""}</td>`)
      .join("")}<td class="rem fill">${esc(remarks[i] ?? "")}</td></tr>`;
  }).join("");

  const body = `
  <div class="indent">
  <h1>EVALUATION INSTRUMENT for HOST TRAINING ESTABLISHMENT</h1>
  <div class="info">
    <div class="field"><span class="label">Name of HTE</span><span class="line">${esc(hte?.name)}</span></div>
    <div class="gap"></div>
    <div class="field"><span class="label">Address</span><span class="line">${esc(hte?.address)}</span></div>
    <div class="field" style="margin-top:6px"><span class="line"></span></div>
    <div class="gap"></div>
    <div>Nature of Business</div>
    <div class="field" style="margin-top:6px; width:6.3in"><span class="line">${esc(hte?.natureOfBusiness)}</span></div>
  </div>

  <div class="legend-title">Legend:</div>
  <div class="legend avoid-break">
    <div class="desc"><div class="bold">Descriptive:</div><div>${COMPLIANCE_SCALE.map(
      (s) => `${s.value} – ${s.label} (${s.pct})`,
    ).join("<br/>")}</div></div>
    <div class="num">
      <div class="bold">Numerical:</div>
      <table><tr><th style="padding-left:0.3in">WEIGHTED MEAN</th><th>INTERPRETATION</th></tr>
      ${COMPLIANCE_MEAN.map((m) => `<tr><td style="padding-left:0.45in">${m.range}</td><td>${m.label}</td></tr>`).join("")}
      </table>
    </div>
  </div>
  </div>

  <table class="rate">
    <tr class="head"><td>Performance Indicators</td>${[5, 4, 3, 2, 1].map((v) => `<td class="n">${v}</td>`).join("")}<td>Remarks</td></tr>
    ${rows}
  </table>

  <div class="indent">
  <div class="block avoid-break" style="margin-top:34px"><div class="t">Strength/s:</div><div class="ruled">${esc(ev?.strengths)}</div><div class="short"></div></div>
  <div class="block avoid-break"><div class="t">Area/s Needing Improvement:</div><div class="ruled">${esc(ev?.improvements)}</div><div class="short"></div></div>
  <div class="block avoid-break"><div class="t">Recommendation/s:</div><div class="ruled" style="--lines:2">${esc(ev?.recommendations)}</div></div>

  <div class="avoid-break">
    <div class="sign"><div class="t">Submitted by:</div>
      <div class="who"><div class="signame"></div>
      <div class="sigline cap" style="text-align:left">[Signature over Full Name of Internship Adviser]</div></div></div>
    <div class="sign"><div class="t">Noted by:</div>
      <div class="who"><div class="signame" style="font-weight:normal; text-transform:none; font-size:10pt">${esc(intern.section.coordinatorName)}</div>
      <div class="sigline cap" style="text-align:left">[Signature over Full Name of OJT Coordinator]</div></div></div>
  </div>
  </div>`;

  return {
    title: `Evaluation Instrument for HTE - ${fullName(intern.user)}`,
    html: documentHtml("Evaluation Instrument for Host Training Establishment", CSS, body),
    margin: { top: 1.65, right: 0.6, bottom: 1.3, left: 0.6 },
  };
}
