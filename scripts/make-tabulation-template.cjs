// Builds templates/tabulation-template.xlsx from a filled tabulation workbook:
// keeps the header rows and one formatted data row per sheet, removes all student data.
// Run: node scripts/make-tabulation-template.cjs "<filled tabulation.xlsx>"
const ExcelJS = require("exceljs");
const path = require("path");

const FIRST_DATA_ROW = { "Student Intern": 7, "Training Supervisor": 6, "HTE Evaluation": 6 };
// Cells holding the section and adviser values next to the "Section:" / "ADVISER:" labels.
const HEADER_VALUE_COL = { "Student Intern": "C", "Training Supervisor": "D", "HTE Evaluation": "D" };

(async () => {
  const source = process.argv[2];
  if (!source) throw new Error("Pass the path of a filled tabulation workbook.");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(source);

  wb.eachSheet((ws) => {
    const first = FIRST_DATA_ROW[ws.name];
    if (!first) throw new Error(`Unexpected sheet "${ws.name}"`);
    ws.getRow(first).eachCell({ includeEmpty: true }, (cell) => {
      cell.value = null;
    });
    for (let r = first + 1; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.value = null;
        cell.style = {};
      });
      row.height = undefined;
    }
    const col = HEADER_VALUE_COL[ws.name];
    ws.getCell(`${col}2`).value = null;
    ws.getCell(`${col}3`).value = null;
  });

  // Criterion numbers on the Student Intern sheet read 1..6, 5, 8..11 in the coordinator's copy.
  wb.getWorksheet("Student Intern").getCell("J6").value = 7;

  const out = path.join(__dirname, "..", "templates", "tabulation-template.xlsx");
  await wb.xlsx.writeFile(out);
  console.log("wrote", out);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
