/**
 * The company behind the demo, shaped on the SRS: the CTO as the only Admin (DEC-003), about 17
 * people across the four teams it names (MERN Stack, AI & Innovation, Marketing, Research), each
 * with a Team Lead, plus their projects, skills and how each person tends to work (DEC-025). Pure
 * data: demo-entries.ts turns it into weeks of entries, and seed-demo-company.ts writes both.
 * Apart from the CTO, the people and their work are illustrative, not the real roster (D22).
 */
import type { EmployeeStatus, ProjectStatus, Role } from '@matz/shared';

/** The company's email domain; every demo account has an address on it. */
const EMAIL_DOMAIN = 'matzsolutions.com';

const emailFor = (name: string) => `${name.toLowerCase().replace(' ', '.')}@${EMAIL_DOMAIN}`;

/** One account per role to sign in with; they all share DEMO_PASSWORD. */
export const DEMO_SIGN_INS = {
  admin: emailFor('Talha Sheikh'),
  teamLead: emailFor('Ahmed Raza'),
  employee: emailFor('Ayesha Khan'),
} as const;

/** How far back the entries go, so this month, last month and a skill's whole journey show up. */
export const DEMO_WEEKS = 12;

export interface DemoSkill {
  name: string;
  category: string;
  active: boolean;
  /** How many learning sessions people usually need before they mark the skill Completed. */
  sessions: number;
}

export const DEMO_SKILLS: readonly DemoSkill[] = [
  { name: 'Git & code review', category: 'MERN / Dev', active: true, sessions: 3 },
  { name: 'TypeScript', category: 'MERN / Dev', active: true, sessions: 6 },
  { name: 'React', category: 'MERN / Dev', active: true, sessions: 8 },
  { name: 'Node.js', category: 'MERN / Dev', active: true, sessions: 7 },
  { name: 'Express', category: 'MERN / Dev', active: true, sessions: 4 },
  { name: 'MongoDB', category: 'MERN / Dev', active: true, sessions: 6 },
  { name: 'Testing with Vitest', category: 'MERN / Dev', active: true, sessions: 4 },
  { name: 'Docker basics', category: 'MERN / Dev', active: true, sessions: 4 },
  { name: 'Next.js', category: 'MERN / Dev', active: true, sessions: 6 },
  { name: 'jQuery', category: 'MERN / Dev', active: false, sessions: 3 },
  { name: 'Prompt engineering', category: 'AI / ML', active: true, sessions: 5 },
  { name: 'Python for data', category: 'AI / ML', active: true, sessions: 7 },
  { name: 'Machine learning basics', category: 'AI / ML', active: true, sessions: 8 },
  { name: 'LLM evaluation', category: 'AI / ML', active: true, sessions: 5 },
  { name: 'OCR with Tesseract', category: 'AI / ML', active: true, sessions: 4 },
  { name: 'SEO', category: 'Marketing', active: true, sessions: 5 },
  { name: 'Copywriting', category: 'Marketing', active: true, sessions: 4 },
  { name: 'Google Analytics', category: 'Marketing', active: true, sessions: 5 },
  { name: 'Paid social ads', category: 'Marketing', active: true, sessions: 4 },
  { name: 'Research methods', category: 'Research', active: true, sessions: 6 },
  { name: 'Survey design', category: 'Research', active: true, sessions: 4 },
  { name: 'Data visualisation', category: 'Research', active: true, sessions: 5 },
  { name: 'Qualitative analysis', category: 'Research', active: true, sessions: 5 },
  { name: 'Public speaking', category: 'Soft skills', active: true, sessions: 4 },
  { name: 'Technical writing', category: 'Soft skills', active: true, sessions: 3 },
];

export interface DemoProject {
  name: string;
  status: ProjectStatus;
  /** What people working on it write in their entries. */
  tasks: readonly string[];
}

export interface DemoTeam {
  name: string;
  projects: readonly DemoProject[];
  /** The skills its members learn, in the order a newcomer would take them. */
  skills: readonly string[];
  meetings: readonly string[];
  /** A regular meeting: on which weekdays (Monday is 1), for how long, and what it is called. */
  rhythm: { days: readonly number[]; title: string; minutes: number };
}

export const DEMO_TEAMS: readonly DemoTeam[] = [
  {
    name: 'MERN Stack',
    projects: [
      {
        name: 'HR & Payroll Portal',
        status: 'active',
        tasks: [
          'Built the leave request form and its validation',
          'Fixed payslip PDF rendering on Safari',
          'Added role-based access to the approvals screen',
          'Wrote API tests for the payroll run endpoint',
          'Reviewed PR #212: attendance import',
          'Refactored the timesheet reducer and removed duplicate fetches',
          'Debugged the 401 refresh loop after token expiry',
          'Added pagination to the employee directory',
          'Set up the staging deployment for the new build',
          'Wrote the migration for the leave balance field',
        ],
      },
      {
        name: 'Retail POS Web App',
        status: 'active',
        tasks: [
          'Implemented barcode scan input on the checkout page',
          'Fixed a rounding error in the discount calculation',
          'Added an offline queue for failed sale submissions',
          'Reviewed PR #98: receipt printing',
          'Wrote Cypress tests for the refund flow',
          'Added a compound index to speed up product search',
          'Built the daily sales summary endpoint',
          'Investigated duplicate orders caused by double taps',
          'Updated the inventory sync job',
          'Paired on the stock adjustment screen',
        ],
      },
      {
        name: 'Logistics Tracking Dashboard',
        status: 'starting',
        tasks: [
          'Sketched the data model for shipments and routes',
          'Set up the monorepo and CI for the project',
          'Built the shipment list with filters',
          'First pass at the map integration',
          'Wrote the shipment status API',
          'Estimated the first sprint with the client',
        ],
      },
      {
        name: 'Internal Design System',
        status: 'reviving',
        tasks: [
          'Audited existing components for accessibility',
          'Rebuilt the Button and Input components with design tokens',
          'Documented the spacing and colour tokens',
          'Added keyboard tests for the dropdown',
        ],
      },
      { name: 'Legacy CRM Migration', status: 'completed', tasks: [] },
    ],
    skills: [
      'Git & code review',
      'TypeScript',
      'React',
      'Node.js',
      'Express',
      'MongoDB',
      'Testing with Vitest',
      'Docker basics',
      'Next.js',
    ],
    meetings: [
      'Sprint planning',
      'Sprint retrospective',
      'Client call: requirements',
      'Design review with UX',
      'Backlog grooming',
      'One-to-one with the team lead',
    ],
    rhythm: { days: [1, 2, 3, 4, 5], title: 'Daily stand-up', minutes: 15 },
  },
  {
    name: 'AI & Innovation',
    projects: [
      {
        name: 'Urdu-English Support Chatbot',
        status: 'active',
        tasks: [
          'Tuned the system prompts for refund questions',
          'Labelled 200 support conversations by intent',
          'Evaluated answers against the 50-question test set',
          'Built the retrieval pipeline over the help centre articles',
          'Fixed hallucinated links in answers',
          'Added a hand-off to a human agent',
          'Reviewed conversation logs from the pilot',
          'Wrote the evaluation report for the client',
        ],
      },
      {
        name: 'Demand Forecasting Model',
        status: 'starting',
        tasks: [
          'Cleaned two years of sales data',
          'Explored seasonality by product category',
          'Trained a baseline model and compared it with last year',
          'Built the feature pipeline in pandas',
          'Documented the data assumptions with the client',
        ],
      },
      {
        name: 'Resume Screening Assistant',
        status: 'reviving',
        tasks: [
          'Reviewed bias checks on the ranking output',
          'Refactored the parsing step for PDF resumes',
          'Wrote unit tests for the skills extractor',
          'Updated the scoring rubric with HR',
        ],
      },
      { name: 'Invoice OCR Pipeline', status: 'dormant', tasks: [] },
    ],
    skills: [
      'Python for data',
      'Prompt engineering',
      'Machine learning basics',
      'LLM evaluation',
      'OCR with Tesseract',
    ],
    meetings: [
      'Model review',
      'Client call: chatbot pilot',
      'Sprint planning',
      'Data quality check-in',
      'One-to-one with the team lead',
    ],
    rhythm: { days: [1, 2, 3, 4, 5], title: 'Daily stand-up', minutes: 15 },
  },
  {
    name: 'Marketing',
    projects: [
      {
        name: 'Website Redesign & SEO',
        status: 'active',
        tasks: [
          'Wrote the new homepage copy',
          'Fixed meta titles on 40 service pages',
          'Reviewed the wireframes with design',
          'Submitted the updated sitemap',
          'Compressed the hero images and rechecked page speed',
          'Audited backlinks and listed 15 to remove',
          'Wrote three service page drafts',
        ],
      },
      {
        name: 'Q4 Product Launch Campaign',
        status: 'active',
        tasks: [
          'Drafted the launch email sequence',
          'Scheduled social posts for launch week',
          'Briefed the designer on banner sizes',
          'Reviewed ad performance and moved budget',
          'Prepared the press note for local outlets',
          'Built the campaign tracking sheet',
        ],
      },
      {
        name: 'LinkedIn Thought Leadership Series',
        status: 'active',
        tasks: [
          'Interviewed the CTO for the first article',
          "Edited and published this week's post",
          'Analysed engagement on the last five posts',
          "Planned next month's topics",
        ],
      },
      { name: 'Brand Guidelines 2026', status: 'completed', tasks: [] },
    ],
    skills: ['Copywriting', 'SEO', 'Google Analytics', 'Paid social ads'],
    meetings: [
      'Campaign planning',
      'Content review',
      'Client call: brand feedback',
      'One-to-one with the team lead',
    ],
    rhythm: { days: [1, 4], title: 'Marketing sync', minutes: 30 },
  },
  {
    name: 'Research',
    projects: [
      {
        name: 'EdTech Market Study 2026',
        status: 'active',
        tasks: [
          'Screened 30 competitor sites and logged their pricing',
          'Summarised the desk research findings',
          'Coded interview transcripts, round two',
          'Drafted the market sizing section',
          'Built the comparison table for the report',
          'Reviewed the survey draft with the team lead',
        ],
      },
      {
        name: 'SME Digital Adoption Survey',
        status: 'reviving',
        tasks: [
          'Cleaned the survey responses',
          'Cross-tabbed the results by company size',
          'Drafted the findings summary',
          'Followed up with 12 respondents',
        ],
      },
      {
        name: 'Customer Interview Programme',
        status: 'active',
        tasks: [
          'Interviewed a customer about onboarding',
          'Wrote up the interview notes',
          'Recruited participants by email',
          'Synthesised themes across eight interviews',
        ],
      },
    ],
    skills: [
      'Research methods',
      'Survey design',
      'Data visualisation',
      'Qualitative analysis',
      'Public speaking',
    ],
    meetings: ['Findings review', 'Client call: study scope', 'One-to-one with the team lead'],
    rhythm: { days: [1, 4], title: 'Research sync', minutes: 30 },
  },
];

/** How a person tends to spend and log their days. Shares are of their working blocks. */
export interface Persona {
  learning: number;
  meetings: number;
  admin: number;
  /** The chance they log any given working day; some people forget now and then. */
  logs: number;
  /** Usual start, in minutes after 09:00. */
  startOffset: number;
  /** Usual working hours in a day, not counting lunch. */
  dayHours: number;
}

const EMPLOYEE_PERSONA: Persona = {
  learning: 0.1,
  meetings: 0.1,
  admin: 0.06,
  logs: 0.94,
  startOffset: 0,
  dayHours: 8,
};

export interface DemoPerson {
  name: string;
  email: string;
  role: Role;
  /** Index into DEMO_TEAMS; null for the Admin. */
  team: number | null;
  status: EmployeeStatus;
  /** Between projects, so their work is logged as Bench. */
  onBench?: boolean;
  /** How long ago they joined; the newest hires have only weeks of history. */
  joinedDaysAgo: number;
  persona: Persona;
}

const person = (
  name: string,
  team: number,
  extra: Partial<Omit<DemoPerson, 'name' | 'team' | 'persona'>> & {
    persona?: Partial<Persona>;
  } = {},
): DemoPerson => {
  const { persona, ...rest } = extra;
  return {
    name,
    email: emailFor(name),
    role: 'employee',
    team,
    status: 'active',
    joinedDaysAgo: 500,
    ...rest,
    persona: { ...EMPLOYEE_PERSONA, ...persona },
  };
};

const LEAD = { meetings: 0.22, admin: 0.08, learning: 0.04, logs: 0.96, dayHours: 8.5 };

export const DEMO_PEOPLE: readonly DemoPerson[] = [
  // The CTO, the company's only Admin (DEC-003). Admins belong to no team (ADM05).
  {
    name: 'Talha Sheikh',
    email: DEMO_SIGN_INS.admin,
    role: 'admin',
    team: null,
    status: 'active',
    joinedDaysAgo: 1100,
    persona: { ...EMPLOYEE_PERSONA, meetings: 0.5, admin: 0.35, learning: 0.15, logs: 0.85 },
  },
  person('Ahmed Raza', 0, {
    email: DEMO_SIGN_INS.teamLead,
    role: 'team_lead',
    joinedDaysAgo: 900,
    persona: { ...LEAD, startOffset: -10 },
  }),
  person('Ayesha Khan', 0, {
    email: DEMO_SIGN_INS.employee,
    joinedDaysAgo: 640,
    persona: { logs: 0.98, learning: 0.1 },
  }),
  person('Bilal Ahmed', 0, {
    joinedDaysAgo: 420,
    persona: { logs: 0.88, dayHours: 7.5, learning: 0.12, startOffset: 30 },
  }),
  person('Hira Siddiqui', 0, {
    joinedDaysAgo: 520,
    persona: { logs: 0.96, dayHours: 8.5, learning: 0.16 },
  }),
  // Left two weeks ago: their history stays in the reports (ADM07).
  person('Kamran Yousaf', 0, { status: 'deactivated', joinedDaysAgo: 700 }),
  // A new hire still onboarding (D13): mostly learning, and keen to log everything.
  person('Faizan Akhtar', 0, {
    status: 'onboarding',
    joinedDaysAgo: 42,
    persona: { learning: 0.36, meetings: 0.12, logs: 0.99 },
  }),
  person('Usman Tariq', 1, { role: 'team_lead', joinedDaysAgo: 820, persona: LEAD }),
  person('Fatima Noor', 1, {
    joinedDaysAgo: 560,
    persona: { learning: 0.13, dayHours: 8.5, logs: 0.96 },
  }),
  person('Hamza Ali', 1, { joinedDaysAgo: 380, persona: { dayHours: 7.5, logs: 0.9 } }),
  person('Rabia Anwar', 1, {
    status: 'onboarding',
    joinedDaysAgo: 35,
    persona: { learning: 0.4, meetings: 0.12, logs: 0.98 },
  }),
  person('Zainab Hussain', 2, { role: 'team_lead', joinedDaysAgo: 760, persona: LEAD }),
  person('Omar Farooq', 2, { joinedDaysAgo: 450, persona: { learning: 0.08, logs: 0.92 } }),
  person('Saad Qureshi', 2, { joinedDaysAgo: 300, persona: { learning: 0.14 } }),
  person('Mehwish Baig', 2, {
    joinedDaysAgo: 210,
    persona: { learning: 0.12, meetings: 0.14, logs: 0.95 },
  }),
  person('Maryam Iqbal', 3, {
    role: 'team_lead',
    joinedDaysAgo: 880,
    persona: { ...LEAD, meetings: 0.18 },
  }),
  person('Danish Shah', 3, {
    onBench: true,
    joinedDaysAgo: 610,
    persona: { learning: 0.3, logs: 0.9 },
  }),
  person('Iqra Javed', 3, { joinedDaysAgo: 340, persona: { logs: 0.95 } }),
];
