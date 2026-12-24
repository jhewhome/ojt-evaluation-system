export function mailto(to: string | null | undefined, subject: string, body: string) {
  return `mailto:${encodeURIComponent(to ?? "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function supervisorEmail(opts: {
  supervisorName?: string | null;
  studentName: string;
  hteName?: string | null;
  link: string;
  adviserName: string;
}) {
  const subject = `PUP OJT Evaluation of ${opts.studentName}`;
  const body = `Good day${opts.supervisorName ? `, ${opts.supervisorName}` : ""}!

I am the internship adviser of ${opts.studentName}${opts.hteName ? `, who is completing their on-the-job training at ${opts.hteName}` : ""}. As part of the practicum requirements of the Polytechnic University of the Philippines – Institute of Technology, may I request you to accomplish the Evaluation Instrument for Student-Intern through this link:

${opts.link}

No account or login is needed. The form takes about 5 to 10 minutes. You may sign it electronically on the form, or the student will bring the printed copy to you for signing.

Thank you very much for supporting our student-intern.

Respectfully,
${opts.adviserName}
Internship Adviser, PUP Institute of Technology`;
  return { subject, body };
}

export function loginDetailsEmail(opts: {
  studentName: string;
  studentNumber: string;
  tempPassword: string;
  appUrl: string;
  adviserName: string;
}) {
  const subject = "Your PUP OJT Evaluation System login";
  const body = `Hi ${opts.studentName},

Your account for the OJT Evaluation System is ready.

Login page: ${opts.appUrl}/login
Username (student number): ${opts.studentNumber}
Temporary password: ${opts.tempPassword}

You will be asked to change this temporary password the first time you log in. Please keep it private.

${opts.adviserName}
Internship Adviser, PUP Institute of Technology`;
  return { subject, body };
}

export function studentNotice(opts: { studentName: string; appUrl: string; adviserName: string }) {
  const subject = "Your OJT evaluation from your training supervisor is ready";
  const body = `Hi ${opts.studentName},

Your training supervisor has submitted your Evaluation Instrument for Student-Intern. Log in to the OJT Evaluation System to download and print it:

${opts.appUrl}

Have the printed copy signed where needed, then upload the scanned signed copy in the system and include it in your portfolio.

${opts.adviserName}`;
  return { subject, body };
}
