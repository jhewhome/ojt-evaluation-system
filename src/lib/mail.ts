export const EMAIL_ADVISER_NAME = "Jerome T. de Guzman";

const EMAIL_SIGNATURE = `${EMAIL_ADVISER_NAME}
Internship Adviser, PUP Institute of Technology`;

export function mailto(to: string | null | undefined, subject: string, body: string) {
  return `mailto:${encodeURIComponent(to ?? "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function loginDetailsEmail(opts: {
  studentName: string;
  studentNumber: string;
  tempPassword: string;
  appUrl: string;
}) {
  const subject = "Your PUP OJT Evaluation System login";
  const body = `Hi ${opts.studentName},

Your account for the OJT Evaluation System is ready.

Login page: ${opts.appUrl}/login
Username (student number): ${opts.studentNumber}
Temporary password: ${opts.tempPassword}

You will be asked to change this temporary password the first time you log in. After that, upload a PDF copy of your Certificate of Enrollment, then confirm your HTE and MOA or mark that you are not yet placed. Please keep the password private.

${EMAIL_SIGNATURE}`;
  return { subject, body };
}

export function studentNotice(opts: { studentName: string; appUrl: string }) {
  const subject = "Your OJT evaluation from your training supervisor is ready";
  const body = `Hi ${opts.studentName},

Your training supervisor has submitted your Evaluation Instrument for Student-Intern. Log in to the OJT Evaluation System to download and print it:

${opts.appUrl}

Have the printed copy signed where needed, then upload the scanned signed copy in the system and include it in your portfolio.

${EMAIL_SIGNATURE}`;
  return { subject, body };
}
