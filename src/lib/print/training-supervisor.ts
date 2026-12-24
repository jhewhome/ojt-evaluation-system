import "server-only";
import { AGREE_MEAN, LETTERS, TRAINING_SUPERVISOR_SECTIONS, parseJson } from "../forms";
import { fullName, type FullIntern } from "../data";
import { CHECK, documentHtml, esc, formatDate, type PrintDoc } from "./shared";

const CSS = `
  body { font-family: "Century Gothic", Questrial, Arial, sans-serif; font-size: 11pt; }
  h1 { font-size: 11.5pt; text-align: center; margin: 4px 0 22px; }
  .info { width: 6.55in; margin: 0 0 18px 0.45in; font-size: 10.5pt; line-height: 1.25; }
  .info .field .line { font-family: Calibri, Arial, sans-serif; }
  .info .w-course { flex: 1.1; } .info .w-term { flex: 1; } .info .w-ay { flex: 1; }
  .content { padding-left: 0.45in; }

  .legend { display: flex; align-items: flex-start; margin: 0 0 30px 0; font-family: "Times New Roman", serif; font-size: 11pt; }
  .legend .desc { margin-top: 18px; border: 1px solid #000; border-right: none; padding: 4px 10px 8px; width: 2.85in; }
  .legend .desc .t { font-weight: bold; font-family: "Century Gothic", Arial, sans-serif; font-size: 10.5pt; margin: -24px 0 6px 0.5in; }
  .legend .desc table td { padding: 0 6px 0 0; line-height: 1.15; }
  .legend .num { border: 1px solid #000; padding: 6px 10px 10px; width: 3.75in; }
  .legend .num table td, .legend .num table th { padding: 0 8px; line-height: 1.15; text-align: left; }

  table.rate { font-size: 10.5pt; }
  table.rate td { border: 1px solid #000; padding: 2px 4px; }
  table.rate tr.head td { background: #7b1113; color: #fff; border-color: #7b1113; padding: 0 4px; }
  table.rate td.n { width: 0.3in; text-align: center; vertical-align: middle; }
  table.rate td.rem { width: 1.25in; font-family: Calibri, Arial, sans-serif; font-size: 9.5pt; }
  table.rate td.item { padding-left: 0.6in; text-indent: -0.28in; height: 0.48in; }
  table.rate td.item .l { display: inline-block; width: 0.28in; text-indent: 0; }

  .comments-title { font-weight: bold; margin: 28px 0 10px 0.45in; font-size: 10.5pt; }
  .comments { margin-left: 0.45in; }
  .comments { --lines: 3; font-size: 10.5pt; }
  .sig { width: 3.4in; margin: 50px auto 0; text-align: center; }
  .sig .sigline { font-size: 11pt; }
  .date { width: 2.6in; margin: 46px auto 0; }
`;

export function trainingSupervisorDoc(intern: FullIntern): PrintDoc {
  const ev = intern.supervisorEval;
  const ratings = parseJson<number[]>(ev?.ratings, []);
  const remarks = parseJson<string[]>(ev?.remarks, []);
  const hte = intern.hte;
  const hteLine = [hte?.name, hte?.natureOfBusiness].filter(Boolean).join(" / ");

  let idx = 0;
  const rows = TRAINING_SUPERVISOR_SECTIONS.map((section) => {
    const head = `<tr class="head"><td>${esc(section.title)}</td>${[5, 4, 3, 2, 1]
      .map((v) => `<td class="n">${v}</td>`)
      .join("")}<td class="rem center" style="font-family:'Century Gothic',Arial,sans-serif;font-size:10.5pt">Remarks</td></tr>`;
    const items = section.items
      .map((text, i) => {
        const value = ratings[idx];
        const remark = remarks[idx] ?? "";
        idx++;
        return `<tr class="avoid-break"><td class="item"><span class="l">${LETTERS[i]}.</span>${esc(text)}</td>${[5, 4, 3, 2, 1]
          .map((v) => `<td class="n">${value === v ? CHECK : ""}</td>`)
          .join("")}<td class="rem fill">${esc(remark)}</td></tr>`;
      })
      .join("");
    return head + items;
  }).join("");

  const body = `
  <h1>EVALUATION INSTRUMENT for TRAINING SUPERVISOR</h1>
  <div class="info">
    <div class="field"><span class="label">Name of the Student:</span><span class="line">${esc(fullName(intern.user))}</span></div>
    <div class="field">
      <span class="label">Course/Year and Section:</span><span class="line w-course">${esc(intern.section.name)}</span>
      <span class="label">School Term:</span><span class="line w-term">${esc(intern.section.schoolTerm)}</span>
      <span class="label">Academic Year:</span><span class="line w-ay">${esc(intern.section.academicYear)}</span>
    </div>
    <div class="field"><span class="label">Name of the Host Training Establishment (HTE)/Nature of Industry:</span><span class="line">${esc(hteLine)}</span></div>
    <div class="field"><span class="label">HTE Address:</span><span class="line">${esc(hte?.address)}</span></div>
    <div class="field"><span class="label">Name of the Student Evaluator:</span><span class="line">${esc(ev ? fullName(intern.user) : "")}</span></div>
  </div>

  <div class="legend avoid-break">
    <div class="desc">
      <div class="t">Legend:</div>
      <table><tr><td class="bold" rowspan="5" style="vertical-align:top">Descriptive</td><td>5- Strongly Agree</td></tr>
      <tr><td>4- Agree</td></tr><tr><td>3- Moderately Agree</td></tr><tr><td>2- Disagree</td></tr><tr><td>1- Strongly Disagree</td></tr></table>
    </div>
    <div class="num">
      <div class="bold">Numerical</div>
      <table>
        <tr><th style="padding-left:0.45in">WEIGHTED MEAN</th><th>INTERPRETATION</th></tr>
        ${AGREE_MEAN.map((m) => `<tr><td style="padding-left:0.75in">${m.range}</td><td>${m.label}</td></tr>`).join("")}
      </table>
    </div>
  </div>

  <table class="rate">${rows}</table>

  <div class="avoid-break">
    <div class="comments-title">Comment/s:</div>
    <div class="ruled comments">${esc(ev?.comments)}</div>
    <div class="sig">
      <div class="signame" style="font-weight:normal">${esc(fullName(intern.user))}</div>
      <div class="sigline">(Signature Over Full Name of Student-intern)</div>
    </div>
    <div class="date"><div class="signame" style="font-weight:normal">${esc(formatDate(ev?.evaluationDate))}</div><div class="sigline">Date</div></div>
  </div>`;

  return {
    title: `Evaluation Instrument for Training Supervisor - ${fullName(intern.user)}`,
    html: documentHtml("Evaluation Instrument for Training Supervisor", CSS, body),
    margin: { top: 1.65, right: 0.5, bottom: 1.3, left: 0.55 },
  };
}
