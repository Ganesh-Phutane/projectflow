import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUser } from '@/auth/AuthContext';
import { api } from '@/lib/api';

export const SECTORS = ['IT', 'Finance', 'Healthcare', 'Education', 'Manufacturing', 'Marketing', 'Other'] as const;
export type Sector = (typeof SECTORS)[number];

export const WORK_MODES = ['Hybrid', 'Remote', 'On-site', 'Flexible'] as const;
export type WorkMode = (typeof WORK_MODES)[number];

export const EXPERIENCE_LEVELS = ['Entry / Intern', 'Junior (1-2 yrs)', 'Mid-Level (3-5 yrs)', 'Senior (5+ yrs)', 'Lead / Principal'] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

export const INTERVIEW_MODES = ['general', 'voice', 'technical', 'behavioral'] as const;
export type InterviewMode = (typeof INTERVIEW_MODES)[number];

export const TIMEZONE_PRESETS = [
  { id: 'Local', label: 'Local (Auto-detect)', zone: Intl.DateTimeFormat().resolvedOptions().timeZone },
  { id: 'Asia/Kolkata', label: 'IST (India) — Bengaluru / Mumbai', zone: 'Asia/Kolkata' },
  { id: 'America/New_York', label: 'ET (New York)', zone: 'America/New_York' },
  { id: 'America/Los_Angeles', label: 'PT (Los Angeles)', zone: 'America/Los_Angeles' },
  { id: 'Europe/London', label: 'GMT/BST (London)', zone: 'Europe/London' },
  { id: 'Asia/Singapore', label: 'SGT (Singapore)', zone: 'Asia/Singapore' },
  { id: 'Asia/Dubai', label: 'GST (Dubai)', zone: 'Asia/Dubai' },
  { id: 'Australia/Sydney', label: 'AET (Sydney)', zone: 'Australia/Sydney' },
  { id: 'UTC', label: 'UTC', zone: 'UTC' },
] as const;

export interface CareerProfileData {
  preferredField: string;
  workMode: string;
  experienceLevel: string;
  headline: string;
  bio: string;
  phone: string;
  location: string;
  linkedinUrl: string;
  portfolioUrl: string;
  githubUrl: string;
  skills: string[];
  targetRoles: string[];
  interestsData: {
    workStyle: string;
    educationSnapshot: string;
    careerGoalNote: string;
    strengths: Record<string, number>;
  };
  assessmentData: {
    answers: Record<string, string>;
    completedAt?: string;
  };
  potentialReport: {
    overallScore: number;
    dimensions: { name: string; score: number }[];
    coreStrengths: string[];
    growthAreas: string[];
    roadmap90Days: { phase: string; focus: string; milestone: string }[];
  } | null;
  consentPreferences: {
    aiFeedback: boolean;
    resumeMatching: boolean;
    analyticsOptIn: boolean;
  };
  timezone: string;
  themePreference: 'system' | 'light' | 'dark';
  onboarded: boolean;
}

export interface ResumeDoc {
  id: string;
  title: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  notes?: string | null;
  extractedText: string;
  createdAt: string;
  updatedAt: string;
}

export interface OpportunityItem {
  id: string;
  title: string;
  companyName: string;
  companyOverview: string;
  field: Sector;
  experienceLevel: string;
  workMode: WorkMode;
  location: string;
  type: 'Job' | 'Internship';
  openSeats: number;
  isDemo: boolean;
  summary: string;
  qualifications: string[];
  requiredSkills: string[];
}

export interface JobApplicationItem {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  field: string;
  workMode: string;
  location: string;
  status: string;
  notes?: string | null;
  resumeSnapshot?: {
    id: string;
    title: string;
    fileName: string;
    extractedText: string;
    frozenAt: string;
  } | null;
  appliedAt: string;
}

export interface InterviewTurn {
  question: string;
  answer: string;
  sampleStrongAnswer: string;
  fillerCount: number;
  score: number;
}

export interface InterviewSessionItem {
  id: string;
  jobTitle: string;
  companyName: string;
  interviewMode: InterviewMode;
  resumeId?: string | null;
  transcript: InterviewTurn[];
  scores: {
    overall: number;
    clarity: number;
    pace: number;
    technicalDepth: number;
    structure: number;
    fillerWordCount: number;
  };
  feedback: {
    strengths: string[];
    improvements: string[];
    fairnessNote: string;
  };
  createdAt: string;
}

export interface GrowthGoalItem {
  id: string;
  title: string;
  category: string;
  targetDate?: string | null;
  status: 'Planned' | 'In Progress' | 'Completed';
  notes?: string | null;
  createdAt: string;
}

export interface LearningActivityItem {
  id: string;
  title: string;
  type: string;
  provider: string;
  hours: number;
  date: string;
  status: string;
  createdAt: string;
}

export interface SavedOpportunityItem {
  id: string;
  jobId: string;
  jobData: OpportunityItem;
  createdAt: string;
}

export interface CareerWorkspace {
  profile: CareerProfileData;
  resumes: ResumeDoc[];
  applications: JobApplicationItem[];
  interviews: InterviewSessionItem[];
  goals: GrowthGoalItem[];
  learningActivities: LearningActivityItem[];
  savedOpportunities: SavedOpportunityItem[];
}

export const DEFAULT_PROFILE: CareerProfileData = {
  preferredField: 'IT',
  workMode: 'Hybrid',
  experienceLevel: 'Mid-Level (3-5 yrs)',
  headline: '',
  bio: '',
  phone: '',
  location: '',
  linkedinUrl: '',
  portfolioUrl: '',
  githubUrl: '',
  skills: ['TypeScript', 'React', 'System Design', 'Problem Solving'],
  targetRoles: ['Full Stack Engineer', 'Technical Product Lead'],
  interestsData: {
    workStyle: 'Hybrid collaboration',
    educationSnapshot: '',
    careerGoalNote: '',
    strengths: {
      'Analytical Problem Solving': 8,
      'System & Architecture Thinking': 7,
      'Cross-Functional Communication': 8,
      'Execution & Ownership': 9,
    },
  },
  assessmentData: { answers: {} },
  potentialReport: null,
  consentPreferences: {
    aiFeedback: true,
    resumeMatching: true,
    analyticsOptIn: true,
  },
  timezone: 'Local',
  themePreference: 'system',
  onboarded: false,
};

export const MARKET_TRENDS: {
  id: string;
  field: Sector;
  role: string;
  demandGrowth: string;
  workMode: WorkMode;
  level: string;
  outlook: string;
  topSkills: string[];
  sourceLabel: string;
}[] = [
  {
    id: 'trend-1',
    field: 'IT',
    role: 'AI & Full-Stack Platform Engineer',
    demandGrowth: '+34% YoY',
    workMode: 'Hybrid',
    level: 'Mid-Level (3-5 yrs)',
    outlook: 'High demand for engineers combining TypeScript/React product craft with API reliability and applied AI workflows.',
    topSkills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'LLM Integration'],
    sourceLabel: 'Tech Talent Outlook Q4',
  },
  {
    id: 'trend-2',
    field: 'IT',
    role: 'Cloud & DevSecOps Specialist',
    demandGrowth: '+28% YoY',
    workMode: 'Remote',
    level: 'Senior (5+ yrs)',
    outlook: 'Multi-tenant SaaS teams prioritize automated CI/CD, observability, and zero-trust access control.',
    topSkills: ['Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'Security'],
    sourceLabel: 'Cloud Hiring Index',
  },
  {
    id: 'trend-3',
    field: 'Finance',
    role: 'FinTech Risk & Data Analyst',
    demandGrowth: '+22% YoY',
    workMode: 'Hybrid',
    level: 'Mid-Level (3-5 yrs)',
    outlook: 'Automated credit scoring, KYC/AML compliance, and real-time portfolio telemetry drive strong hiring.',
    topSkills: ['SQL', 'Python', 'Risk Modeling', 'Compliance', 'Tableau'],
    sourceLabel: 'FinServ Workforce Brief',
  },
  {
    id: 'trend-4',
    field: 'Healthcare',
    role: 'Digital Health Systems Lead',
    demandGrowth: '+26% YoY',
    workMode: 'Hybrid',
    level: 'Mid-Level (3-5 yrs)',
    outlook: 'Telemedicine platforms and interoperable patient portals require privacy-first engineering and workflow design.',
    topSkills: ['HL7/FHIR', 'Data Privacy', 'Product Ops', 'SQL', 'QA'],
    sourceLabel: 'HealthTech Career Pulse',
  },
  {
    id: 'trend-5',
    field: 'Marketing',
    role: 'Growth & Product Marketing Strategist',
    demandGrowth: '+19% YoY',
    workMode: 'Remote',
    level: 'Junior (1-2 yrs)',
    outlook: 'B2B SaaS teams seek data-literate marketers who pair funnel analytics with clear technical storytelling.',
    topSkills: ['Lifecycle CRM', 'SEO', 'SQL Analytics', 'Experimentation', 'Copywriting'],
    sourceLabel: 'SaaS Growth Report',
  },
  {
    id: 'trend-6',
    field: 'Education',
    role: 'EdTech Curriculum & Learning Designer',
    demandGrowth: '+17% YoY',
    workMode: 'Flexible',
    level: 'Entry / Intern',
    outlook: 'Interactive cohort-based platforms value structured rubrics, project-based assessments, and accessible UX.',
    topSkills: ['Instructional Design', 'Rubrics', 'UX Writing', 'Video Scripting'],
    sourceLabel: 'EdTech Skills Digest',
  },
  {
    id: 'trend-7',
    field: 'Manufacturing',
    role: 'Industrial IoT & Supply Chain Analyst',
    demandGrowth: '+21% YoY',
    workMode: 'On-site',
    level: 'Mid-Level (3-5 yrs)',
    outlook: 'Smart factories and predictive maintenance pipelines blend ERP data with real-time floor telemetry.',
    topSkills: ['ERP', 'Power BI', 'IoT Telemetry', 'Lean Six Sigma', 'Python'],
    sourceLabel: 'Industry 4.0 Outlook',
  },
];

export const ASSESSMENT_QUESTIONS = [
  {
    id: 'q1',
    prompt: '1. How do you naturally approach an ambiguous, high-stakes problem?',
    options: [
      { value: 'systems', label: 'Break it into subsystems, map dependencies, and design a clear architecture first.' },
      { value: 'rapid', label: 'Build a small prototype quickly, test assumptions with users, and iterate.' },
      { value: 'data', label: 'Gather metrics, benchmarks, and historical patterns before committing to a direction.' },
      { value: 'collab', label: 'Align stakeholders early, clarify constraints, and coordinate a shared execution plan.' },
    ],
  },
  {
    id: 'q2',
    prompt: '2. What role do you naturally take in cross-functional team projects?',
    options: [
      { value: 'architect', label: 'Technical / analytical anchor who ensures quality, edge cases, and maintainability.' },
      { value: 'driver', label: 'Delivery driver who unblocks teammates, tracks milestones, and keeps momentum high.' },
      { value: 'explorer', label: 'Creative problem-solver who brings fresh ideas, tooling, and UX polish.' },
      { value: 'mentor', label: 'Communicator & mentor who bridges business goals with engineering execution.' },
    ],
  },
  {
    id: 'q3',
    prompt: '3. How do you learn new tools or domains fastest?',
    options: [
      { value: 'build', label: 'Hands-on building — shipping a real mini-project end to end.' },
      { value: 'docs', label: 'Deep reading of official specs, architecture docs, and mental models.' },
      { value: 'pair', label: 'Pair programming, code reviews, and discussing trade-offs with peers.' },
      { value: 'teach', label: 'Summarizing what I learn into notes, checklists, or team walkthroughs.' },
    ],
  },
  {
    id: 'q4',
    prompt: '4. Which outcome gives you the highest career satisfaction?',
    options: [
      { value: 'craft', label: 'Shipping a reliable, fast, beautifully crafted product people use daily.' },
      { value: 'scale', label: 'Solving tough scalability, performance, or automation bottlenecks.' },
      { value: 'impact', label: 'Seeing measurable business or customer metrics move because of my work.' },
      { value: 'growth', label: 'Leading initiatives and helping teammates level up their craft.' },
    ],
  },
];

export function computePotentialReport(
  answers: Record<string, string>,
  profile: CareerProfileData,
): NonNullable<CareerProfileData['potentialReport']> {
  const strengthsMap = profile.interestsData.strengths;
  const avgStrength =
    Object.values(strengthsMap).reduce((a, b) => a + b, 0) / Math.max(1, Object.values(strengthsMap).length);
  const answeredCount = Object.keys(answers).length;
  const base = Math.round(avgStrength * 7.5 + answeredCount * 5);
  const overallScore = Math.min(96, Math.max(64, base));

  const dimensions = [
    { name: 'Problem Solving', score: Math.min(98, overallScore + (answers.q1 === 'systems' ? 6 : 2)) },
    { name: 'Execution & Ownership', score: Math.min(98, overallScore + (answers.q2 === 'driver' ? 7 : 3)) },
    { name: 'Adaptability & Learning', score: Math.min(98, overallScore + (answers.q3 === 'build' ? 6 : 2)) },
    { name: 'Communication & Clarity', score: Math.min(98, overallScore + (answers.q2 === 'mentor' ? 8 : 1)) },
    { name: 'Domain Readiness', score: Math.min(98, 60 + profile.skills.length * 5) },
  ];

  const coreStrengths = [
    answers.q1 === 'systems' ? 'Structured systems decomposition & edge-case foresight' : 'Pragmatic, iterative problem resolution',
    answers.q2 === 'driver' ? 'High-ownership delivery & milestone momentum' : 'Cross-functional collaboration & technical clarity',
    `Strong foundation in ${profile.skills.slice(0, 3).join(', ') || profile.preferredField}`,
  ];

  const growthAreas = [
    'Quantify project outcomes with crisp before/after metrics in interviews',
    'Practice concise 90-second STAR stories with minimal filler words',
    `Deepen portfolio proof in ${profile.targetRoles[0] || profile.preferredField} architecture`,
  ];

  const roadmap90Days = [
    {
      phase: 'Days 1–30 · Foundation',
      focus: 'Resume Intelligence & Baseline Calibration',
      milestone: 'Upload tailored PDF/XLSX resume, run 2 Mock Interviews, and close top 2 skill gaps.',
    },
    {
      phase: 'Days 31–60 · Depth & Proof',
      focus: 'Technical & Behavioral Mastery',
      milestone: 'Complete 3 Technical + Behavioral STAR sessions targeting 85%+ rubric score.',
    },
    {
      phase: 'Days 61–90 · Launch',
      focus: 'Targeted Applications & Readiness',
      milestone: 'Apply to 5+ high-match opportunities with frozen resume snapshots and track milestones.',
    },
  ];

  return { overallScore, dimensions, coreStrengths, growthAreas, roadmap90Days };
}

export const CURATED_OPPORTUNITIES: OpportunityItem[] = [
  {
    id: 'opp-1',
    title: 'Full-Stack Product Engineer',
    companyName: 'Bharat Tech Solutions',
    companyOverview: 'Enterprise SaaS & automation studio building multi-tenant workflow platforms across India and global markets.',
    field: 'IT',
    experienceLevel: 'Mid-Level (3-5 yrs)',
    workMode: 'Hybrid',
    location: 'Bengaluru, IN',
    type: 'Job',
    openSeats: 3,
    isDemo: true,
    summary: 'Own end-to-end React + TypeScript interfaces and NestJS/PostgreSQL APIs with high reliability and clean UX.',
    qualifications: ['3+ years with React & TypeScript', 'REST API design & SQL modeling', 'Automated testing & CI/CD'],
    requiredSkills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'System Design'],
  },
  {
    id: 'opp-2',
    title: 'Frontend & Interactive UI Engineer',
    companyName: 'Sahyadri Digital Commerce',
    companyOverview: 'Omnichannel retail & warehouse intelligence platform powering high-volume festive commerce.',
    field: 'IT',
    experienceLevel: 'Junior (1-2 yrs)',
    workMode: 'Remote',
    location: 'Pune / Remote',
    type: 'Job',
    openSeats: 2,
    isDemo: true,
    summary: 'Craft accessible, high-performance dashboards, Kanban workflows, and interactive data visualizations.',
    qualifications: ['React 18 + Tailwind CSS', 'State management & React Query', 'Strong visual & accessibility craft'],
    requiredSkills: ['React', 'TypeScript', 'Tailwind CSS', 'Accessibility', 'REST APIs'],
  },
  {
    id: 'opp-3',
    title: 'FinTech Risk & Analytics Associate',
    companyName: 'Gangotri Finserv',
    companyOverview: 'Digital lending and KYC/AML compliance platform serving modern credit teams.',
    field: 'Finance',
    experienceLevel: 'Mid-Level (3-5 yrs)',
    workMode: 'Hybrid',
    location: 'Mumbai, IN',
    type: 'Job',
    openSeats: 2,
    isDemo: true,
    summary: 'Build underwriting dashboards, monitor portfolio health metrics, and automate regulatory audit exports.',
    qualifications: ['SQL & Python data modeling', 'Financial risk KPIs', 'Clear stakeholder reporting'],
    requiredSkills: ['SQL', 'Python', 'Risk Modeling', 'Excel', 'Analytics'],
  },
  {
    id: 'opp-4',
    title: 'Healthcare Platform Engineering Intern',
    companyName: 'Kaveri Healthcare Services',
    companyOverview: 'Connected patient portal, laboratory, and telemedicine platform focused on clinical reliability.',
    field: 'Healthcare',
    experienceLevel: 'Entry / Intern',
    workMode: 'Hybrid',
    location: 'Hyderabad, IN',
    type: 'Internship',
    openSeats: 4,
    isDemo: true,
    summary: 'Collaborate with senior engineers on patient scheduling workflows, API validation, and QA automation.',
    qualifications: ['Strong CS fundamentals', 'JavaScript/TypeScript or Python', 'Eagerness to ship & learn'],
    requiredSkills: ['TypeScript', 'React', 'SQL', 'Testing', 'Problem Solving'],
  },
  {
    id: 'opp-5',
    title: 'Growth & Product Marketing Intern',
    companyName: 'Verve Cloud Labs',
    companyOverview: 'B2B developer productivity startup helping distributed engineering teams ship faster.',
    field: 'Marketing',
    experienceLevel: 'Entry / Intern',
    workMode: 'Remote',
    location: 'Remote',
    type: 'Internship',
    openSeats: 2,
    isDemo: true,
    summary: 'Run product launch campaigns, analyze onboarding funnels, and craft technical case studies.',
    qualifications: ['Clear written communication', 'Interest in SaaS metrics', 'Basic SQL or spreadsheet analysis'],
    requiredSkills: ['Copywriting', 'Analytics', 'SEO', 'Experimentation'],
  },
  {
    id: 'opp-6',
    title: 'Industrial Operations & Telemetry Analyst',
    companyName: 'Deccan Precision Systems',
    companyOverview: 'Smart manufacturing & supply-chain visibility provider for automotive and industrial plants.',
    field: 'Manufacturing',
    experienceLevel: 'Mid-Level (3-5 yrs)',
    workMode: 'On-site',
    location: 'Chennai, IN',
    type: 'Job',
    openSeats: 1,
    isDemo: true,
    summary: 'Transform plant floor telemetry into actionable bottleneck alerts and weekly executive health reports.',
    qualifications: ['Operations or industrial engineering background', 'Power BI / SQL', 'Lean process improvement'],
    requiredSkills: ['SQL', 'Power BI', 'Lean Six Sigma', 'Analytics'],
  },
];

export function computeSkillMatch(opp: OpportunityItem, userSkills: string[], resumeText = ''): { score: number; matched: string[]; missing: string[] } {
  const normalizedUser = userSkills.map((s) => s.toLowerCase());
  const normalizedResume = resumeText.toLowerCase();
  const matched: string[] = [];
  const missing: string[] = [];

  for (const req of opp.requiredSkills) {
    const r = req.toLowerCase();
    if (normalizedUser.some((u) => u.includes(r) || r.includes(u)) || (normalizedResume && normalizedResume.includes(r))) {
      matched.push(req);
    } else {
      missing.push(req);
    }
  }
  const score = Math.round((matched.length / Math.max(1, opp.requiredSkills.length)) * 100);
  return { score: Math.max(25, score), matched, missing };
}

export function getInterviewQuestions(mode: InterviewMode, role: string): { question: string; sample: string }[] {
  const target = role.trim() || 'Product & Engineering Role';
  if (mode === 'technical') {
    return [
      {
        question: `For a ${target}, how would you design a multi-tenant API & UI that stays fast under heavy filtering and concurrent updates?`,
        sample: 'I would enforce tenant isolation at the auth/query layer, index filter columns in PostgreSQL, use cursor/keyset pagination, and pair React Query caching with optimistic UI updates.',
      },
      {
        question: 'Describe a challenging production bug or performance bottleneck you diagnosed. What signals did you inspect first?',
        sample: 'I started with p95 latency traces and slow-query logs, isolated an N+1 query inside a nested list endpoint, added a composite index + batch loader, and cut response time by 70%.',
      },
      {
        question: 'What trade-offs do you weigh when choosing between client-side state, URL search params, and server persistence?',
        sample: 'Shareable filters belong in URL params, server-owned entities belong in React Query + backend DB, and ephemeral UI interactions like modals or 3D hover states stay local.',
      },
    ];
  }
  if (mode === 'behavioral') {
    return [
      {
        question: `Tell me about a time you took ownership of an ambiguous goal in a ${target} context (STAR format).`,
        sample: 'Situation: Delivery slipped due to unclear specs. Task: Align design & backend. Action: Ran a 30-min spec workshop, split MVP milestones. Result: Shipped 3 days early with zero P1 bugs.',
      },
      {
        question: 'Describe a disagreement with a teammate or stakeholder over scope or technical approach. How did you resolve it?',
        sample: 'I listened to their timeline constraint, proposed a two-phase rollout using a feature flag, documented the trade-offs, and earned consensus without sacrificing code quality.',
      },
      {
        question: 'Share a mistake or missed deadline from a past project and what system you put in place afterward.',
        sample: 'I underestimated integration testing time; afterward I introduced pre-merge API contract checks and automated smoke tests, eliminating late-stage regressions.',
      },
    ];
  }
  if (mode === 'voice') {
    return [
      {
        question: `Walk me through your background and why you are excited about stepping into a ${target} role.`,
        sample: 'I bring hands-on delivery across full-stack systems and user-centric design, and I thrive in roles where I can turn complex workflows into intuitive, measurable outcomes.',
      },
      {
        question: 'Explain a complex technical or analytical concept you worked on recently as if speaking to a non-technical partner.',
        sample: 'Think of database indexing like a book index: instead of reading every page to find a topic, the system jumps straight to the exact row in milliseconds.',
      },
      {
        question: 'What is your top priority in the first 60 days of joining a new team?',
        sample: 'Ship a small end-to-end improvement in week two, map key stakeholder workflows, and establish clear quality & communication rhythms with the team.',
      },
    ];
  }
  return [
    {
      question: `What core strengths make you a strong fit for a ${target} position right now?`,
      sample: 'My combination of structured problem-solving, clean execution habits, and ability to communicate trade-offs clearly across teams.',
    },
    {
      question: 'Walk through a project you are most proud of: what was your specific contribution and measurable impact?',
      sample: 'I led the frontend architecture and API integration for our workflow board, reducing task triage time by 35% across 4 teams.',
    },
    {
      question: 'How do you prioritize when multiple urgent tasks compete for your attention?',
      sample: 'I assess blast radius and deadlines, communicate trade-offs early to stakeholders, unblock dependencies first, and time-box deep work.',
    },
  ];
}

const FILLER_REGEX = /\b(um+|uh+|like|basically|actually|literally|you know|sort of|kind of)\b/gi;

export function evaluateInterviewAnswers(
  turns: { question: string; answer: string; sample: string }[],
  mode: InterviewMode,
): {
  transcript: InterviewTurn[];
  scores: InterviewSessionItem['scores'];
  feedback: InterviewSessionItem['feedback'];
} {
  let totalFillers = 0;
  let totalWords = 0;
  const transcript: InterviewTurn[] = turns.map((t) => {
    const clean = t.answer.trim();
    const words = clean ? clean.split(/\s+/).length : 0;
    const fillers = (clean.match(FILLER_REGEX) ?? []).length;
    totalFillers += fillers;
    totalWords += words;

    const lengthScore = Math.min(40, Math.round((words / 45) * 40));
    const structureBonus = /\b(situation|task|action|result|first|second|because|impact|metric|%|cut|reduced|improved)\b/i.test(clean) ? 25 : 12;
    const clarityPenalty = Math.min(18, fillers * 4);
    const score = Math.max(42, Math.min(98, 35 + lengthScore + structureBonus - clarityPenalty));

    return {
      question: t.question,
      answer: clean || '(No response recorded)',
      sampleStrongAnswer: t.sample,
      fillerCount: fillers,
      score,
    };
  });

  const avgScore = Math.round(transcript.reduce((s, t) => s + t.score, 0) / Math.max(1, transcript.length));
  const avgWords = Math.round(totalWords / Math.max(1, transcript.length));
  const clarity = Math.max(50, Math.min(98, avgScore - totalFillers * 2 + 4));
  const pace = avgWords >= 25 && avgWords <= 140 ? Math.min(96, avgScore + 3) : Math.max(58, avgScore - 6);
  const technicalDepth = mode === 'technical' ? avgScore : Math.min(95, avgScore + 2);
  const structure = Math.min(97, Math.round(avgScore * 0.96 + 3));

  return {
    transcript,
    scores: {
      overall: avgScore,
      clarity,
      pace,
      technicalDepth,
      structure,
      fillerWordCount: totalFillers,
    },
    feedback: {
      strengths: [
        avgWords >= 30 ? 'Provided substantive, context-rich responses' : 'Kept responses concise and direct',
        totalFillers <= 2 ? 'Low filler-word usage — strong verbal/written poise' : 'Clear intent and relevant domain focus',
        'Aligned answers to role expectations and collaborative outcomes',
      ],
      improvements: [
        totalFillers > 2 ? `Reduce filler words (${totalFillers} detected: e.g. "um", "like", "basically")` : 'Add 1–2 concrete metrics (%, latency, revenue, hours saved) per answer',
        avgWords < 30 ? 'Expand answers using Situation → Action → Result (STAR) for higher depth' : 'Tighten opening sentences to state the headline takeaway first',
      ],
      fairnessNote: 'Bias-free rubric: evaluated strictly on answer structure, clarity, specificity, and filler-word density — ignoring demographics, accent, or personal background.',
    },
  };
}

/**
 * Extracts readable text from TXT, CSV, MD, PDF, and XLSX files in the browser (up to 40,000 chars, max 15 MB).
 */
export async function extractResumeText(file: File): Promise<string> {
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('File exceeds the 15 MB limit.');
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.txt') || lower.endsWith('.md') || lower.endsWith('.csv')) {
    return (await file.text()).slice(0, 40_000);
  }

  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const raw = new TextDecoder('latin1').decode(bytes);

  if (lower.endsWith('.pdf')) {
    // Extract printable ASCII text runs from PDF content streams/literals
    const matches = raw.match(/\(([^()\\]{3,120})\)/g) ?? [];
    const cleaned = matches
      .map((m) => m.slice(1, -1).replace(/[^\x20-\x7E]/g, ' ').trim())
      .filter((s) => /[a-zA-Z]{2,}/.test(s))
      .join(' ');
    return (cleaned || `PDF Resume: ${file.name} (${Math.round(file.size / 1024)} KB)`).slice(0, 40_000);
  }

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const asciiRuns = raw.match(/[A-Za-z0-9@.,:+\-_/ ]{4,}/g) ?? [];
    const filtered = asciiRuns
      .filter((s) => !s.includes('xml') && !s.includes('schemas.openxmlformats') && /[a-zA-Z]{3,}/.test(s))
      .slice(0, 400)
      .join(' ');
    return (filtered || `Spreadsheet Resume: ${file.name} (${Math.round(file.size / 1024)} KB)`).slice(0, 40_000);
  }

  return (await file.text()).slice(0, 40_000);
}

// ---------------------------------------------------------------------------
// Hybrid Backend + LocalStorage Persistence (works with NestJS API or standalone Vercel)
// ---------------------------------------------------------------------------

function storageKey(userId: string) {
  return `pf_career_studio_${userId}`;
}

function readLocalWorkspace(userId: string): CareerWorkspace {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (raw) return JSON.parse(raw) as CareerWorkspace;
  } catch {
    // ignore corrupt local state
  }
  return {
    profile: DEFAULT_PROFILE,
    resumes: [],
    applications: [],
    interviews: [],
    goals: [],
    learningActivities: [],
    savedOpportunities: [],
  };
}

function writeLocalWorkspace(userId: string, data: CareerWorkspace) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function useCareerWorkspace() {
  const user = useUser();
  const qc = useQueryClient();
  const queryKey = ['career-workspace', user.id];

  const query = useQuery({
    queryKey,
    queryFn: async (): Promise<CareerWorkspace> => {
      try {
        const res = await api<CareerWorkspace>('/career/workspace');
        const merged: CareerWorkspace = {
          ...res,
          profile: { ...DEFAULT_PROFILE, ...res.profile },
        };
        writeLocalWorkspace(user.id, merged);
        return merged;
      } catch {
        return readLocalWorkspace(user.id);
      }
    },
  });

  const patchLocal = (updater: (prev: CareerWorkspace) => CareerWorkspace) => {
    const prev = qc.getQueryData<CareerWorkspace>(queryKey) ?? readLocalWorkspace(user.id);
    const next = updater(prev);
    writeLocalWorkspace(user.id, next);
    qc.setQueryData(queryKey, next);
  };

  const updateProfile = useMutation({
    mutationFn: async (patch: Partial<CareerProfileData>) => {
      patchLocal((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
      try {
        return await api('/career/profile', { method: 'PATCH', body: patch });
      } catch {
        return patch;
      }
    },
  });

  const addResume = useMutation({
    mutationFn: async (body: { title: string; fileName: string; mimeType: string; fileSize: number; notes?: string; extractedText: string }) => {
      const tempId = crypto.randomUUID();
      const now = new Date().toISOString();
      const optimistic: ResumeDoc = { id: tempId, ...body, createdAt: now, updatedAt: now };
      try {
        const created = await api<ResumeDoc>('/career/resumes', { method: 'POST', body });
        patchLocal((prev) => ({ ...prev, resumes: [created, ...prev.resumes] }));
        return created;
      } catch {
        patchLocal((prev) => ({ ...prev, resumes: [optimistic, ...prev.resumes] }));
        return optimistic;
      }
    },
  });

  const updateResume = useMutation({
    mutationFn: async ({ id, ...body }: { id: string; title?: string; notes?: string }) => {
      patchLocal((prev) => ({
        ...prev,
        resumes: prev.resumes.map((r) => (r.id === id ? { ...r, ...body, updatedAt: new Date().toISOString() } : r)),
      }));
      try {
        return await api(`/career/resumes/${id}`, { method: 'PATCH', body });
      } catch {
        return body;
      }
    },
  });

  const deleteResume = useMutation({
    mutationFn: async (id: string) => {
      patchLocal((prev) => ({ ...prev, resumes: prev.resumes.filter((r) => r.id !== id) }));
      try {
        return await api(`/career/resumes/${id}`, { method: 'DELETE' });
      } catch {
        return { ok: true };
      }
    },
  });

  const applyOpportunity = useMutation({
    mutationFn: async (body: {
      jobId: string;
      jobTitle: string;
      companyName: string;
      field: string;
      workMode: string;
      location: string;
      notes?: string;
      resumeSnapshot?: JobApplicationItem['resumeSnapshot'];
    }) => {
      const optimistic: JobApplicationItem = {
        id: crypto.randomUUID(),
        ...body,
        status: 'Submitted',
        appliedAt: new Date().toISOString(),
      };
      try {
        const created = await api<JobApplicationItem>('/career/applications', { method: 'POST', body });
        patchLocal((prev) => ({ ...prev, applications: [created, ...prev.applications] }));
        return created;
      } catch {
        patchLocal((prev) => ({ ...prev, applications: [optimistic, ...prev.applications] }));
        return optimistic;
      }
    },
  });

  const saveInterview = useMutation({
    mutationFn: async (body: Omit<InterviewSessionItem, 'id' | 'createdAt'>) => {
      const optimistic: InterviewSessionItem = {
        id: crypto.randomUUID(),
        ...body,
        createdAt: new Date().toISOString(),
      };
      try {
        const created = await api<InterviewSessionItem>('/career/interviews', { method: 'POST', body });
        patchLocal((prev) => ({ ...prev, interviews: [created, ...prev.interviews] }));
        return created;
      } catch {
        patchLocal((prev) => ({ ...prev, interviews: [optimistic, ...prev.interviews] }));
        return optimistic;
      }
    },
  });

  const createGoal = useMutation({
    mutationFn: async (body: { title: string; category: string; targetDate?: string; status?: GrowthGoalItem['status']; notes?: string }) => {
      const optimistic: GrowthGoalItem = {
        id: crypto.randomUUID(),
        title: body.title,
        category: body.category,
        targetDate: body.targetDate ?? null,
        status: body.status ?? 'Planned',
        notes: body.notes ?? null,
        createdAt: new Date().toISOString(),
      };
      try {
        const created = await api<GrowthGoalItem>('/career/goals', { method: 'POST', body });
        patchLocal((prev) => ({ ...prev, goals: [created, ...prev.goals] }));
        return created;
      } catch {
        patchLocal((prev) => ({ ...prev, goals: [optimistic, ...prev.goals] }));
        return optimistic;
      }
    },
  });

  const updateGoal = useMutation({
    mutationFn: async ({ id, ...body }: { id: string; status?: GrowthGoalItem['status']; title?: string; notes?: string }) => {
      patchLocal((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => (g.id === id ? { ...g, ...body } : g)),
      }));
      try {
        return await api(`/career/goals/${id}`, { method: 'PATCH', body });
      } catch {
        return body;
      }
    },
  });

  const deleteGoal = useMutation({
    mutationFn: async (id: string) => {
      patchLocal((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
      try {
        return await api(`/career/goals/${id}`, { method: 'DELETE' });
      } catch {
        return { ok: true };
      }
    },
  });

  const createLearning = useMutation({
    mutationFn: async (body: { title: string; type: string; provider: string; hours: number; date: string; status?: string }) => {
      const optimistic: LearningActivityItem = {
        id: crypto.randomUUID(),
        ...body,
        status: body.status ?? 'Completed',
        createdAt: new Date().toISOString(),
      };
      try {
        const created = await api<LearningActivityItem>('/career/learning', { method: 'POST', body });
        patchLocal((prev) => ({ ...prev, learningActivities: [created, ...prev.learningActivities] }));
        return created;
      } catch {
        patchLocal((prev) => ({ ...prev, learningActivities: [optimistic, ...prev.learningActivities] }));
        return optimistic;
      }
    },
  });

  const deleteLearning = useMutation({
    mutationFn: async (id: string) => {
      patchLocal((prev) => ({ ...prev, learningActivities: prev.learningActivities.filter((l) => l.id !== id) }));
      try {
        return await api(`/career/learning/${id}`, { method: 'DELETE' });
      } catch {
        return { ok: true };
      }
    },
  });

  const toggleSaveOpportunity = useMutation({
    mutationFn: async (opp: OpportunityItem) => {
      const current = qc.getQueryData<CareerWorkspace>(queryKey)?.savedOpportunities ?? [];
      const exists = current.some((s) => s.jobId === opp.id);
      if (exists) {
        patchLocal((prev) => ({ ...prev, savedOpportunities: prev.savedOpportunities.filter((s) => s.jobId !== opp.id) }));
        try {
          await api(`/career/saved/${opp.id}`, { method: 'DELETE' });
        } catch {
          // local fallback already applied
        }
        return { saved: false };
      }
      const optimistic: SavedOpportunityItem = {
        id: crypto.randomUUID(),
        jobId: opp.id,
        jobData: opp,
        createdAt: new Date().toISOString(),
      };
      try {
        const created = await api<SavedOpportunityItem>('/career/saved', { method: 'POST', body: { jobId: opp.id, jobData: opp } });
        patchLocal((prev) => ({ ...prev, savedOpportunities: [created, ...prev.savedOpportunities] }));
      } catch {
        patchLocal((prev) => ({ ...prev, savedOpportunities: [optimistic, ...prev.savedOpportunities] }));
      }
      return { saved: true };
    },
  });

  return {
    workspace: query.data ?? readLocalWorkspace(user.id),
    isLoading: query.isLoading,
    updateProfile,
    addResume,
    updateResume,
    deleteResume,
    applyOpportunity,
    saveInterview,
    createGoal,
    updateGoal,
    deleteGoal,
    createLearning,
    deleteLearning,
    toggleSaveOpportunity,
  };
}
