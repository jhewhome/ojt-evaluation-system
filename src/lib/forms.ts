// Wording copied verbatim from the official PUP evaluation instruments.

export type FormKey = "STUDENT_INTERN" | "TRAINING_SUPERVISOR" | "HTE";

export const FORM_LABELS: Record<FormKey, string> = {
  STUDENT_INTERN: "Evaluation of Student-Intern (by Training Supervisor)",
  TRAINING_SUPERVISOR: "Evaluation of Training Supervisor (by Student)",
  HTE: "Evaluation of Host Training Establishment (by Student)",
};

export const FORM_SHORT: Record<FormKey, string> = {
  STUDENT_INTERN: "Student-Intern",
  TRAINING_SUPERVISOR: "Training Supervisor",
  HTE: "HTE",
};

export const FORM_SLUGS: Record<string, FormKey> = {
  "student-intern": "STUDENT_INTERN",
  "training-supervisor": "TRAINING_SUPERVISOR",
  hte: "HTE",
};

export const SLUG_OF: Record<FormKey, string> = {
  STUDENT_INTERN: "student-intern",
  TRAINING_SUPERVISOR: "training-supervisor",
  HTE: "hte",
};

/* ---------- Evaluation Instrument for Student-Intern (filled by HTE supervisor) ---------- */

export type InternItem = { text: string; max: number; technical?: boolean; maxNote?: string };

export const STUDENT_INTERN_GROUPS: { title: string; items: InternItem[] }[] = [
  {
    title: "CHARACTER (50%)",
    items: [
      { text: "The intern can be trusted with important and confidential information.", max: 10 },
      { text: "The intern shows courtesy and transparency in his/ her dealings with superiors and colleagues.", max: 10 },
      { text: "The intern displays responsibility and accountability in doing the assigned tasks.", max: 10 },
      { text: "The intern manifests resiliency during critical and difficult circumstances.", max: 10 },
      { text: "The intern shows commitment and hard work in the workplace.", max: 10 },
    ],
  },
  {
    title: "COMPETENCE (50%)",
    items: [
      { text: "The intern displays thoroughness, accuracy, and completeness in work output.", max: 5 },
      { text: "The intern practices timeliness in the completion of assigned tasks.", max: 5 },
      {
        text: "The intern manifests sound decision-making and logical thinking in dealing with simple problems related to his/her tasks.",
        max: 10,
      },
      { text: "The intern exhibits initiative and perseverance in the performance of duties and responsibilities.", max: 10 },
      {
        text: "The intern meets the technical skills required of the student intern by the HTE:",
        max: 15,
        technical: true,
        maxNote: "(distribution of this rating depends on skills specified)",
      },
      { text: "The intern shows great potential for employment in the company.", max: 5 },
    ],
  },
];

export const STUDENT_INTERN_ITEMS: InternItem[] = STUDENT_INTERN_GROUPS.flatMap((g) => g.items);

/* ---------- Evaluation Instrument for Training Supervisor (filled by student) ---------- */

export const TRAINING_SUPERVISOR_SECTIONS: { title: string; items: string[] }[] = [
  {
    title: "I. Mentoring /Coaching",
    items: [
      "Orients the students on the company goals, objectives, and policies",
      "Discusses the duties, responsibilities, and specific task related to internship training program outcomes",
      "Provides clear instructions, tips and advice on job-related task",
      "Encourages student-intern’s initiative, creativity and innovativeness in the workplace when necessary",
      "Gives student-intern the opportunity to raise issues and /or concerns to be address",
      "Reports to the concerned internship adviser the status of the student-intern’s training exposure",
    ],
  },
  {
    title: "II. Interpersonal Skills",
    items: [
      "Builds and environment of trust and encouragement that allows student-interns to foster their ideas and to cooperate",
      "Encourages the trainee to interact with colleagues",
      "Builds healthy working relationship with the student-intern to facilitate accomplishment of goals.",
      "Encourages collaborations and communication in the work station",
    ],
  },
  {
    title: "III. Work Ethics",
    items: [
      "Promotes professional and positive workplace behavior in terms of punctuality and productivity",
      "Ensures that all interactions are conducted with respect towards every individual",
      "Accept responsibility and accountability for decision and actions taken",
      "Uses appropriate oral and written communication in the workplace",
      "Respects inclusivity and diversity in the workplace",
    ],
  },
  {
    title: "IV.  Support and Assistance on Specific task",
    items: [
      "Provides the necessary resources to do the job successfully",
      "Sets clear expectations and standard measures for deliverable",
      "Allows the student-intern to participate in the work that directly correlates to their field of specialization",
      "Assist the student-intern in the technical and actual aspects of the training",
      "Assigns a regular schedule for consultation",
      "Maintains objectivity in evaluating and assessing student-intern",
      "Provides opportunities for learning and professionalism growth",
    ],
  },
  {
    title: "V.  Feedback Mechanism",
    items: [
      "Conducts weekly routine feedback on performance and expectations",
      "Gives constructive and regular descriptive feedback on student-interns’ progress",
      "Communicates to the internship adviser any concern, query, or issue regarding the internship",
      "Provides written evaluation for student-interns’ performance to further improve competitiveness",
      "Gives credit and recognitions for job-well done",
    ],
  },
];

export const TRAINING_SUPERVISOR_COUNT = TRAINING_SUPERVISOR_SECTIONS.reduce((n, s) => n + s.items.length, 0);

export const AGREE_SCALE = [
  { value: 5, label: "Strongly Agree" },
  { value: 4, label: "Agree" },
  { value: 3, label: "Moderately Agree" },
  { value: 2, label: "Disagree" },
  { value: 1, label: "Strongly Disagree" },
];

export const AGREE_MEAN = [
  { range: "4.21 – 5.00", label: "Strongly Agree", min: 4.21 },
  { range: "3.41 – 4.20", label: "Agree", min: 3.41 },
  { range: "2.61 – 3.40", label: "Moderately Agree", min: 2.61 },
  { range: "1.81 – 2.60", label: "Disagree", min: 1.81 },
  { range: "1.00 – 1.80", label: "Strongly Disagree", min: 1 },
];

/* ---------- Evaluation Instrument for Host Training Establishment (filled by student) ---------- */

export const HTE_ITEMS: string[] = [
  "Provides comprehensive Internship Plan to student-interns (company profile, objectives, job description, knowledge, and competencies, journal/DTR, list of equivalencies, and focal person)",
  "Orients student-interns on the standard rules and regulations, policies, potential projects, and respective work assignments in the HTE",
  "Commits to let student-interns undergo an Internship Program consistent with the requirements of the University: <i>Online Training (web-based)</i> or be subjected to <i>Work-from-Home</i> arrangements as delegated by the HTE and under the policies of the University",
  "Ensures that student-interns are rendering the training hours within the regular working hours",
  "Provides free relevant instruction, exposure, and training to the student-intern, consistent with its policies, rules, and regulations",
  "Treats the student-interns in a professional manner, and ensures that the student-interns are not exposed to any form of harassment/unethical practices or tasks and work assignments that are unreasonably risky, dangerous, or unrelated to the purposes of the Internship Program",
  "Observes safety measures for the student-interns and ensures quality of training",
  "Issues Certificate of Completion to the student- interns not later than two weeks after the completion of internship",
  "Attends appreciation dialogue/exit conference/culminating activity conducted by the College/Branch/Satellite Campuses",
];

export const COMPLIANCE_SCALE = [
  { value: 5, label: "Fully Compliant", pct: "91-100%" },
  { value: 4, label: "Compliant", pct: "66%-90%" },
  { value: 3, label: "Somewhat Compliant", pct: "41%-65%" },
  { value: 2, label: "Not Compliant", pct: "11%-40%" },
  { value: 1, label: "Fully Not Compliant", pct: "0%-10%" },
];

export const COMPLIANCE_MEAN = [
  { range: "4.51 – 5.00", label: "Full Compliant", min: 4.51 },
  { range: "3.51– 4.50", label: "Compliant", min: 3.51 },
  { range: "2.51 – 3.50", label: "Somewhat Compliant", min: 2.51 },
  { range: "1.51 – 2.50", label: "Not Compliant", min: 1.51 },
  { range: "1.00 – 1.50", label: "Fully Not Compliant", min: 1 },
];

/* ---------- helpers ---------- */

export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function stripTags(html: string) {
  return html.replace(/<[^>]+>/g, "");
}

export function mean(values: number[]) {
  const v = values.filter((n) => Number.isFinite(n) && n > 0);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
}

export function interpret(value: number, scale: { label: string; min: number }[]) {
  return scale.find((s) => value >= s.min)?.label ?? "";
}

export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function formatPercent(n: number) {
  return `${Number.isInteger(n) ? n : Number(n.toFixed(2))}%`;
}
