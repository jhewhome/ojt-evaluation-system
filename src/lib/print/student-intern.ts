import "server-only";
import { STUDENT_INTERN_GROUPS, formatPercent, parseJson } from "../forms";
import { fullName, type FullIntern } from "../data";
import { documentHtml, esc, formatDate, type PrintDoc } from "./shared";

const CSS = `
  body { font-family: Calibri, Carlito, Arial, sans-serif; font-size: 11pt; }
  h1 { font-size: 12pt; text-align: center; margin: 4px 0 14px; letter-spacing: 0.2px; }
  .green { background: #e2efd9; }

  table.info { margin-bottom: 18px; }
  table.info td { padding: 2px 6px; border: 1px solid #fff; }
  table.info td.k { width: 1.75in; }

  table.rating { margin-bottom: 14px; }
  table.rating td, table.rating th { border: 1px solid #7f7f7f; padding: 3px 6px; }
  table.rating th { font-weight: bold; vertical-align: middle; }
  table.rating td.max, table.rating td.rate { text-align: center; vertical-align: middle; width: 1.25in; }
  table.rating td.rate { width: 1.1in; font-weight: bold; }
  table.rating td.item { padding-left: 34px; text-indent: -22px; }
  table.rating td.item .n { display: inline-block; width: 22px; text-indent: 0; }
  .maxnote { font-size: 8pt; line-height: 1.1; display: block; }
  .skills { margin: 2px 0 0 22px; text-indent: 0; }
  .skills .field { margin-top: 2px; }

  .reco-title { font-weight: bold; margin-top: 6px; }
  .reco { --lines: 4; margin-bottom: 36px; }

  table.evaluator { width: 4.7in; margin-bottom: 52px; }
  table.evaluator td { padding: 2px 0; font-weight: bold; }
  table.evaluator td.k { width: 1.55in; }
  table.evaluator td.c { width: 0.4in; }
  table.evaluator td.v { border-bottom: 1px solid #000; font-weight: normal; }

  .conforme { font-weight: bold; margin-bottom: 40px; }
  .student-sig { width: 3.1in; }

  .p3 { font-family: "Century Gothic", Questrial, Arial, sans-serif; }
  .p3 h2 { font-size: 13pt; text-align: center; margin: 4px 0 0; }
  .p3 .sub { text-align: center; font-weight: bold; font-size: 11pt; margin-bottom: 12px; }
  table.grade { width: 4.6in; margin: 0 auto; }
  table.grade td, table.grade th { border: 1px solid #000; padding: 4px 8px; font-size: 10.5pt; vertical-align: middle; }
  table.grade th { font-weight: bold; text-align: center; line-height: 1.05; }
  table.grade td.tall { height: 0.58in; }
  .adviser-sig { width: 3.3in; margin: 42px auto 34px; font-family: Arial, sans-serif; font-size: 10pt; }
  table.summary { width: 4.1in; margin: 0 auto; }
  table.summary td, table.summary th { border: 1px solid #000; padding: 4px 8px; font-size: 10.5pt; vertical-align: middle; }
  table.summary td.tall { height: 0.62in; }
`;

export function studentInternDoc(intern: FullIntern): PrintDoc {
  const ev = intern.studentInternEval;
  const ratings = parseJson<(number | null)[]>(ev?.ratings, []);
  const skills = parseJson<string[]>(ev?.technicalSkills, []);
  const total = ratings.reduce<number>((a, b) => a + (Number(b) || 0), 0);
  const jobDescription = ev?.jobDescription || intern.jobDescription || "";

  let n = 0;
  const rows = STUDENT_INTERN_GROUPS.map((group, gi) => {
    const head =
      gi === 0
        ? `<tr class="green"><th style="text-align:center">${group.title}</th><th class="center" style="width:1.25in">MAXIMUM RATING TO BE GIVEN</th><th class="center" style="width:1.1in">RATING</th></tr>`
        : `<tr class="green"><th style="text-align:center">${group.title}</th><td></td><td></td></tr>`;
    const items = group.items
      .map((item) => {
        const idx = n++;
        const value = ratings[idx];
        const shown = value === null || value === undefined || Number.isNaN(Number(value)) ? "" : formatPercent(Number(value));
        const skillLines = item.technical
          ? `<div class="skills">Please specify:${[0, 1, 2]
              .map((i) => `<div class="field"><span class="line">${esc(skills[i] ?? "")}</span></div>`)
              .join("")}${skills
              .slice(3)
              .map((s) => `<div class="field"><span class="line">${esc(s)}</span></div>`)
              .join("")}</div>`
          : "";
        return `<tr class="green avoid-break">
          <td class="item"><span class="n">${idx + 1}.</span>${esc(item.text)}${skillLines}</td>
          <td class="max">${item.max}%${item.maxNote ? `<span class="maxnote">${item.maxNote}</span>` : ""}</td>
          <td class="rate">${shown}</td>
        </tr>`;
      })
      .join("");
    return head + items;
  }).join("");

  const body = `
  <h1>EVALUATION INSTRUMENT FOR STUDENT-INTERN</h1>

  <table class="info green">
    <tr><td class="k">Intern’s Name</td><td class="fill">${esc(fullName(intern.user))}</td></tr>
    <tr><td class="k">Academic Program</td><td class="fill">${esc(intern.section.program)}</td></tr>
    <tr><td class="k">Section</td><td class="fill">${esc(intern.section.name)}</td></tr>
    <tr><td class="k">Host Training Establishment Name</td><td class="fill">${esc(intern.hte?.name)}</td></tr>
    <tr><td class="k" style="height:0.72in">Intern’s Job Description</td><td class="fill">${esc(jobDescription)}</td></tr>
    <tr><td class="k">Evaluator’s Name</td><td class="fill">${esc(ev?.evaluatorName ?? intern.supervisorName)}</td></tr>
    <tr><td class="k">Position</td><td class="fill">${esc(ev?.evaluatorPosition ?? intern.supervisorPosition)}</td></tr>
    <tr><td class="k">E-mail Address</td><td class="fill">${esc(ev?.evaluatorEmail ?? intern.supervisorEmail)}</td></tr>
    <tr><td class="k">Date of Evaluation</td><td class="fill">${esc(formatDate(ev?.evaluationDate))}</td></tr>
    <tr><td class="k" style="height:0.42in; vertical-align:bottom">Evaluator’s Signature</td>
        <td>${ev?.signature ? `<img src="${ev.signature}" style="height:0.5in; max-width:2.6in; object-fit:contain;" />` : ""}</td></tr>
  </table>

  <table class="rating">
    ${rows}
    <tr class="green avoid-break"><th colspan="2" class="center">TOTAL RATING (100%)</th><td class="rate">${ev ? formatPercent(total) : ""}</td></tr>
  </table>

  <div class="avoid-break">
    <div class="reco-title">Further Recommendation for the Student -Intern’s Growth:</div>
    <div class="ruled reco">${esc(ev?.recommendation)}</div>
  </div>

  <div class="avoid-break">
    <table class="evaluator">
      <tr><td class="k">Name of Evaluator</td><td class="c">:</td><td class="v">${esc(ev?.evaluatorName)}</td></tr>
      <tr><td class="k">Designation</td><td class="c">:</td><td class="v">${esc(ev?.evaluatorPosition)}</td></tr>
      <tr><td class="k">Date:</td><td class="c">:</td><td class="v">${esc(formatDate(ev?.evaluationDate))}</td></tr>
    </table>

    <div class="conforme">Conforme:</div>
    <div class="student-sig">
      <div class="signame">${esc(fullName(intern.user))}</div>
      <div class="sigline bold">[Signature over Student-Intern’s Name]</div>
    </div>
  </div>

  <div class="page-break p3">
    <h2>FINAL GRADE</h2>
    <div class="sub">(to be given by the Internship Adviser)</div>
    <table class="grade green">
      <tr><th>CATEGORY</th><th style="width:1.2in">PERCENTAGE</th><th style="width:1.1in">GRADE OBTAINED</th></tr>
      <tr><td class="tall">&nbsp;&nbsp;1.&nbsp;&nbsp; Class Standing</td><td class="center">(30%)</td><td></td></tr>
      <tr><td class="tall">&nbsp;&nbsp;2.&nbsp;&nbsp; Portfolio</td><td class="center">(30%)</td><td></td></tr>
      <tr><td class="tall" style="padding-left:28px; text-indent:-20px">&nbsp;&nbsp;3.&nbsp;&nbsp; Training<br/>Supervisor<br/>Evaluation</td><td class="center">(40%)</td><td></td></tr>
      <tr><td class="tall" style="text-align:right">TOTAL</td><td class="center">(100%)</td><td></td></tr>
    </table>
    <div class="adviser-sig"><div class="signame"></div><div class="sigline">[Signature over Full Name of Internship Adviser]</div></div>

    <h2 style="margin-bottom:12px">SUMMARY OF GRADE</h2>
    <table class="summary green">
      <tr><th>Final Evaluation Result</th><th style="width:1.15in">Final Grade</th></tr>
      <tr><td class="tall">Training Supervisor</td><td></td></tr>
      <tr><td class="tall">Internship Adviser</td><td></td></tr>
      <tr><td class="tall" style="text-align:right">TOTAL</td><td></td></tr>
    </table>
    <div class="adviser-sig"><div class="signame"></div><div class="sigline">[Signature over Full Name of Internship Adviser]</div></div>
  </div>`;

  return {
    title: `Evaluation Instrument for Student-Intern - ${fullName(intern.user)}`,
    html: documentHtml("Evaluation Instrument for Student-Intern", CSS, body),
    margin: { top: 1.65, right: 0.69, bottom: 1.3, left: 1 },
  };
}
