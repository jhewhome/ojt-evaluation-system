# OJT Evaluation System — PUP Institute of Technology

Collects the three OJT evaluation instruments online, prints them on the official
PUP long-bond templates, and fills in the coordinator's tabulation workbook.

| Instrument | Filled out by | How |
| --- | --- | --- |
| Evaluation Instrument for Student-Intern | HTE training supervisor | Private emailed link, no login, optional e-signature |
| Evaluation Instrument for Training Supervisor | Student | Student account |
| Evaluation Instrument for HTE | Student | Student account |

## Running it

Requirements: Node.js 20+ and Microsoft Edge (used to print the PDFs).

```powershell
npm install
npx prisma db push      # creates prisma/dev.db the first time
npm run dev             # http://localhost:3000
```

1. Open <http://localhost:3000/setup> once to create your adviser account.
2. Create a section, then add students one by one or paste rows from your class list
   (Student Number, Last Name, First Name, Middle Name, Email).
3. Students log in with their student number (first password = student number),
   enter their HTE and supervisor details, and fill out their two evaluations.
4. On each student's page, open the email draft for the supervisor link. When the
   supervisor submits, the student's page shows it and you can email the student.
5. Students download the PDFs, have them signed, and upload the signed scans.
   Tick "Portfolio submitted" on the roster when the hard copy is in.
6. Click **Download tabulation (.xlsx)** on the section page for the coordinator's file.

## Settings (`.env`)

| Variable | Meaning |
| --- | --- |
| `DATABASE_URL` | SQLite file, default `file:./dev.db` (inside `prisma/`) |
| `SESSION_SECRET` | Random string used to sign logins; keep it private |
| `BROWSER_PATH` | Path to `msedge.exe` (or Chrome) used for PDF printing |
| `APP_URL` | Address put in supervisor links. Supervisors outside your computer can only open them once the app is hosted or exposed through a tunnel. |

## Good to know

- The Final Grade and Summary of Grade tables are printed blank, to be filled by hand.
- On the tabulation's Student Intern sheet, the "Comment" column holds the supervisor's
  recommendation; students without an evaluation show ON-GOING OJT, DROPPED, or
  NO EVALUATION SUBMITTED.
- A supervisor link locks after submission; use "Reopen" on the student's page to allow changes.
  Student evaluations lock once a signed copy is uploaded (remove the upload to unlock).
- HTE names are matched ignoring case and punctuation. Use **HTE Directory** to fix or merge spellings.
- Uploaded scans are stored in `storage/uploads`. Back up that folder together with `prisma/dev.db`.

## Scripts

```powershell
# Try the system with sample data in a separate database (demo login: demo@pup.edu.ph / demo1234)
$env:DATABASE_URL="file:./demo.db"; npx prisma db push; npx tsx ./scripts/seed-demo.ts; npm run dev

# Render the three PDFs with sample answers
npx tsx --conditions=react-server ./scripts/preview-pdfs.ts <outputDir>

# Write the tabulation workbook for every section in the current database
npx tsx --conditions=react-server ./scripts/export-tabulation.ts <outputDir>

# Rebuild templates/tabulation-template.xlsx if the coordinator issues a new tabulation file
node scripts/make-tabulation-template.cjs "<filled tabulation.xlsx>"
```
