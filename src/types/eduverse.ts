export interface EduverseUser {
  id: string;
  uid: string;
  name: string;
  email: string;
  role: 'student' | 'teacher' | 'admin';
  usn: string | null;
  semester: number;
  scheme: string;
  department: string;
  onboarded: boolean;
}

export interface StudentEnrollment {
  enrollmentId: string;
  classId: string;
  className: string;
  classCode: string;
  semester: number;
}

export interface StudentAssignment {
  id: string;
  note: string;
  status: string;
  createdAt: string;
  conceptId: string;
  conceptName: string;
  resourceTitle: string | null;
  resourceUrl: string | null;
  youtubeVideoId: string | null;
}

export interface SubjectConceptSummary {
  id: string;
  slug: string;
  subjectId: string;
  conceptName: string;
  moduleNumber: number;
  description: string;
  difficultyLevel: string;
  learningObjectives: string[];
  keyFormula: string | null;
  refresherSummary: string;
  orderIndex: number;
  masteryScore: number | null;
  status: 'unassessed' | 'gap_detected' | 'developing' | 'mastered';
  gapReason: string | null;
  questionCount: number;
  prerequisiteIds: string[];
}

export interface SubjectWithConcepts {
  id: string;
  code: string;
  name: string;
  description: string;
  semester: number;
  academicYear: number;
  scheme: string;
  educationLevel: string;
  credits: number;
  examYearsCovered: string;
  concepts: SubjectConceptSummary[];
  avgMastery: number | null;
  assessedCount: number;
  gapCount: number;
}

export interface AssessmentQuestionClient {
  id: string;
  conceptId: string;
  conceptName: string;
  moduleNumber: number;
  questionType: string;
  vtuExamCycle: string;
  prompt: string;
  codeOrFormula: string | null;
  difficulty: number;
  options: Array<{ id: string; text: string }>;
}

export interface EvaluatedAssessmentResult {
  attemptId: string;
  attemptType: 'diagnostic' | 'reassessment';
  scorePercent: number;
  correctCount: number;
  totalCount: number;
  masteryDelta: number;
  weakConcepts: Array<{
    conceptId: string;
    conceptName: string;
    masteryScore: number;
    rootCauseConceptId: string | null;
    rootCauseConceptName: string | null;
    gapReason: string;
    misconceptionTags: string[];
  }>;
  recurringPatterns: Array<{
    tag: string;
    count: number;
    description: string;
  }>;
  remediationCount: number;
  questionFeedback: Array<{
    questionId: string;
    conceptId: string;
    conceptName: string;
    isCorrect: boolean;
    selectedOptionId: string;
    correctOptionId: string;
    explanation: string;
    misconceptionTag: string | null;
    misconceptionSummary: string | null;
  }>;
}

export interface LearningTwinNodeData {
  id: string;
  slug: string;
  conceptName: string;
  moduleNumber: number;
  description: string;
  difficultyLevel: string;
  learningObjectives: string[];
  keyFormula: string | null;
  refresherSummary: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  semester: number;
  academicYear: number;
  masteryScore: number | null;
  baselineScore: number | null;
  status: 'unassessed' | 'gap_detected' | 'developing' | 'mastered';
  gapReason: string | null;
  rootCauseConceptId: string | null;
  misconceptionPatterns: string[];
  attemptsCount: number;
}

export interface LearningTwinEdgeData {
  id: string;
  source: string;
  target: string;
  relationship: string;
}

export interface LearningResourceItem {
  id: string;
  slug: string;
  conceptId: string;
  title: string;
  resourceType: string;
  youtubeVideoId: string | null;
  url: string;
  durationMinutes: number;
  provider: string;
  summary: string;
}

export interface RemediationStepItem {
  id: string;
  userId: string;
  subjectId: string;
  conceptId: string;
  priorityOrder: number;
  reason: string;
  isPrerequisiteGap: boolean;
  watchedVideo: boolean;
  completedPractice: boolean;
  status: 'pending' | 'in_progress' | 'completed';
  concept: LearningTwinNodeData;
  resources: LearningResourceItem[];
  practiceQuestions: Array<{
    id: string;
    prompt: string;
    codeOrFormula: string | null;
    options: Array<{ id: string; text: string }>;
  }>;
}

export interface AssessmentAttemptRecord {
  id: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  attemptType: 'diagnostic' | 'reassessment';
  scorePercent: number;
  correctCount: number;
  totalCount: number;
  diagnosticSummary: {
    weakConceptIds: string[];
    rootCauseConceptIds: string[];
    recurringPatterns: Array<{ tag: string; count: number; description: string }>;
    masteryDelta?: number;
  };
  createdAt: string;
}

export interface LearningTwinPayload {
  nodes: LearningTwinNodeData[];
  edges: LearningTwinEdgeData[];
  remediationPath: RemediationStepItem[];
  attempts: AssessmentAttemptRecord[];
  resources: LearningResourceItem[];
}

export interface TeacherDashboardPayload {
  classes: Array<{
    id: string;
    name: string;
    code: string;
    semester: number;
    academicYear: number;
    createdAt: string;
  }>;
  students: Array<{
    enrollmentId: string;
    classId: string;
    studentEmail: string;
    studentId: string | null;
    name: string;
    usn: string | null;
    semester: number | null;
    status: 'active' | 'invited';
    avgMastery: number | null;
    baselineAvg: number | null;
    improvementDelta: number;
    gapCount: number;
    attemptsCount: number;
    latestScore: number | null;
  }>;
  weakConceptsCohort: Array<{
    conceptId: string;
    conceptName: string;
    subjectCode: string;
    gapCount: number;
    avgMastery: number;
    count: number;
  }>;
  concepts: Array<{
    id: string;
    conceptName: string;
    subjectCode: string;
  }>;
  resources: LearningResourceItem[];
  assignments: Array<{
    id: string;
    classId: string;
    studentId: string | null;
    studentName?: string | null;
    conceptId: string;
    conceptName: string;
    note: string;
    createdAt: string;
  }>;
}

// ============================================================================
// PHASE 2 CLIENT INTERFACES
// ============================================================================

export type AssessmentDimension = 'conceptual' | 'theoretical' | 'practical' | 'real_world';

export interface CareerGoalItem {
  id: string;
  company: string;
  role: string;
  domain: string;
  semester: number;
  currentSkills: string[];
  experienceLevel: string;
  careerDescription: string | null;
  confirmedByStudent: boolean;
  confirmedAt: string | null;
  createdAt: string;
}

export interface JobSourceItem {
  id: string;
  goalId: string;
  sourceTitle: string;
  sourceUrl: string | null;
  sourceType: 'google_search' | 'manual_paste' | 'official_career_reference';
  rawDescription: string;
  retrievedAt: string;
}

export interface DimensionBreakdownItem {
  dimension: AssessmentDimension;
  label: string;
  applicable: boolean;
  weight: number;
  score: number | null;
  status: 'assessed' | 'not_assessed' | 'not_applicable';
}

export interface CareerSkillItem {
  id: string;
  goalId: string;
  skillName: string;
  skillSlug: string;
  category: string;
  classification: 'required' | 'preferred';
  requiredMastery: number;
  weight: number;
  supportingExcerpt: string;
  linkedConceptId: string | null;
  linkedConceptName: string | null;
  confirmedByStudent: boolean;
  declaredInProfile: boolean;
  demonstratedScore: number | null;
  assessedDimensionsCount: number;
  applicableDimensionsCount: number;
  remainingDimensions: AssessmentDimension[];
  remainingLabels: string[];
  dimensionBreakdown: DimensionBreakdownItem[];
  gap: number | null;
  priorityScore: number;
  sourceTitle: string | null;
  sourceUrl: string | null;
  retrievedAt: string | null;
}

export interface CareerDashboardPayload {
  activeGoal: CareerGoalItem | null;
  sources: JobSourceItem[];
  skills: CareerSkillItem[];
  readinessSummary: {
    skillReadinessScore: number | null;
    assessedSkillsCount: number;
    totalSkillsCount: number;
    confirmedByStudent: boolean;
    readinessDisclaimer: string;
  };
  requiresManualFallback?: boolean;
  searchNote?: string;
}

export interface CompanyRoleSuggestion {
  title: string;
  domain: string;
  sourcePlatform: string;
  sourceUrl: string | null;
  snippet: string;
  isLivePosting: boolean;
}

export interface CompanyRolesDiscoveryPayload {
  company: string;
  sourceSummary: string;
  roles: CompanyRoleSuggestion[];
}

export interface AcademicCareerRecommendation {
  id: string;
  title: string;
  domain: string;
  defaultRole: string;
  recommendedCompany: string;
  suggestedCompanies: string[];
  academicFitScore: number;
  fitBand: 'Strong Academic Fit' | 'Emerging Fit' | 'Growth Pathway';
  whatYouCanBecome: string;
  whyItMatchesAcademics: string;
  entryRoles: string[];
  matchedAcademicStrengths: Array<{
    code: string;
    label: string;
    scorePercent: number | null;
    detail: string;
  }>;
  academicGapsToBridge: Array<{
    code: string;
    label: string;
    detail: string;
  }>;
}

export interface AcademicRecommendationsPayload {
  studentSemester: number;
  department: string;
  assessedConceptsCount: number;
  masteredConceptsCount: number;
  gapConceptsCount: number;
  strongSubjects: string[];
  recommendations: AcademicCareerRecommendation[];
}

export interface UploadedDocumentItem {
  id: string;
  userId: string;
  title: string;
  filename: string;
  fileSizeBytes: number;
  subjectTag: string | null;
  careerGoalId: string | null;
  conceptId: string | null;
  sharedWithTeacher: boolean;
  extractionMethod: 'pdf_text' | 'gemini_ocr' | 'hybrid_ocr' | 'partial';
  extractionWarning: string | null;
  pageCount: number;
  chunkCount: number;
  embeddingModel: string;
  embeddingDimensions: number;
  createdAt: string;
}

export interface DocumentChunkItem {
  id: string;
  pageNumber: number;
  sectionHeading: string | null;
  chunkIndex: number;
  content: string;
}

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

export interface GeneratedQuestionItem {
  id: string;
  sourceType: string;
  documentId: string | null;
  careerSkillId: string | null;
  conceptId: string | null;
  questionFormat: 'mcq' | 'fill_blank' | 'true_false' | 'short_answer' | 'theory_5m' | 'theory_8m' | 'coding';
  dimension: AssessmentDimension;
  marks: number;
  difficulty: string;
  prompt: string;
  options: Array<{ id: string; text: string }> | null;
  pageReferences: number[];
  rubric: TheoryRubricCriterion[] | null;
  codingSpec: {
    languageOptions: Array<'c' | 'python'>;
    starterCodeC: string;
    starterCodePython: string;
    timeLimitSeconds: number;
    memoryLimitMb: number;
    testCases: Array<{
      id: string;
      input: string;
      expectedOutput: string;
      isHidden: boolean;
      description?: string;
    }>;
  } | null;
  createdAt: string;
}

export interface AssessmentSubmissionItem {
  id: string;
  userId?: string;
  questionId: string;
  documentId: string | null;
  careerSkillId: string | null;
  conceptId: string | null;
  submissionType: string;
  dimension: AssessmentDimension;
  submittedAnswer: string;
  submittedCode: string | null;
  language: string | null;
  scorePercent: number;
  marksAwarded: number;
  maxMarks: number;
  isCorrect: boolean;
  criterionBreakdown: TheoryCriterionScore[] | null;
  matchedPageReferences: number[];
  evidenceSufficiency: 'sufficient' | 'partial' | 'insufficient_source_evidence';
  feedbackSummary: string;
  reviewStatus: 'auto_graded' | 'requires_manual_review' | 'challenged' | 'teacher_reviewed';
  challengeReason: string | null;
  teacherOverrideScore: number | null;
  teacherFeedback: string | null;
  sandboxResult: CodingExecutionResult | null;
  createdAt: string;
}

export interface SandboxCapability {
  isolationTier: 'docker_container' | 'external_sandbox_api' | 'dev_restricted_fallback';
  isolationNote: string;
  dockerAvailable: boolean;
  externalUrlConfigured: boolean;
  unshareNetSupported: boolean;
}

export interface UnifiedRoadmapStep {
  id: string;
  order: number;
  kind: 'academic_foundation' | 'career_baseline' | 'career_gap' | 'study_material';
  title: string;
  subtitle: string;
  reason: string;
  priorityScore: number;
  masteryStatus: 'Confirmed Evidence' | 'Suspected Gap' | 'Insufficient Evidence' | 'Demonstrated Mastery';
  currentScore: number | null;
  targetScore: number;
  linkedConceptId: string | null;
  linkedCareerSkillId: string | null;
  linkedDocumentId: string | null;
  recommendedAction: string;
  actionRoute: string;
}

export interface StudentOverviewPayload {
  academicSummary: {
    assessedConcepts: number;
    avgAcademicMastery: number | null;
    openAcademicGaps: number;
  };
  careerSummary: {
    activeGoal: CareerGoalItem | null;
    readinessSummary: CareerDashboardPayload['readinessSummary'];
    topGaps: CareerSkillItem[];
  };
  studyMaterials: Array<{ id: string; title: string; pageCount: number }>;
  recentSubmissions: AssessmentSubmissionItem[];
  nextSteps: UnifiedRoadmapStep[];
}

export interface TeacherPhase2InsightsPayload {
  sharedDocuments: Array<UploadedDocumentItem & { studentName: string }>;
  reviewQueue: Array<
    AssessmentSubmissionItem & {
      studentName: string;
      studentUsn: string | null;
      questionPrompt: string;
    }
  >;
  recentSubmissions: Array<
    AssessmentSubmissionItem & {
      studentName: string;
      studentUsn: string | null;
      questionPrompt: string;
    }
  >;
  careerReadinessCohort: Array<{
    studentId: string;
    studentName: string;
    usn: string | null;
    company: string;
    role: string;
    readinessScore: number | null;
    assessedSkillsCount: number;
    totalSkillsCount: number;
  }>;
}

