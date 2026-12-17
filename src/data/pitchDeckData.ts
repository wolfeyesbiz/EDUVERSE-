export interface PitchSlide {
  slideNumber: number;
  kicker: string;
  title: string;
  subtitle?: string;
  layout:
    | 'hero'
    | 'two-column'
    | 'steps'
    | 'architecture'
    | 'stack'
    | 'timeline'
    | 'risks'
    | 'closing';
  bullets?: string[];
  leftColumn?: { heading: string; items: string[] };
  rightColumn?: { heading: string; items: string[] };
  cards?: Array<{ label: string; title: string; detail: string }>;
  rows?: Array<{ col1: string; col2: string; col3?: string }>;
  speakerNotes: string;
}

export const TECH_AVISHKAR_SLIDES: PitchSlide[] = [
  {
    slideNumber: 1,
    kicker: 'ATME College of Engineering · TECH AVISHKAR 3.0 · Phase 1 & Evaluation 1',
    title: 'EDUVERSE',
    subtitle: "Don't teach more. Find what's missing.",
    layout: 'hero',
    bullets: [
      'Explainable Personalized Learning Gap Detection & Remediation System',
      'Tailored for VTU B.E. Engineering Students (2022–2026 Schemes · Semesters 1–8)',
      'Observable Evidence Only · Cross-Semester Prerequisite Graph · Dual Student & Faculty Platform',
    ],
    speakerNotes:
      'Welcome judges. Our project is EDUVERSE — an explainable personalized learning gap detection and remediation platform built for VTU engineering students. Our core philosophy is simple: Do not teach more; find what is missing.',
  },
  {
    slideNumber: 2,
    kicker: '01 · Problem Statement & Real-World Need',
    title: 'Why Marks Alone Fail Engineering Students',
    subtitle:
      'Low semester scores show that a student struggled, but never explain which foundational concept caused the failure.',
    layout: 'two-column',
    leftColumn: {
      heading: 'The Student Bottleneck',
      items: [
        'Students fail upper-semester courses like BCS401 (Algorithms) or BCS602 (ML) due to unseen gaps in Sem 1 Linear Algebra or Sem 3 Recursion.',
        'Generic AI chatbots give final answers without diagnosing underlying prerequisite deficits.',
        'Without targeted diagnostics, students waste hours re-reading topics they already know.',
      ],
    },
    rightColumn: {
      heading: 'The Faculty & Ethical Gap',
      items: [
        'Instructors handling 60+ students cannot manually trace individual root-cause weaknesses across cohorts.',
        'Strict Scientific Boundary: EDUVERSE analyzes observable assessment evidence only—never claiming to read emotions or personality.',
        'Focuses strictly on verifiable conceptual mastery and prerequisite dependencies.',
      ],
    },
    speakerNotes:
      'In VTU engineering, a student failing Dynamic Programming in Semester 4 often has an unresolved prerequisite gap in Semester 3 Recursion Trees. Teachers also lack visibility into class-wide bottlenecks. EDUVERSE solves both using observable evidence only.',
  },
  {
    slideNumber: 3,
    kicker: '02 · Refined Proposed Solution',
    title: '5-Step Explainable Diagnostic & Recovery Loop',
    subtitle:
      'Moving from passive scorecards to an active, evidence-backed Learning Twin.',
    layout: 'steps',
    cards: [
      {
        label: 'Step 01',
        title: 'Diagnose',
        detail: 'VTU exam-aligned items (2022–2026) test targeted syllabus modules.',
      },
      {
        label: 'Step 02',
        title: 'Investigate Why',
        detail: 'Distractor options capture specific misconception signatures.',
      },
      {
        label: 'Step 03',
        title: 'Trace Prerequisites',
        detail: 'Backward BFS over the concept DAG isolates missing foundations.',
      },
      {
        label: 'Step 04',
        title: 'Remediate',
        detail: 'Ordered recovery: prerequisite refresher, YouTube lesson, practice & AI tutor.',
      },
      {
        label: 'Step 05',
        title: 'Reassess & Prove',
        detail: 'Fresh reassessment verifies mastery delta in the Learning Twin.',
      },
    ],
    speakerNotes:
      'Here is our 5-step closed-loop solution. Every wrong answer is mapped to a misconception tag, traced backward through prerequisite concepts, converted into an ordered recovery path, and verified via reassessment.',
  },
  {
    slideNumber: 4,
    kicker: '03 · Domain Depth (VTU 2022–2026)',
    title: 'Cross-Semester VTU Engineering Knowledge Graph',
    subtitle:
      '9 core B.E. CSE subjects across Academic Years 1–4 connected by 27+ prerequisite edges.',
    layout: 'two-column',
    leftColumn: {
      heading: '4-Year Curriculum Coverage',
      items: [
        'Year 1 (Sem 1–2): BMATS101 Calculus & Linear Algebra · BMATS201 Vector Calculus & Numerical Methods',
        'Year 2 (Sem 3–4): BCS301 Probability · BCS304 Data Structures · BCS401 Algorithms · BCS403 DBMS',
        'Year 3 (Sem 5–6): BCS503 Theory of Computation · BCS602 Machine Learning',
        'Year 4 (Sem 7): BCS703 Cryptography & Network Security',
      ],
    },
    rightColumn: {
      heading: 'Live Cross-Year Root-Cause Tracing',
      items: [
        'BMATS101 Eigenvalues → BCS301 Markov Chains → BCS602 Backpropagation',
        'BMATS101 Modular Arithmetic → BCS703 RSA Public-Key Cryptography',
        'BCS304 Recursion Trees → BCS401 Dynamic Programming & Master Theorem',
        'Each node tracks Mastery (0–100%), Baseline vs. Current Delta, and Status.',
      ],
    },
    speakerNotes:
      'We modeled 4 years of VTU 2022–2026 syllabus dependencies. For example, an error in Sem 7 RSA key generation traces directly back to Sem 1 Modular Arithmetic, and an error in Sem 6 Gradient Descent traces to Sem 2 Vector Gradients.',
  },
  {
    slideNumber: 5,
    kicker: '04 · System Architecture',
    title: 'Modular 3-Tier Architecture & Data Flow',
    subtitle:
      'Clear separation between UI, deterministic diagnostic engine, LLM tutor proxy, and ACID PostgreSQL storage.',
    layout: 'architecture',
    cards: [
      {
        label: 'Client Layer',
        title: 'React 19 + Vite SPA',
        detail:
          'Google Sign-In · Student Learning Path · Assessment Runner · React Flow Learning Twin · Remediation Studio · Recharts Analytics · Teacher Console',
      },
      {
        label: 'API & Intelligence Layer',
        title: 'Express TypeScript Server',
        detail:
          'Firebase Admin Token Verification & RBAC · Deterministic Knowledge Tracing Engine (Mastery Update + Backward BFS + Path Planner) · Gemini 4 Hydrogen Tutor w/ Fallback',
      },
      {
        label: 'Persistence Layer',
        title: 'Cloud SQL (PostgreSQL)',
        detail:
          '13 Normalized Tables (UUID PKs, FKs, Indexes): Users, Subjects, Concepts, Prerequisites, Questions, Resources, Attempts, Responses, Mastery, Remediation, Classes & Assignments',
      },
    ],
    speakerNotes:
      'Our system architecture strictly separates the React client, the Express TypeScript backend hosting our deterministic graph engine and Gemini AI proxy, and Cloud SQL PostgreSQL with 13 normalized relational tables.',
  },
  {
    slideNumber: 6,
    kicker: '05 · Technology Stack',
    title: 'Initialized Production Stack & Datasets',
    subtitle: 'Finalized tools, frameworks, APIs, and security boundaries.',
    layout: 'stack',
    rows: [
      {
        col1: 'Frontend',
        col2: 'React 19, Vite, TypeScript, Tailwind CSS, React Router, Axios, @xyflow/react (React Flow), Recharts, Lucide Icons',
      },
      {
        col1: 'Backend & Auth',
        col2: 'Node.js, Express (TypeScript), Drizzle ORM, Firebase Authentication (Google Sign-In) + Firebase Admin SDK',
      },
      {
        col1: 'Database',
        col2: 'Cloud SQL for PostgreSQL (13 normalized tables, UUID keys, unique composite indexes, ACID transactions)',
      },
      {
        col1: 'AI & Curriculum',
        col2: 'Gemini 4 Hydrogen (@google/genai Interactions API, server-only) with deterministic fallback + VTU 2022–2026 Question & YouTube Bank',
      },
    ],
    speakerNotes:
      'Every component of our tech stack is finalized and integrated: React Flow for the interactive Learning Twin, Recharts for baseline vs reassessment growth, Express + Drizzle ORM over Cloud SQL PostgreSQL, Firebase Auth, and Gemini 4 Hydrogen.',
  },
  {
    slideNumber: 7,
    kicker: '06 · Intelligence Engine',
    title: 'Deterministic Engine Independent of LLM',
    subtitle:
      'Core gap detection and path generation run reliably in TypeScript without depending on external AI availability.',
    layout: 'two-column',
    leftColumn: {
      heading: 'Diagnostic & Knowledge Tracing',
      items: [
        'Exponential recency mastery update combining prior score, fresh accuracy, and response-time efficiency.',
        'Misconception signature clustering counts recurring error patterns across diagnostic items.',
        'Backward BFS traverses upstream prerequisites to isolate root-cause deficits (<70% mastery).',
      ],
    },
    rightColumn: {
      heading: 'Remediation & AI Role Isolation',
      items: [
        'Topological planner orders weak upstream prerequisites before dependent target concepts.',
        'Gemini 4 Hydrogen generates structured JSON explanations, takeaways, and worked examples.',
        'If the Gemini API is unavailable or unconfigured, a deterministic curriculum guide serves seamlessly.',
      ],
    },
    speakerNotes:
      'A crucial architectural decision: our diagnostic intelligence never depends on an LLM. Mastery updates, prerequisite BFS tracing, and remediation ordering are 100% deterministic. Gemini enriches explanations with an automatic fallback.',
  },
  {
    slideNumber: 8,
    kicker: '07 · Implementation Strategy',
    title: '24-Hour Hackathon Execution Plan',
    subtitle: 'Step-by-step build milestones from Phase 1 design through Evaluation & Final Demo.',
    layout: 'timeline',
    cards: [
      {
        label: 'Phase 1 · 11:30 AM – 2:00 PM',
        title: 'Architecture & Schema',
        detail:
          'Provision Cloud SQL PostgreSQL, configure Google OAuth, finalize 13-table Drizzle schema, and map VTU 2022–2026 prerequisite DAG.',
      },
      {
        label: 'Phase 2 · 2:00 PM – 8:00 PM',
        title: 'Intelligence & Seed',
        detail:
          'Build deterministic BFS/mastery engine, transactional assessment APIs, and seed 9 VTU subjects, 27 concepts, questions & video lessons.',
      },
      {
        label: 'Phase 3 · 8:00 PM – 3:00 AM',
        title: 'Student Studio & Twin',
        detail:
          'Develop Learning Path UI, Assessment Runner, interactive React Flow Learning Twin, Remediation Player, and Gemini AI Tutor.',
      },
      {
        label: 'Phase 4 · 3:00 AM – 9:30 AM',
        title: 'Faculty Console & QA',
        detail:
          'Implement Teacher Class/Enrollment manager, Recharts cohort gap analytics, RBAC security checks, and full end-to-end verification.',
      },
    ],
    speakerNotes:
      'Our 24-hour implementation strategy splits cleanly into four milestone blocks, ensuring database and core algorithms are locked early before building the interactive Learning Twin and Teacher Console.',
  },
  {
    slideNumber: 9,
    kicker: '08 · Technical Challenges & Mitigations',
    title: 'Identified Bottlenecks, Risks & Solutions',
    subtitle: 'Proactive engineering safeguards built into the system design.',
    layout: 'risks',
    rows: [
      {
        col1: 'LLM API Outages or Latency',
        col2: 'Decouple diagnostic scoring & graph tracing from Gemini; provide structured deterministic explanation fallback.',
      },
      {
        col1: 'Multi-Year Syllabus Complexity',
        col2: 'Use stable concept slugs and relational prerequisite edges to support cross-semester root-cause traversal.',
      },
      {
        col1: 'Unauthorized Student Data Access',
        col2: 'Verify Firebase ID tokens on every route and enforce Teacher class-enrollment ownership checks server-side.',
      },
      {
        col1: 'DB Connection Exhaustion / Races',
        col2: 'Use lazy pg.Pool initialization, atomic onConflictDoUpdate user sync, and ACID transactions for attempts.',
      },
    ],
    speakerNotes:
      'We identified four key engineering risks: LLM downtime, cross-semester graph complexity, role-based data security, and database concurrency—and built concrete architectural mitigations for each.',
  },
  {
    slideNumber: 10,
    kicker: '09 · Feasibility & Impact',
    title: 'Practical, Live & Ready for VTU Classrooms',
    subtitle:
      'End-to-end functional prototype ready for live demonstration at Tech Avishkar 3.0.',
    layout: 'closing',
    cards: [
      {
        label: 'For Students',
        title: 'Targeted Recovery',
        detail:
          'Replaces blind revision with explainable gap diagnosis, curated lessons, and verified reassessment deltas.',
      },
      {
        label: 'For Faculty',
        title: 'Cohort Clarity',
        detail:
          'Instant visibility into class-wide weak concepts, student diagnostic evidence, and one-click resource assignment.',
      },
      {
        label: 'Readiness',
        title: 'Live Full-Stack Build',
        detail:
          'Running live with Cloud SQL PostgreSQL persistence, Google Sign-In, React Flow Learning Twin, and Gemini AI Tutor.',
      },
    ],
    speakerNotes:
      'EDUVERSE is practical, scalable across engineering colleges, and live end-to-end. Thank you for your time—we are happy to walk through our live system and answer your questions.',
  },
];
