import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  vector,
} from 'drizzle-orm/pg-core';

export interface QuestionOption {
  id: string;
  text: string;
  isCorrect: boolean;
  misconceptionTag?: string;
  misconceptionSummary?: string;
  rootPrerequisiteSlug?: string;
}

export interface DiagnosticSummary {
  weakConceptIds: string[];
  rootCauseConceptIds: string[];
  recurringPatterns: Array<{
    tag: string;
    count: number;
    description: string;
  }>;
  masteryDelta?: number;
}

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  uid: text('uid').notNull().unique(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  role: text('role').notNull().default('student'), // 'student' | 'teacher' | 'admin'
  usn: text('usn'),
  semester: integer('semester').notNull().default(4),
  scheme: text('scheme').notNull().default('2022'),
  department: text('department').notNull().default('Computer Science & Engineering'),
  onboarded: boolean('onboarded').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const subjects = pgTable('subjects', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  semester: integer('semester').notNull(),
  academicYear: integer('academic_year').notNull(),
  scheme: text('scheme').notNull().default('2022-2026'),
  educationLevel: text('education_level').notNull().default('B.E. CSE (VTU)'),
  credits: integer('credits').notNull().default(4),
  examYearsCovered: text('exam_years_covered').notNull().default('2022, 2023, 2024, 2025, 2026'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const concepts = pgTable(
  'concepts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    subjectId: uuid('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
    conceptName: text('concept_name').notNull(),
    moduleNumber: integer('module_number').notNull().default(1),
    description: text('description').notNull(),
    difficultyLevel: text('difficulty_level').notNull().default('foundational'),
    learningObjectives: jsonb('learning_objectives').$type<string[]>().notNull(),
    keyFormula: text('key_formula'),
    refresherSummary: text('refresher_summary').notNull(),
    orderIndex: integer('order_index').notNull().default(1),
  },
  (table) => [index('concepts_subject_idx').on(table.subjectId)],
);

export const prerequisites = pgTable(
  'prerequisites',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    conceptId: uuid('concept_id')
      .references(() => concepts.id, { onDelete: 'cascade' })
      .notNull(),
    prerequisiteConceptId: uuid('prerequisite_concept_id')
      .references(() => concepts.id, { onDelete: 'cascade' })
      .notNull(),
    relationship: text('relationship').notNull().default('requires'),
    weight: doublePrecision('weight').notNull().default(1.0),
  },
  (table) => [
    uniqueIndex('prereq_unique_pair_idx').on(table.conceptId, table.prerequisiteConceptId),
  ],
);

export const questions = pgTable(
  'questions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    conceptId: uuid('concept_id')
      .references(() => concepts.id, { onDelete: 'cascade' })
      .notNull(),
    questionType: text('question_type').notNull().default('diagnostic'), // 'diagnostic' | 'reassessment' | 'practice'
    vtuExamCycle: text('vtu_exam_cycle').notNull(),
    prompt: text('prompt').notNull(),
    codeOrFormula: text('code_or_formula'),
    options: jsonb('options').$type<QuestionOption[]>().notNull(),
    explanation: text('explanation').notNull(),
    difficulty: integer('difficulty').notNull().default(2),
  },
  (table) => [index('questions_concept_type_idx').on(table.conceptId, table.questionType)],
);

export const learningResources = pgTable(
  'learning_resources',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    conceptId: uuid('concept_id')
      .references(() => concepts.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    resourceType: text('resource_type').notNull().default('youtube'),
    youtubeVideoId: text('youtube_video_id'),
    url: text('url').notNull(),
    durationMinutes: integer('duration_minutes').notNull().default(12),
    provider: text('provider').notNull(),
    summary: text('summary').notNull(),
  },
  (table) => [index('resources_concept_idx').on(table.conceptId)],
);

export const assessmentAttempts = pgTable(
  'assessment_attempts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    subjectId: uuid('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
    attemptType: text('attempt_type').notNull().default('diagnostic'), // 'diagnostic' | 'reassessment'
    scorePercent: integer('score_percent').notNull(),
    correctCount: integer('correct_count').notNull(),
    totalCount: integer('total_count').notNull(),
    durationSeconds: integer('duration_seconds').notNull().default(0),
    diagnosticSummary: jsonb('diagnostic_summary').$type<DiagnosticSummary>().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('attempts_user_subject_idx').on(table.userId, table.subjectId)],
);

export const studentResponses = pgTable(
  'student_responses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    attemptId: uuid('attempt_id')
      .references(() => assessmentAttempts.id, { onDelete: 'cascade' })
      .notNull(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    questionId: uuid('question_id')
      .references(() => questions.id, { onDelete: 'cascade' })
      .notNull(),
    conceptId: uuid('concept_id')
      .references(() => concepts.id, { onDelete: 'cascade' })
      .notNull(),
    selectedOptionId: text('selected_option_id').notNull(),
    isCorrect: boolean('is_correct').notNull(),
    misconceptionTag: text('misconception_tag'),
    responseTimeSeconds: integer('response_time_seconds').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('responses_attempt_idx').on(table.attemptId)],
);

export const conceptMastery = pgTable(
  'concept_mastery',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    conceptId: uuid('concept_id')
      .references(() => concepts.id, { onDelete: 'cascade' })
      .notNull(),
    masteryScore: doublePrecision('mastery_score').notNull().default(0),
    baselineScore: doublePrecision('baseline_score').notNull().default(0),
    status: text('status').notNull().default('unassessed'), // 'unassessed' | 'gap_detected' | 'developing' | 'mastered'
    gapReason: text('gap_reason'),
    rootCauseConceptId: uuid('root_cause_concept_id').references(() => concepts.id, {
      onDelete: 'set null',
    }),
    misconceptionPatterns: jsonb('misconception_patterns').$type<string[]>().notNull().default([]),
    attemptsCount: integer('attempts_count').notNull().default(0),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('mastery_user_concept_idx').on(table.userId, table.conceptId)],
);

export const remediationSteps = pgTable(
  'remediation_steps',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    subjectId: uuid('subject_id')
      .references(() => subjects.id, { onDelete: 'cascade' })
      .notNull(),
    conceptId: uuid('concept_id')
      .references(() => concepts.id, { onDelete: 'cascade' })
      .notNull(),
    priorityOrder: integer('priority_order').notNull(),
    reason: text('reason').notNull(),
    isPrerequisiteGap: boolean('is_prerequisite_gap').notNull().default(false),
    watchedVideo: boolean('watched_video').notNull().default(false),
    completedPractice: boolean('completed_practice').notNull().default(false),
    status: text('status').notNull().default('pending'), // 'pending' | 'in_progress' | 'completed'
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('remediation_user_concept_idx').on(table.userId, table.conceptId)],
);

export const classes = pgTable('classes', {
  id: uuid('id').defaultRandom().primaryKey(),
  teacherId: uuid('teacher_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  code: text('code').notNull().unique(),
  semester: integer('semester').notNull().default(4),
  academicYear: integer('academic_year').notNull().default(2),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const classEnrollments = pgTable(
  'class_enrollments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    classId: uuid('class_id')
      .references(() => classes.id, { onDelete: 'cascade' })
      .notNull(),
    studentEmail: text('student_email').notNull(),
    studentId: uuid('student_id').references(() => users.id, { onDelete: 'set null' }),
    usn: text('usn'),
    status: text('status').notNull().default('enrolled'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('enrollment_class_email_idx').on(table.classId, table.studentEmail)],
);

export const teacherAssignments = pgTable('teacher_assignments', {
  id: uuid('id').defaultRandom().primaryKey(),
  classId: uuid('class_id')
    .references(() => classes.id, { onDelete: 'cascade' })
    .notNull(),
  teacherId: uuid('teacher_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  studentId: uuid('student_id').references(() => users.id, { onDelete: 'cascade' }),
  conceptId: uuid('concept_id')
    .references(() => concepts.id, { onDelete: 'cascade' })
    .notNull(),
  resourceId: uuid('resource_id').references(() => learningResources.id, {
    onDelete: 'set null',
  }),
  note: text('note').notNull(),
  status: text('status').notNull().default('assigned'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const subjectsRelations = relations(subjects, ({ many }) => ({
  concepts: many(concepts),
}));

export const conceptsRelations = relations(concepts, ({ one, many }) => ({
  subject: one(subjects, {
    fields: [concepts.subjectId],
    references: [subjects.id],
  }),
  questions: many(questions),
  resources: many(learningResources),
}));

// ============================================================================
// PHASE 2: CAREER INTELLIGENCE, PDF RAG (pgvector 768) & ADVANCED ASSESSMENTS
// ============================================================================

export type AssessmentDimension = 'conceptual' | 'theoretical' | 'practical' | 'real_world';

export interface DimensionConfig {
  applicable: boolean;
  weight: number;
}

export type SkillDimensionWeights = Record<AssessmentDimension, DimensionConfig>;

export interface TheoryRubricCriterion {
  id: string;
  criterion: string;
  maxMarks: number;
  expectedKeywords: string[];
  pageReferences: number[];
}

export interface TheoryCriterionScore {
  criterionId: string;
  criterion: string;
  awardedMarks: number;
  maxMarks: number;
  status: 'met' | 'partial' | 'missing' | 'incorrect';
  comment: string;
  pageReferences: number[];
}

export interface CodingTestCase {
  id: string;
  input: string;
  expectedOutput: string;
  isHidden: boolean;
  description?: string;
}

export interface CodingProblemSpec {
  languageOptions: Array<'c' | 'python'>;
  starterCodeC: string;
  starterCodePython: string;
  timeLimitSeconds: number;
  memoryLimitMb: number;
  testCases: CodingTestCase[];
}

export interface CodingExecutionResult {
  language: 'c' | 'python';
  isolationTier: 'docker_container' | 'external_sandbox_api' | 'dev_restricted_fallback';
  isolationNote: string;
  compiled: boolean;
  compileError?: string | null;
  passedCount: number;
  totalCount: number;
  runtimeMs: number;
  testResults: Array<{
    testId: string;
    isHidden: boolean;
    passed: boolean;
    inputPreview: string;
    expectedPreview: string;
    actualOutput: string;
    error?: string | null;
  }>;
  aiExplanation?: string | null;
}

export const careerGoals = pgTable(
  'career_goals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    company: text('company').notNull(),
    role: text('role').notNull(),
    domain: text('domain').notNull().default('Software Engineering'),
    semester: integer('semester').notNull().default(4),
    currentSkills: jsonb('current_skills').$type<string[]>().notNull().default([]),
    experienceLevel: text('experience_level').notNull().default('Beginner'),
    careerDescription: text('career_description'),
    confirmedByStudent: boolean('confirmed_by_student').notNull().default(false),
    confirmedAt: timestamp('confirmed_at'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('career_goals_user_idx').on(table.userId)],
);

export const jobSources = pgTable(
  'job_sources',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    goalId: uuid('goal_id')
      .references(() => careerGoals.id, { onDelete: 'cascade' })
      .notNull(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    sourceTitle: text('source_title').notNull(),
    sourceUrl: text('source_url'),
    sourceType: text('source_type').notNull().default('google_search'), // 'google_search' | 'manual_paste' | 'official_career_reference'
    rawDescription: text('raw_description').notNull(),
    retrievedAt: timestamp('retrieved_at').defaultNow().notNull(),
  },
  (table) => [index('job_sources_goal_idx').on(table.goalId)],
);

export const careerSkills = pgTable(
  'career_skills',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    goalId: uuid('goal_id')
      .references(() => careerGoals.id, { onDelete: 'cascade' })
      .notNull(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    skillName: text('skill_name').notNull(),
    skillSlug: text('skill_slug').notNull(),
    category: text('category').notNull().default('core_cs'), // 'language' | 'framework' | 'core_cs' | 'tool' | 'domain'
    classification: text('classification').notNull().default('required'), // 'required' | 'preferred'
    requiredMastery: doublePrecision('required_mastery').notNull().default(80),
    weight: doublePrecision('weight').notNull().default(1.0),
    dimensionWeights: jsonb('dimension_weights').$type<SkillDimensionWeights>().notNull(),
    supportingSourceId: uuid('supporting_source_id').references(() => jobSources.id, {
      onDelete: 'set null',
    }),
    supportingExcerpt: text('supporting_excerpt').notNull(),
    linkedConceptId: uuid('linked_concept_id').references(() => concepts.id, {
      onDelete: 'set null',
    }),
    confirmedByStudent: boolean('confirmed_by_student').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('career_skills_goal_slug_idx').on(table.goalId, table.skillSlug),
    index('career_skills_user_idx').on(table.userId),
  ],
);

export const studentSkillEvidence = pgTable(
  'student_skill_evidence',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    skillSlug: text('skill_slug').notNull(),
    skillName: text('skill_name').notNull(),
    conceptualScore: doublePrecision('conceptual_score'),
    theoreticalScore: doublePrecision('theoretical_score'),
    practicalScore: doublePrecision('practical_score'),
    realWorldScore: doublePrecision('real_world_score'),
    demonstratedScore: doublePrecision('demonstrated_score'),
    assessedDimensionsCount: integer('assessed_dimensions_count').notNull().default(0),
    applicableDimensionsCount: integer('applicable_dimensions_count').notNull().default(4),
    attemptsCount: integer('attempts_count').notNull().default(0),
    lastEvidenceAt: timestamp('last_evidence_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('skill_evidence_user_slug_idx').on(table.userId, table.skillSlug)],
);

export const uploadedDocuments = pgTable(
  'uploaded_documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    filename: text('filename').notNull(),
    fileSizeBytes: integer('file_size_bytes').notNull(),
    mimeType: text('mime_type').notNull().default('application/pdf'),
    subjectTag: text('subject_tag'),
    careerGoalId: uuid('career_goal_id').references(() => careerGoals.id, {
      onDelete: 'set null',
    }),
    conceptId: uuid('concept_id').references(() => concepts.id, {
      onDelete: 'set null',
    }),
    sharedWithTeacher: boolean('shared_with_teacher').notNull().default(false),
    extractionMethod: text('extraction_method').notNull().default('pdf_text'), // 'pdf_text' | 'gemini_ocr' | 'hybrid_ocr' | 'partial'
    extractionWarning: text('extraction_warning'),
    pageCount: integer('page_count').notNull().default(1),
    chunkCount: integer('chunk_count').notNull().default(0),
    embeddingModel: text('embedding_model').notNull().default('gemini-embedding-2'),
    embeddingDimensions: integer('embedding_dimensions').notNull().default(768),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('uploaded_docs_user_idx').on(table.userId)],
);

export const documentChunks = pgTable(
  'document_chunks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    documentId: uuid('document_id')
      .references(() => uploadedDocuments.id, { onDelete: 'cascade' })
      .notNull(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    pageNumber: integer('page_number').notNull(),
    sectionHeading: text('section_heading'),
    chunkIndex: integer('chunk_index').notNull(),
    content: text('content').notNull(),
    embedding: vector('embedding', { dimensions: 768 }).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('doc_chunks_doc_page_idx').on(table.documentId, table.pageNumber)],
);

export const generatedQuestions = pgTable(
  'generated_questions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    sourceType: text('source_type').notNull().default('pdf_rag'), // 'pdf_rag' | 'career_skill' | 'unified'
    documentId: uuid('document_id').references(() => uploadedDocuments.id, {
      onDelete: 'set null',
    }),
    careerSkillId: uuid('career_skill_id').references(() => careerSkills.id, {
      onDelete: 'set null',
    }),
    conceptId: uuid('concept_id').references(() => concepts.id, {
      onDelete: 'set null',
    }),
    questionFormat: text('question_format').notNull(), // 'mcq' | 'fill_blank' | 'true_false' | 'short_answer' | 'theory_5m' | 'theory_8m' | 'coding'
    dimension: text('dimension').notNull().default('conceptual'), // 'conceptual' | 'theoretical' | 'practical' | 'real_world'
    marks: integer('marks').notNull().default(1),
    difficulty: text('difficulty').notNull().default('intermediate'),
    prompt: text('prompt').notNull(),
    options: jsonb('options').$type<Array<{ id: string; text: string }>>(),
    correctAnswer: text('correct_answer'),
    explanation: text('explanation').notNull(),
    pageReferences: jsonb('page_references').$type<number[]>().notNull().default([]),
    rubric: jsonb('rubric').$type<TheoryRubricCriterion[]>(),
    codingSpec: jsonb('coding_spec').$type<CodingProblemSpec>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('gen_questions_user_idx').on(table.userId),
    index('gen_questions_doc_idx').on(table.documentId),
  ],
);

export const assessmentSubmissions = pgTable(
  'assessment_submissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    questionId: uuid('question_id')
      .references(() => generatedQuestions.id, { onDelete: 'cascade' })
      .notNull(),
    documentId: uuid('document_id').references(() => uploadedDocuments.id, {
      onDelete: 'set null',
    }),
    careerSkillId: uuid('career_skill_id').references(() => careerSkills.id, {
      onDelete: 'set null',
    }),
    conceptId: uuid('concept_id').references(() => concepts.id, {
      onDelete: 'set null',
    }),
    submissionType: text('submission_type').notNull(),
    dimension: text('dimension').notNull().default('conceptual'),
    submittedAnswer: text('submitted_answer').notNull(),
    submittedCode: text('submitted_code'),
    language: text('language'),
    scorePercent: doublePrecision('score_percent').notNull(),
    marksAwarded: doublePrecision('marks_awarded').notNull(),
    maxMarks: doublePrecision('max_marks').notNull(),
    isCorrect: boolean('is_correct').notNull().default(false),
    criterionBreakdown: jsonb('criterion_breakdown').$type<TheoryCriterionScore[]>(),
    matchedPageReferences: jsonb('matched_page_references').$type<number[]>().notNull().default([]),
    evidenceSufficiency: text('evidence_sufficiency').notNull().default('sufficient'), // 'sufficient' | 'partial' | 'insufficient_source_evidence'
    feedbackSummary: text('feedback_summary').notNull(),
    reviewStatus: text('review_status').notNull().default('auto_graded'), // 'auto_graded' | 'requires_manual_review' | 'challenged' | 'teacher_reviewed'
    challengeReason: text('challenge_reason'),
    teacherOverrideScore: doublePrecision('teacher_override_score'),
    teacherFeedback: text('teacher_feedback'),
    reviewedByTeacherId: uuid('reviewed_by_teacher_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    sandboxResult: jsonb('sandbox_result').$type<CodingExecutionResult>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('assess_sub_user_idx').on(table.userId),
    index('assess_sub_review_idx').on(table.reviewStatus),
  ],
);

