import express from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import { db } from './src/db/index.ts';
import {
  assessmentAttempts,
  assessmentSubmissions,
  careerGoals,
  careerSkills,
  classEnrollments,
  classes,
  conceptMastery,
  concepts,
  documentChunks,
  generatedQuestions,
  jobSources,
  learningResources,
  prerequisites,
  questions,
  remediationSteps,
  studentResponses,
  studentSkillEvidence,
  subjects,
  teacherAssignments,
  uploadedDocuments,
  users,
  type AssessmentDimension,
} from './src/db/schema.ts';
import { ensureVtuCurriculumSeeded } from './src/db/seed-vtu.ts';
import { getOrCreateUser, updateUserProfile } from './src/db/users.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  evaluateAndUpdateLearningTwin,
  type AnswerSubmission,
} from './src/services/intelligenceEngine.ts';
import { generateConceptExplanation } from './src/services/aiTutorService.ts';
import {
  buildAcademicCareerRecommendations,
  discoverCompanyRoles,
  extractAndNormalizeCareerSkills,
  persistCareerGoalWithResearch,
  searchAndRetrieveJobSources,
} from './src/services/careerResearchService.ts';
import {
  compute1to4SkillMetrics,
  recordAssessmentSkillEvidence,
} from './src/services/skillScoringService.ts';
import {
  askPdfStudyAssistant,
  ingestStudentPdf,
  retrieveTopDocumentChunks,
} from './src/services/ragService.ts';
import {
  generateGroundedQuestions,
  type QuestionFormat,
} from './src/services/questionGenService.ts';
import {
  challengeTheorySubmission,
  evaluateTheoryAnswer,
  runTheoryCalibrationSuite,
} from './src/services/theoryEvalService.ts';
import {
  executeCodingAssessment,
  probeSandboxCapability,
} from './src/services/codingSandboxService.ts';
import { buildUnifiedRoadmap } from './src/services/roadmapService.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

// Direct PPTX download route (works reliably in iframes and direct browser navigation)
app.get('/api/pitch/download', (_req, res) => {
  const pptxPath = path.resolve(__dirname, 'public', 'EDUVERSE_Tech_Avishkar_3.0_Phase_1.pptx');
  res.download(pptxPath, 'EDUVERSE_Tech_Avishkar_3.0_Phase_1.pptx', (err) => {
    if (err && !res.headersSent) {
      console.error('PPTX download failed:', err);
      res.status(404).json({ error: 'Presentation file not found.' });
    }
  });
});

const resolveDbUser = async (req: AuthRequest) => {
  const uid = req.user!.uid;
  const email = req.user!.email ?? `${uid}@eduverse.local`;
  const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
  return getOrCreateUser(uid, email, name);
};

// Proxy Firebase STS token refresh when client browser hits auth/network-request-failed
app.post('/api/auth/refresh', async (req, res) => {
  try {
    const refreshToken =
      typeof req.body?.refreshToken === 'string' ? req.body.refreshToken.trim() : '';
    if (!refreshToken || !firebaseConfig.apiKey) {
      res.status(400).json({ error: 'Missing refresh token.' });
      return;
    }

    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });

    const stsResponse = await fetch(
      `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        signal: AbortSignal.timeout(8000),
      },
    );

    const payload = (await stsResponse.json()) as {
      id_token?: string;
      refresh_token?: string;
      expires_in?: string;
      error?: { message?: string };
    };

    if (!stsResponse.ok || !payload.id_token) {
      res.status(stsResponse.status >= 400 ? stsResponse.status : 401).json({
        error: payload.error?.message || 'Token refresh failed.',
      });
      return;
    }

    res.json({
      idToken: payload.id_token,
      refreshToken: payload.refresh_token ?? refreshToken,
      expiresIn: Number(payload.expires_in ?? 3600),
    });
  } catch (error) {
    console.error('Server-side Firebase token refresh failed:', error);
    res.status(502).json({ error: 'Unable to refresh authentication token right now.' });
  }
});

// 1. Current user profile & onboarding
app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureVtuCurriculumSeeded();
    const user = await resolveDbUser(req);

    const enrollments = await db
      .select({
        enrollmentId: classEnrollments.id,
        classId: classes.id,
        className: classes.name,
        classCode: classes.code,
        semester: classes.semester,
      })
      .from(classEnrollments)
      .innerJoin(classes, eq(classEnrollments.classId, classes.id))
      .where(eq(classEnrollments.studentId, user.id));

    const assignments = await db
      .select({
        id: teacherAssignments.id,
        note: teacherAssignments.note,
        status: teacherAssignments.status,
        createdAt: teacherAssignments.createdAt,
        conceptId: concepts.id,
        conceptName: concepts.conceptName,
        resourceTitle: learningResources.title,
        resourceUrl: learningResources.url,
        youtubeVideoId: learningResources.youtubeVideoId,
      })
      .from(teacherAssignments)
      .innerJoin(concepts, eq(teacherAssignments.conceptId, concepts.id))
      .leftJoin(learningResources, eq(teacherAssignments.resourceId, learningResources.id))
      .where(eq(teacherAssignments.studentId, user.id))
      .orderBy(desc(teacherAssignments.createdAt));

    res.json({ user, enrollments, assignments });
  } catch (error) {
    console.error('Failed to load user profile:', error);
    res.status(500).json({ error: 'Unable to load your profile right now.' });
  }
});

app.post('/api/me/onboarding', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureVtuCurriculumSeeded();
    await resolveDbUser(req);

    const { name, role, usn, semester, scheme, department } = req.body as {
      name?: string;
      role?: string;
      usn?: string;
      semester?: number;
      scheme?: string;
      department?: string;
    };

    const validRole = role === 'teacher' ? 'teacher' : 'student';
    const validSem =
      typeof semester === 'number' && semester >= 1 && semester <= 8 ? Math.round(semester) : 4;

    const updated = await updateUserProfile(req.user!.uid, {
      name: name?.trim() || undefined,
      role: validRole,
      usn: validRole === 'student' ? (usn?.trim() || null) : null,
      semester: validSem,
      scheme: scheme?.trim() || '2022',
      department: department?.trim() || 'Computer Science & Engineering',
      onboarded: true,
    });

    res.json({ user: updated });
  } catch (error) {
    console.error('Onboarding update failed:', error);
    res.status(500).json({ error: 'Failed to save onboarding settings.' });
  }
});

// 2. VTU Subjects & Concept Catalog
app.get('/api/subjects', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureVtuCurriculumSeeded();
    const user = await resolveDbUser(req);

    const allSubjects = await db.select().from(subjects).orderBy(subjects.semester, subjects.code);
    const allConcepts = await db
      .select()
      .from(concepts)
      .orderBy(concepts.moduleNumber, concepts.orderIndex);
    const allMastery = await db
      .select()
      .from(conceptMastery)
      .where(eq(conceptMastery.userId, user.id));
    const allQuestions = await db
      .select({
        id: questions.id,
        conceptId: questions.conceptId,
        questionType: questions.questionType,
      })
      .from(questions);
    const allPrereqs = await db.select().from(prerequisites);

    const masteryMap = new Map(allMastery.map((m) => [m.conceptId, m]));

    const enriched = allSubjects.map((sub) => {
      const subConcepts = allConcepts
        .filter((c) => c.subjectId === sub.id)
        .map((c) => {
          const m = masteryMap.get(c.id);
          const qCount = allQuestions.filter(
            (q) => q.conceptId === c.id && q.questionType !== 'practice',
          ).length;
          const prereqIds = allPrereqs
            .filter((p) => p.conceptId === c.id)
            .map((p) => p.prerequisiteConceptId);
          return {
            ...c,
            masteryScore: m ? Math.round(m.masteryScore * 100) : null,
            status: m?.status ?? 'unassessed',
            gapReason: m?.gapReason ?? null,
            questionCount: qCount,
            prerequisiteIds: prereqIds,
          };
        });

      const assessed = subConcepts.filter((c) => c.masteryScore !== null);
      const avgMastery =
        assessed.length > 0
          ? Math.round(assessed.reduce((acc, c) => acc + (c.masteryScore ?? 0), 0) / assessed.length)
          : null;

      return {
        ...sub,
        concepts: subConcepts,
        avgMastery,
        assessedCount: assessed.length,
        gapCount: subConcepts.filter((c) => c.status === 'gap_detected').length,
      };
    });

    res.json({ subjects: enriched });
  } catch (error) {
    console.error('Failed to fetch VTU subjects:', error);
    res.status(500).json({ error: 'Unable to load VTU subjects.' });
  }
});

// 3. Fetch Assessment Questions (strips answer keys)
app.get('/api/subjects/:subjectId/assessment', requireAuth, async (req: AuthRequest, res) => {
  try {
    const subjectId = String(req.params.subjectId);
    const requestedType = req.query.type === 'reassessment' ? 'reassessment' : 'diagnostic';

    const [subject] = await db.select().from(subjects).where(eq(subjects.id, subjectId));
    if (!subject) {
      res.status(404).json({ error: 'Subject not found.' });
      return;
    }

    const subConcepts = await db
      .select()
      .from(concepts)
      .where(eq(concepts.subjectId, subject.id))
      .orderBy(concepts.orderIndex);

    const conceptIds = subConcepts.map((c) => c.id);
    if (conceptIds.length === 0) {
      res.json({ subject, attemptType: requestedType, questions: [] });
      return;
    }

    const rawQuestions = await db
      .select()
      .from(questions)
      .where(inArray(questions.conceptId, conceptIds));

    // For reassessment, prefer reassessment questions + fill missing concepts with diagnostic items
    const conceptMap = new Map(subConcepts.map((c) => [c.id, c]));
    const selectedQuestions = [];

    for (const c of subConcepts) {
      const matching = rawQuestions.filter((q) => q.conceptId === c.id);
      const preferred =
        requestedType === 'reassessment'
          ? matching.find((q) => q.questionType === 'reassessment') ??
            matching.find((q) => q.questionType === 'diagnostic')
          : matching.find((q) => q.questionType === 'diagnostic');

      if (preferred) {
        selectedQuestions.push({
          id: preferred.id,
          conceptId: preferred.conceptId,
          conceptName: conceptMap.get(preferred.conceptId)?.conceptName ?? '',
          moduleNumber: conceptMap.get(preferred.conceptId)?.moduleNumber ?? 1,
          questionType: preferred.questionType,
          vtuExamCycle: preferred.vtuExamCycle,
          prompt: preferred.prompt,
          codeOrFormula: preferred.codeOrFormula,
          difficulty: preferred.difficulty,
          options: preferred.options.map((o) => ({ id: o.id, text: o.text })),
        });
      }
    }

    res.json({
      subject,
      attemptType: requestedType,
      questions: selectedQuestions,
    });
  } catch (error) {
    console.error('Failed to fetch assessment:', error);
    res.status(500).json({ error: 'Unable to load assessment items.' });
  }
});

// 4. Submit Diagnostic / Reassessment & Update Learning Twin
app.post('/api/assessments/submit', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveDbUser(req);
    const { subjectId, attemptType, answers } = req.body as {
      subjectId?: string;
      attemptType?: 'diagnostic' | 'reassessment';
      answers?: AnswerSubmission[];
    };

    if (!subjectId || !Array.isArray(answers) || answers.length === 0) {
      res.status(400).json({ error: 'Valid subjectId and answers are required.' });
      return;
    }

    const validType = attemptType === 'reassessment' ? 'reassessment' : 'diagnostic';
    const result = await evaluateAndUpdateLearningTwin({
      userId: user.id,
      subjectId,
      attemptType: validType,
      answers,
    });

    res.json(result);
  } catch (error) {
    console.error('Assessment submission failed:', error);
    res.status(500).json({ error: 'Failed to evaluate assessment.' });
  }
});

// 5. Learning Twin Graph, Remediation Pathway, & Analytics
app.get('/api/learning-twin', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureVtuCurriculumSeeded();
    const user = await resolveDbUser(req);

    const allSubjects = await db.select().from(subjects);
    const subjectMap = new Map(allSubjects.map((s) => [s.id, s]));

    const allConcepts = await db
      .select()
      .from(concepts)
      .orderBy(concepts.moduleNumber, concepts.orderIndex);
    const allPrereqs = await db.select().from(prerequisites);
    const masteryRows = await db
      .select()
      .from(conceptMastery)
      .where(eq(conceptMastery.userId, user.id));
    const masteryMap = new Map(masteryRows.map((m) => [m.conceptId, m]));

    const nodes = allConcepts.map((c) => {
      const sub = subjectMap.get(c.subjectId);
      const m = masteryMap.get(c.id);
      return {
        id: c.id,
        slug: c.slug,
        conceptName: c.conceptName,
        moduleNumber: c.moduleNumber,
        description: c.description,
        difficultyLevel: c.difficultyLevel,
        learningObjectives: c.learningObjectives,
        keyFormula: c.keyFormula,
        refresherSummary: c.refresherSummary,
        subjectId: c.subjectId,
        subjectCode: sub?.code ?? '',
        subjectName: sub?.name ?? '',
        semester: sub?.semester ?? 1,
        academicYear: sub?.academicYear ?? 1,
        masteryScore: m ? Math.round(m.masteryScore * 100) : null,
        baselineScore: m ? Math.round(m.baselineScore * 100) : null,
        status: m?.status ?? 'unassessed',
        gapReason: m?.gapReason ?? null,
        rootCauseConceptId: m?.rootCauseConceptId ?? null,
        misconceptionPatterns: m?.misconceptionPatterns ?? [],
        attemptsCount: m?.attemptsCount ?? 0,
      };
    });

    const edges = allPrereqs.map((p) => ({
      id: p.id,
      source: p.prerequisiteConceptId,
      target: p.conceptId,
      relationship: p.relationship,
    }));

    const stepsRaw = await db
      .select()
      .from(remediationSteps)
      .where(eq(remediationSteps.userId, user.id))
      .orderBy(remediationSteps.priorityOrder);

    const allResources = await db.select().from(learningResources);
    const practiceQuestions = await db
      .select()
      .from(questions)
      .where(eq(questions.questionType, 'practice'));

    const conceptMap = new Map(nodes.map((n) => [n.id, n]));

    const remediationPath = stepsRaw.map((step) => {
      const concept = conceptMap.get(step.conceptId);
      const resources = allResources.filter((r) => r.conceptId === step.conceptId);
      const practice = practiceQuestions
        .filter((q) => q.conceptId === step.conceptId)
        .map((q) => ({
          id: q.id,
          prompt: q.prompt,
          codeOrFormula: q.codeOrFormula,
          options: q.options.map((o) => ({ id: o.id, text: o.text })),
        }));

      return {
        ...step,
        concept,
        resources,
        practiceQuestions: practice,
      };
    });

    const attempts = await db
      .select({
        id: assessmentAttempts.id,
        subjectId: assessmentAttempts.subjectId,
        attemptType: assessmentAttempts.attemptType,
        scorePercent: assessmentAttempts.scorePercent,
        correctCount: assessmentAttempts.correctCount,
        totalCount: assessmentAttempts.totalCount,
        diagnosticSummary: assessmentAttempts.diagnosticSummary,
        createdAt: assessmentAttempts.createdAt,
      })
      .from(assessmentAttempts)
      .where(eq(assessmentAttempts.userId, user.id))
      .orderBy(desc(assessmentAttempts.createdAt));

    const enrichedAttempts = attempts.map((a) => ({
      ...a,
      subjectCode: subjectMap.get(a.subjectId)?.code ?? '',
      subjectName: subjectMap.get(a.subjectId)?.name ?? '',
    }));

    res.json({
      nodes,
      edges,
      remediationPath,
      attempts: enrichedAttempts,
      resources: allResources,
    });
  } catch (error) {
    console.error('Failed to load Learning Twin:', error);
    res.status(500).json({ error: 'Unable to load Learning Twin data.' });
  }
});

// 6. Remediation Progress & Targeted Practice Check
app.post('/api/remediation/:stepId/progress', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveDbUser(req);
    const stepId = String(req.params.stepId);
    const { watchedVideo, completedPractice } = req.body as {
      watchedVideo?: boolean;
      completedPractice?: boolean;
    };

    const [existing] = await db
      .select()
      .from(remediationSteps)
      .where(and(eq(remediationSteps.id, stepId), eq(remediationSteps.userId, user.id)));

    if (!existing) {
      res.status(404).json({ error: 'Remediation step not found.' });
      return;
    }

    const nextWatched = watchedVideo ?? existing.watchedVideo;
    const nextPractice = completedPractice ?? existing.completedPractice;
    const nextStatus =
      nextWatched && nextPractice ? 'completed' : nextWatched || nextPractice ? 'in_progress' : 'pending';

    const [updated] = await db
      .update(remediationSteps)
      .set({
        watchedVideo: nextWatched,
        completedPractice: nextPractice,
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(eq(remediationSteps.id, existing.id))
      .returning();

    res.json({ step: updated });
  } catch (error) {
    console.error('Failed to update remediation progress:', error);
    res.status(500).json({ error: 'Failed to update progress.' });
  }
});

app.post('/api/practice/check', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveDbUser(req);
    const { questionId, selectedOptionId, stepId } = req.body as {
      questionId?: string;
      selectedOptionId?: string;
      stepId?: string;
    };

    if (!questionId || !selectedOptionId) {
      res.status(400).json({ error: 'questionId and selectedOptionId are required.' });
      return;
    }

    const [q] = await db.select().from(questions).where(eq(questions.id, questionId));
    if (!q) {
      res.status(404).json({ error: 'Practice question not found.' });
      return;
    }

    const selected = q.options.find((o) => o.id === selectedOptionId);
    const isCorrect = Boolean(selected?.isCorrect);

    if (isCorrect && stepId) {
      const [existingStep] = await db
        .select()
        .from(remediationSteps)
        .where(and(eq(remediationSteps.id, stepId), eq(remediationSteps.userId, user.id)));
      if (existingStep) {
        const nextStatus = existingStep.watchedVideo ? 'completed' : 'in_progress';
        await db
          .update(remediationSteps)
          .set({ completedPractice: true, status: nextStatus, updatedAt: new Date() })
          .where(eq(remediationSteps.id, existingStep.id));
      }
    }

    res.json({
      isCorrect,
      explanation: q.explanation,
      misconceptionSummary: isCorrect ? null : (selected?.misconceptionSummary ?? null),
    });
  } catch (error) {
    console.error('Practice check failed:', error);
    res.status(500).json({ error: 'Unable to check answer.' });
  }
});

// 7. Student Class Join by Code
app.post('/api/student/join-class', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveDbUser(req);
    const { code } = req.body as { code?: string };
    const cleanCode = code?.trim().toUpperCase();
    if (!cleanCode) {
      res.status(400).json({ error: 'Class code is required.' });
      return;
    }

    const [cls] = await db.select().from(classes).where(eq(classes.code, cleanCode));
    if (!cls) {
      res.status(404).json({ error: 'Class code not found.' });
      return;
    }

    await db
      .insert(classEnrollments)
      .values({
        classId: cls.id,
        studentEmail: user.email.toLowerCase(),
        studentId: user.id,
        usn: user.usn,
        status: 'enrolled',
      })
      .onConflictDoUpdate({
        target: [classEnrollments.classId, classEnrollments.studentEmail],
        set: { studentId: user.id, status: 'enrolled' },
      });

    res.json({ joinedClass: cls });
  } catch (error) {
    console.error('Join class failed:', error);
    res.status(500).json({ error: 'Unable to join class.' });
  }
});

// 8. AI Tutor Explanation Service (Gemini 4 Hydrogen + Deterministic Fallback)
app.post('/api/tutor/explain', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveDbUser(req);
    const { conceptId, question } = req.body as { conceptId?: string; question?: string };

    if (!conceptId || !question?.trim()) {
      res.status(400).json({ error: 'Please select a concept and enter a question.' });
      return;
    }

    const [concept] = await db.select().from(concepts).where(eq(concepts.id, conceptId));
    if (!concept) {
      res.status(404).json({ error: 'Concept not found.' });
      return;
    }

    const [subject] = await db.select().from(subjects).where(eq(subjects.id, concept.subjectId));
    const [mastery] = await db
      .select()
      .from(conceptMastery)
      .where(and(eq(conceptMastery.userId, user.id), eq(conceptMastery.conceptId, concept.id)));

    const tutorResponse = await generateConceptExplanation({
      conceptName: concept.conceptName,
      subjectName: subject?.name ?? 'VTU Engineering',
      subjectCode: subject?.code ?? 'VTU',
      refresherSummary: concept.refresherSummary,
      keyFormula: concept.keyFormula,
      gapReason: mastery?.gapReason ?? null,
      studentQuestion: question.trim(),
    });

    res.json(tutorResponse);
  } catch (error) {
    console.error('AI Tutor request failed:', error);
    res.status(500).json({ error: 'Unable to generate explanation right now.' });
  }
});

// 9. Teacher Platform Routes (Role-Enforced)
const requireTeacher = async (req: AuthRequest, res: express.Response) => {
  const user = await resolveDbUser(req);
  if (user.role !== 'teacher' && user.role !== 'admin') {
    res.status(403).json({ error: 'Teacher role required for this action.' });
    return null;
  }
  return user;
};

app.get('/api/teacher/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureVtuCurriculumSeeded();
    const teacher = await requireTeacher(req, res);
    if (!teacher) return;

    const teacherClasses = await db
      .select()
      .from(classes)
      .where(eq(classes.teacherId, teacher.id))
      .orderBy(desc(classes.createdAt));

    const classIds = teacherClasses.map((c) => c.id);
    const enrollments =
      classIds.length > 0
        ? await db
            .select()
            .from(classEnrollments)
            .where(inArray(classEnrollments.classId, classIds))
        : [];

    const studentIds = Array.from(
      new Set(enrollments.map((e) => e.studentId).filter((id): id is string => Boolean(id))),
    );

    const studentUsers =
      studentIds.length > 0
        ? await db.select().from(users).where(inArray(users.id, studentIds))
        : [];
    const studentMasteries =
      studentIds.length > 0
        ? await db.select().from(conceptMastery).where(inArray(conceptMastery.userId, studentIds))
        : [];
    const studentAttempts =
      studentIds.length > 0
        ? await db
            .select()
            .from(assessmentAttempts)
            .where(inArray(assessmentAttempts.userId, studentIds))
            .orderBy(desc(assessmentAttempts.createdAt))
        : [];

    const studentSubmissions =
      studentIds.length > 0
        ? await db
            .select()
            .from(assessmentSubmissions)
            .where(inArray(assessmentSubmissions.userId, studentIds))
            .orderBy(desc(assessmentSubmissions.createdAt))
        : [];

    const allConcepts = await db.select().from(concepts);
    const allSubjects = await db.select().from(subjects);
    const allResources = await db.select().from(learningResources);
    const assignments =
      classIds.length > 0
        ? await db
            .select()
            .from(teacherAssignments)
            .where(inArray(teacherAssignments.classId, classIds))
            .orderBy(desc(teacherAssignments.createdAt))
        : [];

    const userById = new Map(studentUsers.map((u) => [u.id, u]));
    const conceptById = new Map(allConcepts.map((c) => [c.id, c]));
    const subjectById = new Map(allSubjects.map((s) => [s.id, s]));

    // Cohort weak concept aggregation
    const conceptGapStats = new Map<
      string,
      { conceptId: string; conceptName: string; subjectCode: string; gapCount: number; sumScore: number; count: number }
    >();

    for (const m of studentMasteries) {
      const c = conceptById.get(m.conceptId);
      if (!c) continue;
      const sub = subjectById.get(c.subjectId);
      const existing = conceptGapStats.get(m.conceptId) ?? {
        conceptId: m.conceptId,
        conceptName: c.conceptName,
        subjectCode: sub?.code ?? '',
        gapCount: 0,
        sumScore: 0,
        count: 0,
      };
      existing.count += 1;
      existing.sumScore += Math.round(m.masteryScore * 100);
      if (m.status === 'gap_detected' || m.masteryScore < 0.65) {
        existing.gapCount += 1;
      }
      conceptGapStats.set(m.conceptId, existing);
    }

    const weakConceptsCohort = Array.from(conceptGapStats.values())
      .map((item) => ({
        ...item,
        avgMastery: item.count > 0 ? Math.round(item.sumScore / item.count) : 0,
      }))
      .sort((a, b) => b.gapCount - a.gapCount || a.avgMastery - b.avgMastery);

    const studentsOverview = enrollments.map((e) => {
      const student = e.studentId ? userById.get(e.studentId) : undefined;
      const masteries = e.studentId
        ? studentMasteries.filter((m) => m.userId === e.studentId)
        : [];
      const attempts = e.studentId
        ? studentAttempts.filter((a) => a.userId === e.studentId)
        : [];
      const subs = e.studentId
        ? studentSubmissions.filter((s) => s.userId === e.studentId)
        : [];

      const avgMastery =
        masteries.length > 0
          ? Math.round(
              (masteries.reduce((acc, m) => acc + m.masteryScore, 0) / masteries.length) * 100,
            )
          : null;
      const baselineAvg =
        masteries.length > 0
          ? Math.round(
              (masteries.reduce((acc, m) => acc + m.baselineScore, 0) / masteries.length) * 100,
            )
          : null;
      const gapCount = masteries.filter((m) => m.status === 'gap_detected').length;

      const latestAttempt = attempts[0];
      const latestSub = subs[0];
      let latestScore: number | null = null;
      if (latestAttempt && latestSub) {
        latestScore =
          new Date(latestSub.createdAt).getTime() >= new Date(latestAttempt.createdAt).getTime()
            ? latestSub.scorePercent
            : latestAttempt.scorePercent;
      } else if (latestSub) {
        latestScore = latestSub.scorePercent;
      } else if (latestAttempt) {
        latestScore = latestAttempt.scorePercent;
      }

      return {
        enrollmentId: e.id,
        classId: e.classId,
        studentEmail: e.studentEmail,
        studentId: e.studentId,
        name: student?.name ?? e.studentEmail.split('@')[0],
        usn: student?.usn ?? e.usn,
        semester: student?.semester ?? null,
        status: student ? 'active' : 'invited',
        avgMastery,
        baselineAvg,
        improvementDelta:
          avgMastery !== null && baselineAvg !== null ? avgMastery - baselineAvg : 0,
        gapCount,
        attemptsCount: attempts.length + subs.length,
        latestScore,
      };
    });

    res.json({
      classes: teacherClasses,
      students: studentsOverview,
      weakConceptsCohort,
      concepts: allConcepts.map((c) => ({
        ...c,
        subjectCode: subjectById.get(c.subjectId)?.code ?? '',
      })),
      resources: allResources,
      assignments: assignments.map((a) => ({
        ...a,
        conceptName: conceptById.get(a.conceptId)?.conceptName ?? '',
        studentName: a.studentId ? (userById.get(a.studentId)?.name ?? null) : null,
      })),
    });
  } catch (error) {
    console.error('Teacher dashboard load failed:', error);
    res.status(500).json({ error: 'Unable to load teacher dashboard.' });
  }
});

app.post('/api/teacher/classes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const teacher = await requireTeacher(req, res);
    if (!teacher) return;

    const { name, semester } = req.body as { name?: string; semester?: number };
    if (!name?.trim()) {
      res.status(400).json({ error: 'Class name is required.' });
      return;
    }

    const sem = typeof semester === 'number' && semester >= 1 && semester <= 8 ? semester : 4;
    const year = Math.ceil(sem / 2);
    const code = `VTU-${sem}S-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    const [created] = await db
      .insert(classes)
      .values({
        teacherId: teacher.id,
        name: name.trim(),
        code,
        semester: sem,
        academicYear: year,
      })
      .returning();

    res.json({ createdClass: created });
  } catch (error) {
    console.error('Create class failed:', error);
    res.status(500).json({ error: 'Unable to create class.' });
  }
});

app.post('/api/teacher/classes/:classId/enroll', requireAuth, async (req: AuthRequest, res) => {
  try {
    const teacher = await requireTeacher(req, res);
    if (!teacher) return;

    const classId = String(req.params.classId);
    const [cls] = await db
      .select()
      .from(classes)
      .where(and(eq(classes.id, classId), eq(classes.teacherId, teacher.id)));

    if (!cls) {
      res.status(404).json({ error: 'Class not found or unauthorized.' });
      return;
    }

    const { studentEmail, usn } = req.body as { studentEmail?: string; usn?: string };
    const cleanEmail = studentEmail?.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.status(400).json({ error: 'Valid student email is required.' });
      return;
    }

    const [existingUser] = await db.select().from(users).where(eq(users.email, cleanEmail));

    const [enrollment] = await db
      .insert(classEnrollments)
      .values({
        classId: cls.id,
        studentEmail: cleanEmail,
        studentId: existingUser?.id ?? null,
        usn: usn?.trim().toUpperCase() || existingUser?.usn || null,
        status: existingUser ? 'enrolled' : 'pending',
      })
      .onConflictDoUpdate({
        target: [classEnrollments.classId, classEnrollments.studentEmail],
        set: {
          studentId: existingUser?.id ?? null,
          usn: usn?.trim().toUpperCase() || existingUser?.usn || null,
        },
      })
      .returning();

    res.json({ enrollment });
  } catch (error) {
    console.error('Enroll student failed:', error);
    res.status(500).json({ error: 'Unable to enroll student.' });
  }
});

app.post('/api/teacher/classes/:classId/enroll-bulk', requireAuth, async (req: AuthRequest, res) => {
  try {
    const teacher = await requireTeacher(req, res);
    if (!teacher) return;

    const classId = String(req.params.classId);
    const [cls] = await db
      .select()
      .from(classes)
      .where(and(eq(classes.id, classId), eq(classes.teacherId, teacher.id)));

    if (!cls) {
      res.status(404).json({ error: 'Class not found or unauthorized.' });
      return;
    }

    const { entries } = req.body as {
      entries?: Array<{ studentEmail?: string; usn?: string }>;
    };
    if (!Array.isArray(entries) || entries.length === 0) {
      res.status(400).json({ error: 'Provide at least one valid student email.' });
      return;
    }

    const normalized = entries
      .map((item) => ({
        email: (item.studentEmail ?? '').trim().toLowerCase(),
        usn: item.usn?.trim().toUpperCase() || null,
      }))
      .filter((item) => item.email.includes('@'))
      .slice(0, 50);

    if (normalized.length === 0) {
      res.status(400).json({ error: 'No valid email addresses found.' });
      return;
    }

    let enrolledCount = 0;
    let linkedActiveCount = 0;
    for (const entry of normalized) {
      const [existingUser] = await db.select().from(users).where(eq(users.email, entry.email));
      if (existingUser) linkedActiveCount += 1;
      await db
        .insert(classEnrollments)
        .values({
          classId: cls.id,
          studentEmail: entry.email,
          studentId: existingUser?.id ?? null,
          usn: entry.usn || existingUser?.usn || null,
          status: existingUser ? 'enrolled' : 'pending',
        })
        .onConflictDoUpdate({
          target: [classEnrollments.classId, classEnrollments.studentEmail],
          set: {
            studentId: existingUser?.id ?? null,
            usn: entry.usn || existingUser?.usn || null,
          },
        });
      enrolledCount += 1;
    }

    res.json({ enrolledCount, linkedActiveCount });
  } catch (error) {
    console.error('Bulk enroll failed:', error);
    res.status(500).json({ error: 'Unable to bulk enroll students.' });
  }
});

app.post('/api/teacher/classes/:classId/seed-sample-results', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureVtuCurriculumSeeded();
    const teacher = await requireTeacher(req, res);
    if (!teacher) return;

    const classId = String(req.params.classId);
    const [cls] = await db
      .select()
      .from(classes)
      .where(and(eq(classes.id, classId), eq(classes.teacherId, teacher.id)));

    if (!cls) {
      res.status(404).json({ error: 'Class not found or unauthorized.' });
      return;
    }

    let enrollments = await db
      .select()
      .from(classEnrollments)
      .where(eq(classEnrollments.classId, cls.id));

    // If no students are enrolled yet, auto-create 10 sample students first
    if (enrollments.length === 0) {
      const defaultSample = [
        { email: 'aarav.sharma.demo@example.com', usn: '1RV23CS001' },
        { email: 'diya.nair.demo@example.com', usn: '1RV23CS002' },
        { email: 'rohan.kulkarni.demo@example.com', usn: '1RV23CS003' },
        { email: 'ananya.hegde.demo@example.com', usn: '1RV23CS004' },
        { email: 'karthik.gowda.demo@example.com', usn: '1RV23CS005' },
        { email: 'sneha.patel.demo@example.com', usn: '1RV23CS006' },
        { email: 'vikram.desai.demo@example.com', usn: '1RV23CS007' },
        { email: 'meera.iyer.demo@example.com', usn: '1RV23CS008' },
        { email: 'aditya.rao.demo@example.com', usn: '1RV23CS009' },
        { email: 'pooja.shetty.demo@example.com', usn: '1RV23CS010' },
      ];
      for (const item of defaultSample) {
        await db
          .insert(classEnrollments)
          .values({
            classId: cls.id,
            studentEmail: item.email,
            usn: item.usn,
            status: 'pending',
          })
          .onConflictDoNothing();
      }
      enrollments = await db
        .select()
        .from(classEnrollments)
        .where(eq(classEnrollments.classId, cls.id));
    }

    const allSubjects = await db.select().from(subjects).orderBy(asc(subjects.semester));
    const semSubjects = allSubjects.filter((s) => s.semester === cls.semester);
    const targetSubjects = (semSubjects.length > 0 ? semSubjects : allSubjects).slice(0, 2);
    const subjectIds = targetSubjects.map((s) => s.id);
    const targetConcepts =
      subjectIds.length > 0
        ? await db
            .select()
            .from(concepts)
            .where(inArray(concepts.subjectId, subjectIds))
            .orderBy(asc(concepts.orderIndex))
        : [];
    const prereqs = await db.select().from(prerequisites);
    const prereqByConcept = new Map<string, string>();
    for (const p of prereqs) {
      if (!prereqByConcept.has(p.conceptId)) {
        prereqByConcept.set(p.conceptId, p.prerequisiteConceptId);
      }
    }

    const formatNameFromEmail = (email: string) => {
      const local = email.split('@')[0]?.replace(/\.demo$/i, '') ?? 'Student';
      return local
        .split(/[._-]+/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
    };

    const scoreProfiles = [42, 54, 78, 88, 36, 66, 91, 49, 73, 61];
    let populatedCount = 0;

    for (let idx = 0; idx < enrollments.length; idx++) {
      const enrollment = enrollments[idx]!;
      let studentId = enrollment.studentId;

      if (!studentId) {
        const cleanEmail = enrollment.studentEmail.trim().toLowerCase();
        const [existingUser] = await db.select().from(users).where(eq(users.email, cleanEmail));
        if (existingUser) {
          studentId = existingUser.id;
        } else {
          const demoUid = `demo_sample_${cleanEmail}`;
          const [createdDemoUser] = await db
            .insert(users)
            .values({
              uid: demoUid,
              email: cleanEmail,
              name: formatNameFromEmail(cleanEmail),
              role: 'student',
              usn: enrollment.usn ?? null,
              semester: cls.semester,
              scheme: '2022',
              department: 'Computer Science & Engineering',
              onboarded: true,
            })
            .onConflictDoUpdate({
              target: users.uid,
              set: {
                usn: enrollment.usn ?? null,
                semester: cls.semester,
                updatedAt: new Date(),
              },
            })
            .returning();
          studentId = createdDemoUser?.id ?? null;
        }

        if (studentId) {
          await db
            .update(classEnrollments)
            .set({ studentId, status: 'enrolled' })
            .where(eq(classEnrollments.id, enrollment.id));
        }
      }

      if (!studentId) continue;

      const existingAttempts = await db
        .select({ id: assessmentAttempts.id })
        .from(assessmentAttempts)
        .where(eq(assessmentAttempts.userId, studentId))
        .limit(1);
      const existingSubs = await db
        .select({ id: assessmentSubmissions.id })
        .from(assessmentSubmissions)
        .where(eq(assessmentSubmissions.userId, studentId))
        .limit(1);

      if (existingAttempts.length > 0 || existingSubs.length > 0) {
        continue;
      }

      const baseScore = scoreProfiles[idx % scoreProfiles.length] ?? 62;
      const sampleConcepts = targetConcepts.slice(0, 5);
      const weakConceptIds: string[] = [];
      const rootCauseConceptIds: string[] = [];

      for (let cIdx = 0; cIdx < sampleConcepts.length; cIdx++) {
        const c = sampleConcepts[cIdx]!;
        const delta = cIdx === 0 ? -12 : cIdx === 1 ? -6 : cIdx * 7 - 5;
        const pct = Math.max(20, Math.min(96, baseScore + delta));
        const ratio = Number((pct / 100).toFixed(2));
        const status = pct >= 75 ? 'mastered' : pct >= 55 ? 'developing' : 'gap_detected';
        const rootCauseId = status === 'gap_detected' ? (prereqByConcept.get(c.id) ?? null) : null;

        if (status === 'gap_detected') {
          weakConceptIds.push(c.id);
          if (rootCauseId && !rootCauseConceptIds.includes(rootCauseId)) {
            rootCauseConceptIds.push(rootCauseId);
          }
        }

        await db
          .insert(conceptMastery)
          .values({
            userId: studentId,
            conceptId: c.id,
            masteryScore: ratio,
            baselineScore: ratio,
            status,
            gapReason:
              status === 'gap_detected'
                ? `Needs stronger foundation in ${c.conceptName} (sample diagnostic response errors).`
                : null,
            rootCauseConceptId: rootCauseId,
            misconceptionPatterns:
              status === 'gap_detected' ? ['Boundary Condition Oversight', 'Complexity Mismatch'] : [],
            attemptsCount: 1,
          })
          .onConflictDoUpdate({
            target: [conceptMastery.userId, conceptMastery.conceptId],
            set: {
              masteryScore: ratio,
              status,
              updatedAt: new Date(),
            },
          });
      }

      for (const subj of targetSubjects) {
        const totalQ = 6;
        const subjScore = Math.max(25, Math.min(95, baseScore + (subj === targetSubjects[0] ? 0 : 4)));
        const correctQ = Math.round((subjScore / 100) * totalQ);
        await db.insert(assessmentAttempts).values({
          userId: studentId,
          subjectId: subj.id,
          attemptType: 'diagnostic',
          scorePercent: subjScore,
          correctCount: correctQ,
          totalCount: totalQ,
          durationSeconds: 320 + idx * 25,
          diagnosticSummary: {
            weakConceptIds,
            rootCauseConceptIds,
            recurringPatterns:
              weakConceptIds.length > 0
                ? [
                    {
                      tag: 'prerequisite_gap',
                      count: weakConceptIds.length,
                      description: 'Errors traced to foundational data structure & recurrence steps.',
                    },
                  ]
                : [],
          },
        });
      }

      // Insert 1 VTU 5-mark Theory submission + 1 C/Python Coding submission
      const primaryConcept = sampleConcepts[0] ?? null;
      const [theoryQ] = await db
        .insert(generatedQuestions)
        .values({
          userId: studentId,
          sourceType: 'unified',
          conceptId: primaryConcept?.id ?? null,
          questionFormat: 'theory_5m',
          dimension: 'theoretical',
          marks: 5,
          difficulty: 'intermediate',
          prompt: `Explain ${primaryConcept?.conceptName ?? 'Time Complexity & Recurrence Relations'} with an algorithm trace and asymptotic bounds.`,
          explanation: 'Include recurrence formulation, base case, and Big-O complexity.',
          pageReferences: [12, 14],
        })
        .returning();

      if (theoryQ) {
        const theoryMarks = Number(((baseScore / 100) * 5).toFixed(1));
        const isChallenged = idx === 1 || idx === 4;
        await db.insert(assessmentSubmissions).values({
          userId: studentId,
          questionId: theoryQ.id,
          conceptId: primaryConcept?.id ?? null,
          submissionType: 'theory_5m',
          dimension: 'theoretical',
          submittedAnswer:
            baseScore >= 70
              ? 'Defined the base case, expanded the recurrence tree T(n) = 2T(n/2) + O(n), and proved O(n log n) tight bound.'
              : 'Wrote partial definition and final Big-O complexity, missed intermediate recurrence expansion steps.',
          scorePercent: baseScore,
          marksAwarded: theoryMarks,
          maxMarks: 5,
          isCorrect: baseScore >= 60,
          matchedPageReferences: [12],
          evidenceSufficiency: 'sufficient',
          feedbackSummary:
            baseScore >= 70
              ? 'Clear derivation and accurate asymptotic notation.'
              : 'Derivation steps and boundary condition check missing (-1.5 marks).',
          reviewStatus: isChallenged ? 'challenged' : 'auto_graded',
          challengeReason: isChallenged
            ? 'Included the base case implicitly inside step 2; requesting partial credit review.'
            : null,
        });
      }

      const [codingQ] = await db
        .insert(generatedQuestions)
        .values({
          userId: studentId,
          sourceType: 'unified',
          conceptId: sampleConcepts[1]?.id ?? primaryConcept?.id ?? null,
          questionFormat: 'coding',
          dimension: 'practical',
          marks: 10,
          difficulty: 'intermediate',
          prompt: 'Implement iterative Binary Search on a sorted array and return the 0-based index or -1.',
          explanation: 'Maintain lo <= hi and avoid mid overflow with lo + (hi - lo) / 2.',
          pageReferences: [21],
        })
        .returning();

      if (codingQ) {
        const codingPct = Math.min(100, Math.max(40, baseScore + 8));
        const passedTests = Math.round((codingPct / 100) * 5);
        await db.insert(assessmentSubmissions).values({
          userId: studentId,
          questionId: codingQ.id,
          conceptId: sampleConcepts[1]?.id ?? primaryConcept?.id ?? null,
          submissionType: 'coding',
          dimension: 'practical',
          submittedAnswer: `PYTHON Submission (${passedTests}/5 tests passed)`,
          submittedCode:
            'def binary_search(arr, target):\n    lo, hi = 0, len(arr) - 1\n    while lo <= hi:\n        mid = lo + (hi - lo) // 2\n        if arr[mid] == target:\n            return mid\n        elif arr[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid - 1\n    return -1',
          language: 'python',
          scorePercent: codingPct,
          marksAwarded: Number(((codingPct / 100) * 10).toFixed(1)),
          maxMarks: 10,
          isCorrect: passedTests === 5,
          matchedPageReferences: [21],
          evidenceSufficiency: 'sufficient',
          feedbackSummary: `Sandbox verified ${passedTests}/5 test cases (${codingPct >= 80 ? 'all edge cases passed' : 'failed single-element edge case'}).`,
          reviewStatus: 'auto_graded',
        });
      }

      populatedCount += 1;
    }

    res.json({ populatedCount });
  } catch (error) {
    console.error('Seed sample results failed:', error);
    res.status(500).json({ error: 'Unable to populate sample student tests.' });
  }
});

app.get('/api/teacher/students/:studentId/twin', requireAuth, async (req: AuthRequest, res) => {
  try {
    const teacher = await requireTeacher(req, res);
    if (!teacher) return;

    const studentId = String(req.params.studentId);
    const teacherClasses = await db.select().from(classes).where(eq(classes.teacherId, teacher.id));
    const classIds = teacherClasses.map((c) => c.id);

    if (classIds.length === 0) {
      res.status(403).json({ error: 'Not authorized for this student.' });
      return;
    }

    const [enrolled] = await db
      .select()
      .from(classEnrollments)
      .where(
        and(
          inArray(classEnrollments.classId, classIds),
          eq(classEnrollments.studentId, studentId),
        ),
      );

    if (!enrolled) {
      res.status(403).json({ error: 'Student is not enrolled in your classes.' });
      return;
    }

    const [student] = await db.select().from(users).where(eq(users.id, studentId));
    const masteries = await db
      .select()
      .from(conceptMastery)
      .where(eq(conceptMastery.userId, studentId));
    const attempts = await db
      .select()
      .from(assessmentAttempts)
      .where(eq(assessmentAttempts.userId, studentId))
      .orderBy(desc(assessmentAttempts.createdAt));
    const responses = await db
      .select()
      .from(studentResponses)
      .where(eq(studentResponses.userId, studentId))
      .orderBy(desc(studentResponses.createdAt));

    const allConcepts = await db.select().from(concepts);
    const allSubjects = await db.select().from(subjects);
    const conceptById = new Map(allConcepts.map((c) => [c.id, c]));
    const subjectById = new Map(allSubjects.map((s) => [s.id, s]));

    const p2Subs = await db
      .select()
      .from(assessmentSubmissions)
      .where(eq(assessmentSubmissions.userId, studentId))
      .orderBy(desc(assessmentSubmissions.createdAt))
      .limit(25);
    const qIds = Array.from(new Set(p2Subs.map((s) => s.questionId)));
    const qRows =
      qIds.length > 0
        ? await db.select().from(generatedQuestions).where(inArray(generatedQuestions.id, qIds))
        : [];
    const qById = new Map(qRows.map((q) => [q.id, q]));

    res.json({
      student,
      masteries: masteries.map((m) => {
        const c = conceptById.get(m.conceptId);
        return {
          ...m,
          masteryPercent: Math.round(m.masteryScore * 100),
          conceptName: c?.conceptName ?? '',
          subjectCode: c ? (subjectById.get(c.subjectId)?.code ?? '') : '',
          rootCauseName: m.rootCauseConceptId
            ? (conceptById.get(m.rootCauseConceptId)?.conceptName ?? null)
            : null,
        };
      }),
      attempts: attempts.map((a) => ({
        ...a,
        subjectCode: subjectById.get(a.subjectId)?.code ?? '',
        subjectName: subjectById.get(a.subjectId)?.name ?? '',
      })),
      phase2Submissions: p2Subs.map((s) => ({
        id: s.id,
        submissionType: s.submissionType,
        dimension: s.dimension,
        questionPrompt: qById.get(s.questionId)?.prompt ?? 'Assessment Item',
        scorePercent: s.scorePercent,
        marksAwarded: s.marksAwarded,
        maxMarks: s.maxMarks,
        reviewStatus: s.reviewStatus,
        feedbackSummary: s.feedbackSummary,
        createdAt: s.createdAt,
      })),
      recentEvidence: responses.slice(0, 12).map((r) => ({
        ...r,
        conceptName: conceptById.get(r.conceptId)?.conceptName ?? '',
      })),
    });
  } catch (error) {
    console.error('Student twin lookup failed:', error);
    res.status(500).json({ error: 'Unable to fetch student diagnostic evidence.' });
  }
});

app.post('/api/teacher/assignments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const teacher = await requireTeacher(req, res);
    if (!teacher) return;

    const { classId, studentId, conceptId, resourceId, note } = req.body as {
      classId?: string;
      studentId?: string | null;
      conceptId?: string;
      resourceId?: string | null;
      note?: string;
    };

    if (!classId || !conceptId || !note?.trim()) {
      res.status(400).json({ error: 'Class, concept, and assignment note are required.' });
      return;
    }

    const [cls] = await db
      .select()
      .from(classes)
      .where(and(eq(classes.id, classId), eq(classes.teacherId, teacher.id)));

    if (!cls) {
      res.status(404).json({ error: 'Class not found or unauthorized.' });
      return;
    }

    // If studentId omitted, assign to all active students in the class
    if (!studentId) {
      const enrolled = await db
        .select()
        .from(classEnrollments)
        .where(eq(classEnrollments.classId, cls.id));
      const targets = enrolled
        .map((e) => e.studentId)
        .filter((id): id is string => Boolean(id));

      for (const targetStudentId of targets) {
        await db.insert(teacherAssignments).values({
          classId: cls.id,
          teacherId: teacher.id,
          studentId: targetStudentId,
          conceptId,
          resourceId: resourceId || null,
          note: note.trim(),
          status: 'assigned',
        });
      }
      res.json({ assignedCount: targets.length });
      return;
    }

    const [created] = await db
      .insert(teacherAssignments)
      .values({
        classId: cls.id,
        teacherId: teacher.id,
        studentId,
        conceptId,
        resourceId: resourceId || null,
        note: note.trim(),
        status: 'assigned',
      })
      .returning();

    res.json({ assignment: created });
  } catch (error) {
    console.error('Create assignment failed:', error);
    res.status(500).json({ error: 'Failed to assign learning resource.' });
  }
});

// ============================================================================
// PHASE 2 ROUTES: CAREER INTELLIGENCE, PDF RAG, THEORY RUBRIC & CODING SANDBOX
// ============================================================================

const uploadPdfMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

const userRateHits = new Map<string, number[]>();
const checkUserRateLimit = (userId: string, maxPerMinute = 25): boolean => {
  const now = Date.now();
  const windowStart = now - 60_000;
  const recent = (userRateHits.get(userId) ?? []).filter((ts) => ts > windowStart);
  if (recent.length >= maxPerMinute) return false;
  recent.push(now);
  userRateHits.set(userId, recent);
  return true;
};

const computeCareerDashboardForUser = async (userId: string) => {
  const [goal] = await db
    .select()
    .from(careerGoals)
    .where(and(eq(careerGoals.userId, userId), eq(careerGoals.isActive, true)))
    .orderBy(desc(careerGoals.createdAt))
    .limit(1);

  if (!goal) {
    return {
      activeGoal: null,
      sources: [],
      skills: [],
      readinessSummary: {
        skillReadinessScore: null,
        assessedSkillsCount: 0,
        totalSkillsCount: 0,
        confirmedByStudent: false,
        readinessDisclaimer:
          'Career Skill Readiness measures observable evidence across assessed job requirements—never hiring probability.',
      },
    };
  }

  const sources = await db
    .select()
    .from(jobSources)
    .where(and(eq(jobSources.goalId, goal.id), eq(jobSources.userId, userId)))
    .orderBy(desc(jobSources.retrievedAt));

  const skills = await db
    .select()
    .from(careerSkills)
    .where(and(eq(careerSkills.goalId, goal.id), eq(careerSkills.userId, userId)))
    .orderBy(desc(careerSkills.weight));

  const evRows = await db
    .select()
    .from(studentSkillEvidence)
    .where(eq(studentSkillEvidence.userId, userId));
  const evBySlug = new Map(evRows.map((e) => [e.skillSlug, e]));

  const allConcepts = await db.select().from(concepts);
  const conceptNameById = new Map(allConcepts.map((c) => [c.id, c.conceptName]));

  let weightedAchievementSum = 0;
  let totalAssessedWeight = 0;
  let assessedSkillsCount = 0;

  const enrichedSkills = skills.map((sk) => {
    const ev = evBySlug.get(sk.skillSlug);
    const metrics = compute1to4SkillMetrics(
      {
        conceptual: ev?.conceptualScore ?? null,
        theoretical: ev?.theoreticalScore ?? null,
        practical: ev?.practicalScore ?? null,
        real_world: ev?.realWorldScore ?? null,
      },
      sk.dimensionWeights,
    );

    const declaredInProfile = goal.currentSkills.some(
      (cs) =>
        cs.toLowerCase() === sk.skillName.toLowerCase() ||
        sk.skillName.toLowerCase().includes(cs.toLowerCase()),
    );

    const gap =
      metrics.demonstratedScore !== null
        ? Math.max(0, Math.round((sk.requiredMastery - metrics.demonstratedScore) * 10) / 10)
        : null;
    const priorityScore =
      gap !== null
        ? Math.round(gap * sk.weight * 10) / 10
        : Math.round(sk.requiredMastery * 0.75 * sk.weight * 10) / 10;

    if (metrics.demonstratedScore !== null) {
      assessedSkillsCount += 1;
      const ratio = Math.min(1, metrics.demonstratedScore / Math.max(1, sk.requiredMastery));
      weightedAchievementSum += ratio * 100 * sk.weight;
      totalAssessedWeight += sk.weight;
    }

    const src = sources.find((s) => s.id === sk.supportingSourceId);

    return {
      ...sk,
      linkedConceptName: sk.linkedConceptId ? (conceptNameById.get(sk.linkedConceptId) ?? null) : null,
      declaredInProfile,
      demonstratedScore: metrics.demonstratedScore,
      assessedDimensionsCount: metrics.assessedDimensionsCount,
      applicableDimensionsCount: metrics.applicableDimensionsCount,
      remainingDimensions: metrics.remainingDimensions,
      remainingLabels: metrics.remainingLabels,
      dimensionBreakdown: metrics.dimensionBreakdown,
      gap,
      priorityScore,
      sourceTitle: src?.sourceTitle ?? null,
      sourceUrl: src?.sourceUrl ?? null,
      retrievedAt: src?.retrievedAt ?? null,
    };
  });

  enrichedSkills.sort((a, b) => b.priorityScore - a.priorityScore);

  const skillReadinessScore =
    assessedSkillsCount > 0 && totalAssessedWeight > 0
      ? Math.round(weightedAchievementSum / totalAssessedWeight)
      : null;

  return {
    activeGoal: goal,
    sources,
    skills: enrichedSkills,
    readinessSummary: {
      skillReadinessScore,
      assessedSkillsCount,
      totalSkillsCount: enrichedSkills.length,
      confirmedByStudent: goal.confirmedByStudent,
      readinessDisclaimer:
        'Skill Readiness reflects verified assessment mastery relative to retrieved role requirements—not hiring probability.',
    },
  };
};

// 10. Career Intelligence APIs
app.get('/api/career/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureVtuCurriculumSeeded();
    const user = await resolveDbUser(req);
    const dashboard = await computeCareerDashboardForUser(user.id);
    res.json(dashboard);
  } catch (error) {
    console.error('Career dashboard failed:', error);
    res.status(500).json({ error: 'Unable to load Career Intelligence dashboard.' });
  }
});

app.get('/api/career/company-roles', requireAuth, async (req: AuthRequest, res) => {
  try {
    const company = String(req.query.company ?? '').trim();
    const role = String(req.query.role ?? '').trim() || undefined;
    if (!company) {
      res.status(400).json({ error: 'Company query parameter is required.' });
      return;
    }
    const result = await discoverCompanyRoles(company, role);
    res.json(result);
  } catch (error) {
    console.error('Company roles discovery failed:', error);
    res.status(500).json({ error: 'Unable to fetch company roles right now.' });
  }
});

app.get('/api/career/recommendations', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureVtuCurriculumSeeded();
    const user = await resolveDbUser(req);
    const recommendations = await buildAcademicCareerRecommendations(user.id);
    res.json(recommendations);
  } catch (error) {
    console.error('Career recommendations failed:', error);
    res.status(500).json({ error: 'Unable to compute academic career recommendations.' });
  }
});

app.post('/api/career/research', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureVtuCurriculumSeeded();
    const user = await resolveDbUser(req);
    if (!checkUserRateLimit(user.id, 15)) {
      res.status(429).json({ error: 'Too many research requests. Please wait a minute.' });
      return;
    }

    const {
      company,
      role,
      domain,
      semester,
      currentSkills,
      experienceLevel,
      careerDescription,
      manualJobDescription,
      manualSourceUrl,
    } = req.body as {
      company?: string;
      role?: string;
      domain?: string;
      semester?: number;
      currentSkills?: string[];
      experienceLevel?: string;
      careerDescription?: string;
      manualJobDescription?: string;
      manualSourceUrl?: string;
    };

    if (!company?.trim()) {
      res.status(400).json({ error: 'Target company name is required.' });
      return;
    }

    let resolvedRole = role?.trim() ?? '';
    let resolvedDomain = domain?.trim() ?? '';
    if (!resolvedRole) {
      const discovered = await discoverCompanyRoles(company.trim());
      resolvedRole = discovered.roles[0]?.title ?? 'Software Engineer';
      if (!resolvedDomain) {
        resolvedDomain = discovered.roles[0]?.domain ?? 'Software Engineering';
      }
    }
    if (!resolvedDomain) {
      resolvedDomain = 'Software Engineering';
    }

    const research = await searchAndRetrieveJobSources({
      company: company.trim(),
      role: resolvedRole,
      domain: resolvedDomain,
      manualJobDescription,
      manualSourceUrl,
    });

    if (research.requiresManualFallback || research.sources.length === 0) {
      res.status(200).json({
        requiresManualFallback: true,
        searchNote: research.searchNote,
      });
      return;
    }

    const extractedSkills = await extractAndNormalizeCareerSkills({
      company: company.trim(),
      role: resolvedRole,
      sources: research.sources,
    });

    if (extractedSkills.length === 0) {
      res.status(200).json({
        requiresManualFallback: true,
        searchNote:
          'Retrieved text did not list clear technical requirements. Please paste a detailed job description excerpt.',
      });
      return;
    }

    const persisted = await persistCareerGoalWithResearch({
      userId: user.id,
      company: company.trim(),
      role: resolvedRole,
      domain: resolvedDomain,
      semester: typeof semester === 'number' ? semester : user.semester,
      currentSkills: Array.isArray(currentSkills) ? currentSkills : [],
      experienceLevel: experienceLevel?.trim() || 'Beginner',
      careerDescription,
      sources: research.sources,
      extractedSkills,
    });

    const dashboard = await computeCareerDashboardForUser(user.id);
    res.json({
      requiresManualFallback: false,
      searchNote: research.searchNote,
      createdGoalId: persisted.goal.id,
      ...dashboard,
    });
  } catch (error) {
    console.error('Career research pipeline failed:', error);
    res.status(500).json({ error: 'Career job requirement extraction failed.' });
  }
});

app.post('/api/career/goals/:goalId/confirm', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveDbUser(req);
    const goalId = String(req.params.goalId);
    const { approvedSkillIds, customSkillNames } = req.body as {
      approvedSkillIds?: string[];
      customSkillNames?: string[];
    };

    const [goal] = await db
      .select()
      .from(careerGoals)
      .where(and(eq(careerGoals.id, goalId), eq(careerGoals.userId, user.id)));

    if (!goal) {
      res.status(404).json({ error: 'Career goal not found or unauthorized.' });
      return;
    }

    if (Array.isArray(approvedSkillIds)) {
      const existingSkills = await db
        .select()
        .from(careerSkills)
        .where(and(eq(careerSkills.goalId, goal.id), eq(careerSkills.userId, user.id)));

      for (const sk of existingSkills) {
        if (!approvedSkillIds.includes(sk.id)) {
          await db.delete(careerSkills).where(eq(careerSkills.id, sk.id));
        } else {
          await db
            .update(careerSkills)
            .set({ confirmedByStudent: true })
            .where(eq(careerSkills.id, sk.id));
        }
      }
    } else {
      await db
        .update(careerSkills)
        .set({ confirmedByStudent: true })
        .where(and(eq(careerSkills.goalId, goal.id), eq(careerSkills.userId, user.id)));
    }

    if (Array.isArray(customSkillNames) && customSkillNames.length > 0) {
      // Optional student-added custom skill from reviewed posting
      for (const rawName of customSkillNames.slice(0, 3)) {
        const clean = rawName.trim();
        if (!clean) continue;
        const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        await db
          .insert(careerSkills)
          .values({
            goalId: goal.id,
            userId: user.id,
            skillName: clean,
            skillSlug: slug,
            category: 'core_cs',
            classification: 'required',
            requiredMastery: 75,
            weight: 1.0,
            dimensionWeights: {
              conceptual: { applicable: true, weight: 0.3 },
              theoretical: { applicable: true, weight: 0.3 },
              practical: { applicable: true, weight: 0.25 },
              real_world: { applicable: true, weight: 0.15 },
            },
            supportingExcerpt: 'Confirmed manually by student during requirement review.',
            confirmedByStudent: true,
          })
          .onConflictDoNothing();
      }
    }

    await db
      .update(careerGoals)
      .set({ confirmedByStudent: true, confirmedAt: new Date(), updatedAt: new Date() })
      .where(eq(careerGoals.id, goal.id));

    const dashboard = await computeCareerDashboardForUser(user.id);
    res.json(dashboard);
  } catch (error) {
    console.error('Goal confirmation failed:', error);
    res.status(500).json({ error: 'Unable to confirm career requirements.' });
  }
});

// 11. PDF RAG Study Materials APIs
app.get('/api/materials', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveDbUser(req);
    const docs = await db
      .select()
      .from(uploadedDocuments)
      .where(eq(uploadedDocuments.userId, user.id))
      .orderBy(desc(uploadedDocuments.createdAt));
    res.json({ documents: docs });
  } catch (error) {
    console.error('Failed to list study materials:', error);
    res.status(500).json({ error: 'Unable to load study materials.' });
  }
});

app.get('/api/materials/:docId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveDbUser(req);
    const docId = String(req.params.docId);
    const [doc] = await db.select().from(uploadedDocuments).where(eq(uploadedDocuments.id, docId));

    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const isOwner = doc.userId === user.id;
    let isAuthorizedTeacher = false;
    if (!isOwner && doc.sharedWithTeacher && (user.role === 'teacher' || user.role === 'admin')) {
      const teacherClasses = await db.select().from(classes).where(eq(classes.teacherId, user.id));
      const classIds = teacherClasses.map((c) => c.id);
      if (classIds.length > 0) {
        const [enrolled] = await db
          .select()
          .from(classEnrollments)
          .where(
            and(
              inArray(classEnrollments.classId, classIds),
              eq(classEnrollments.studentId, doc.userId),
            ),
          );
        isAuthorizedTeacher = Boolean(enrolled);
      }
    }

    if (!isOwner && !isAuthorizedTeacher) {
      res.status(403).json({ error: 'You are not authorized to access this study material.' });
      return;
    }

    const chunks = await db
      .select({
        id: documentChunks.id,
        pageNumber: documentChunks.pageNumber,
        sectionHeading: documentChunks.sectionHeading,
        chunkIndex: documentChunks.chunkIndex,
        content: documentChunks.content,
      })
      .from(documentChunks)
      .where(eq(documentChunks.documentId, doc.id))
      .orderBy(asc(documentChunks.chunkIndex));

    res.json({ document: doc, chunks });
  } catch (error) {
    console.error('Failed to inspect study material:', error);
    res.status(500).json({ error: 'Unable to load document chunks.' });
  }
});

app.post(
  '/api/materials/upload',
  requireAuth,
  uploadPdfMiddleware.single('file'),
  async (req: AuthRequest, res) => {
    try {
      const user = await resolveDbUser(req);
      if (!checkUserRateLimit(user.id, 10)) {
        res.status(429).json({ error: 'Upload rate limit reached. Please try again shortly.' });
        return;
      }

      if (!req.file) {
        res.status(400).json({ error: 'Please select a PDF file to upload.' });
        return;
      }

      const { title, subjectTag, careerGoalId, conceptId, sharedWithTeacher } = req.body as {
        title?: string;
        subjectTag?: string;
        careerGoalId?: string;
        conceptId?: string;
        sharedWithTeacher?: string | boolean;
      };

      const doc = await ingestStudentPdf({
        userId: user.id,
        title: title?.trim() || req.file.originalname.replace(/\.pdf$/i, ''),
        filename: req.file.originalname,
        buffer: req.file.buffer,
        subjectTag,
        careerGoalId: careerGoalId || null,
        conceptId: conceptId || null,
        sharedWithTeacher: sharedWithTeacher === 'true' || sharedWithTeacher === true,
      });

      res.json({ document: doc });
    } catch (error) {
      console.error('PDF ingestion failed:', error);
      res.status(400).json({
        error: error instanceof Error ? error.message : 'PDF upload and indexing failed.',
      });
    }
  },
);

app.patch('/api/materials/:docId/share', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveDbUser(req);
    const docId = String(req.params.docId);
    const { sharedWithTeacher } = req.body as { sharedWithTeacher?: boolean };

    const [updated] = await db
      .update(uploadedDocuments)
      .set({ sharedWithTeacher: Boolean(sharedWithTeacher) })
      .where(and(eq(uploadedDocuments.id, docId), eq(uploadedDocuments.userId, user.id)))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Document not found or unauthorized.' });
      return;
    }

    res.json({ document: updated });
  } catch (error) {
    console.error('Update share status failed:', error);
    res.status(500).json({ error: 'Unable to update sharing permission.' });
  }
});

app.delete('/api/materials/:docId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveDbUser(req);
    const docId = String(req.params.docId);
    const [deleted] = await db
      .delete(uploadedDocuments)
      .where(and(eq(uploadedDocuments.id, docId), eq(uploadedDocuments.userId, user.id)))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: 'Document not found or unauthorized.' });
      return;
    }

    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('Delete document failed:', error);
    res.status(500).json({ error: 'Unable to delete document.' });
  }
});

app.post('/api/materials/:docId/ask', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveDbUser(req);
    const docId = String(req.params.docId);
    const { question, mode } = req.body as { question?: string; mode?: 'strict' | 'explanation' };

    if (!question?.trim()) {
      res.status(400).json({ error: 'Please enter a study question.' });
      return;
    }

    const [doc] = await db
      .select()
      .from(uploadedDocuments)
      .where(and(eq(uploadedDocuments.id, docId), eq(uploadedDocuments.userId, user.id)));

    if (!doc) {
      res.status(404).json({ error: 'Document not found or unauthorized.' });
      return;
    }

    const chunks = await retrieveTopDocumentChunks({
      documentId: doc.id,
      ownerUserId: user.id,
      query: question.trim(),
      limit: 5,
    });

    const response = await askPdfStudyAssistant({
      documentTitle: doc.title,
      mode: mode === 'strict' ? 'strict' : 'explanation',
      question: question.trim(),
      chunks,
    });

    res.json({
      ...response,
      retrievedChunks: chunks.map((c) => ({
        id: c.id,
        pageNumber: c.pageNumber,
        sectionHeading: c.sectionHeading,
        excerpt: c.content.slice(0, 220),
        similarity: c.similarity,
      })),
    });
  } catch (error) {
    console.error('PDF assistant query failed:', error);
    res.status(500).json({ error: 'Unable to query document excerpts.' });
  }
});

// 12. Advanced Assessment Generator, Theory Evaluator, Challenges & Coding Sandbox
app.get('/api/sandbox/capability', requireAuth, async (_req, res) => {
  const cap = await probeSandboxCapability();
  res.json(cap);
});

app.post('/api/assessments/generate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveDbUser(req);
    if (!checkUserRateLimit(user.id, 20)) {
      res.status(429).json({ error: 'Generation limit reached. Please try again in a moment.' });
      return;
    }

    const { documentId, careerSkillId, conceptId, topicQuery, formats, dimension, count } =
      req.body as {
        documentId?: string | null;
        careerSkillId?: string | null;
        conceptId?: string | null;
        topicQuery?: string;
        formats?: QuestionFormat[];
        dimension?: AssessmentDimension;
        count?: number;
      };

    const generated = await generateGroundedQuestions({
      userId: user.id,
      documentId: documentId || null,
      careerSkillId: careerSkillId || null,
      conceptId: conceptId || null,
      topicQuery,
      formats: Array.isArray(formats) ? formats : ['mcq'],
      dimension: dimension || 'conceptual',
      count: count || 3,
    });

    res.json({ questions: generated });
  } catch (error) {
    console.error('Question generation failed:', error);
    res.status(400).json({
      error: error instanceof Error ? error.message : 'Unable to generate questions.',
    });
  }
});

app.get('/api/assessments/generated', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveDbUser(req);
    const qs = await db
      .select()
      .from(generatedQuestions)
      .where(eq(generatedQuestions.userId, user.id))
      .orderBy(desc(generatedQuestions.createdAt))
      .limit(30);

    const subs = await db
      .select()
      .from(assessmentSubmissions)
      .where(eq(assessmentSubmissions.userId, user.id))
      .orderBy(desc(assessmentSubmissions.createdAt))
      .limit(30);

    res.json({
      questions: qs.map((q) => ({
        id: q.id,
        sourceType: q.sourceType,
        documentId: q.documentId,
        careerSkillId: q.careerSkillId,
        conceptId: q.conceptId,
        questionFormat: q.questionFormat,
        dimension: q.dimension,
        marks: q.marks,
        difficulty: q.difficulty,
        prompt: q.prompt,
        options: q.options,
        pageReferences: q.pageReferences,
        rubric: q.rubric,
        codingSpec: q.codingSpec
          ? {
              ...q.codingSpec,
              testCases: q.codingSpec.testCases.map((tc) => ({
                ...tc,
                input: tc.isHidden ? '[Hidden Test Case]' : tc.input,
                expectedOutput: tc.isHidden ? '[Hidden]' : tc.expectedOutput,
              })),
            }
          : null,
        createdAt: q.createdAt,
      })),
      submissions: subs,
    });
  } catch (error) {
    console.error('Failed to load generated assessments:', error);
    res.status(500).json({ error: 'Unable to load generated assessments.' });
  }
});

app.post('/api/assessments/generated/:questionId/submit', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveDbUser(req);
    const questionId = String(req.params.questionId);
    const { answer } = req.body as { answer?: string };

    if (!answer?.trim()) {
      res.status(400).json({ error: 'Answer cannot be empty.' });
      return;
    }

    const [q] = await db
      .select()
      .from(generatedQuestions)
      .where(and(eq(generatedQuestions.id, questionId), eq(generatedQuestions.userId, user.id)));

    if (!q) {
      res.status(404).json({ error: 'Question not found or unauthorized.' });
      return;
    }

    const cleanAnswer = answer.trim();
    const isTheory = ['short_answer', 'theory_5m', 'theory_8m'].includes(q.questionFormat);

    if (isTheory) {
      const rubric =
        q.rubric && q.rubric.length > 0
          ? q.rubric
          : [
              {
                id: 'c1',
                criterion: 'Technical Accuracy & Clarity',
                maxMarks: q.marks,
                expectedKeywords: ['definition', 'step', 'complexity', 'example'],
                pageReferences: q.pageReferences,
              },
            ];

      const evalRes = await evaluateTheoryAnswer({
        userId: user.id,
        questionPrompt: q.prompt,
        maxMarks: q.marks,
        rubric,
        pageReferences: q.pageReferences,
        documentId: q.documentId,
        studentAnswer: cleanAnswer,
      });

      const [submission] = await db
        .insert(assessmentSubmissions)
        .values({
          userId: user.id,
          questionId: q.id,
          documentId: q.documentId,
          careerSkillId: q.careerSkillId,
          conceptId: q.conceptId,
          submissionType: q.questionFormat,
          dimension: q.dimension,
          submittedAnswer: cleanAnswer,
          scorePercent: evalRes.scorePercent,
          marksAwarded: evalRes.marksAwarded,
          maxMarks: evalRes.maxMarks,
          isCorrect: evalRes.scorePercent >= 60,
          criterionBreakdown: evalRes.criterionBreakdown,
          matchedPageReferences: evalRes.matchedPageReferences,
          evidenceSufficiency: evalRes.evidenceSufficiency,
          feedbackSummary: evalRes.feedbackSummary,
          reviewStatus: evalRes.reviewStatus,
        })
        .returning();

      // Do NOT update mastery when insufficient source evidence requires manual review
      if (evalRes.reviewStatus === 'auto_graded') {
        await recordAssessmentSkillEvidence({
          userId: user.id,
          careerSkillId: q.careerSkillId,
          conceptId: q.conceptId,
          dimension: q.dimension as AssessmentDimension,
          scorePercent: evalRes.scorePercent,
        });
      }

      res.json({ submission });
      return;
    }

    // Objective check (MCQ / True-False / Fill-in-the-Blank)
    const expected = (q.correctAnswer ?? '').trim().toLowerCase();
    const isCorrect =
      q.questionFormat === 'fill_blank'
        ? expected.length > 0 && cleanAnswer.toLowerCase().includes(expected)
        : cleanAnswer.toLowerCase() === expected;

    const scorePercent = isCorrect ? 100 : 0;
    const [submission] = await db
      .insert(assessmentSubmissions)
      .values({
        userId: user.id,
        questionId: q.id,
        documentId: q.documentId,
        careerSkillId: q.careerSkillId,
        conceptId: q.conceptId,
        submissionType: q.questionFormat,
        dimension: q.dimension,
        submittedAnswer: cleanAnswer,
        scorePercent,
        marksAwarded: isCorrect ? q.marks : 0,
        maxMarks: q.marks,
        isCorrect,
        matchedPageReferences: q.pageReferences,
        evidenceSufficiency: 'sufficient',
        feedbackSummary: isCorrect
          ? `Correct! ${q.explanation}`
          : `Expected "${q.correctAnswer}". ${q.explanation}`,
        reviewStatus: 'auto_graded',
      })
      .returning();

    await recordAssessmentSkillEvidence({
      userId: user.id,
      careerSkillId: q.careerSkillId,
      conceptId: q.conceptId,
      dimension: q.dimension as AssessmentDimension,
      scorePercent,
    });

    res.json({ submission });
  } catch (error) {
    console.error('Assessment submission error:', error);
    res.status(500).json({ error: 'Unable to evaluate submission.' });
  }
});

app.post('/api/assessments/coding/:questionId/run', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await resolveDbUser(req);
    if (!checkUserRateLimit(user.id, 15)) {
      res.status(429).json({ error: 'Code execution rate limit reached. Please wait a minute.' });
      return;
    }

    const questionId = String(req.params.questionId);
    const { language, code, mode } = req.body as {
      language?: 'c' | 'python';
      code?: string;
      mode?: 'sample' | 'submit';
    };

    if (!code?.trim() || (language !== 'c' && language !== 'python')) {
      res.status(400).json({ error: 'Valid language (c or python) and code are required.' });
      return;
    }

    const [q] = await db
      .select()
      .from(generatedQuestions)
      .where(and(eq(generatedQuestions.id, questionId), eq(generatedQuestions.userId, user.id)));

    if (!q || !q.codingSpec) {
      res.status(404).json({ error: 'Coding problem not found or unauthorized.' });
      return;
    }

    const isSubmit = mode === 'submit';
    const execResult = await executeCodingAssessment({
      language,
      code,
      prompt: q.prompt,
      testCases: q.codingSpec.testCases,
      timeLimitSeconds: q.codingSpec.timeLimitSeconds,
      memoryLimitMb: q.codingSpec.memoryLimitMb,
      includeHidden: isSubmit,
    });

    if (!isSubmit) {
      res.json({ execution: execResult, submission: null });
      return;
    }

    const scorePercent =
      execResult.totalCount > 0
        ? Math.round((execResult.passedCount / execResult.totalCount) * 100)
        : 0;
    const marksAwarded = Number(((scorePercent / 100) * q.marks).toFixed(1));

    const [submission] = await db
      .insert(assessmentSubmissions)
      .values({
        userId: user.id,
        questionId: q.id,
        documentId: q.documentId,
        careerSkillId: q.careerSkillId,
        conceptId: q.conceptId,
        submissionType: 'coding',
        dimension: 'practical',
        submittedAnswer: `${language.toUpperCase()} Submission (${execResult.passedCount}/${execResult.totalCount} tests passed)`,
        submittedCode: code,
        language,
        scorePercent,
        marksAwarded,
        maxMarks: q.marks,
        isCorrect: execResult.compiled && execResult.passedCount === execResult.totalCount,
        matchedPageReferences: q.pageReferences,
        evidenceSufficiency: 'sufficient',
        feedbackSummary:
          execResult.aiExplanation ||
          `Executed in ${execResult.runtimeMs}ms: ${execResult.passedCount}/${execResult.totalCount} tests passed.`,
        reviewStatus: 'auto_graded',
        sandboxResult: execResult,
      })
      .returning();

    await recordAssessmentSkillEvidence({
      userId: user.id,
      careerSkillId: q.careerSkillId,
      conceptId: q.conceptId,
      dimension: 'practical',
      scorePercent,
    });

    res.json({ execution: execResult, submission });
  } catch (error) {
    console.error('Coding sandbox execution failed:', error);
    res.status(500).json({ error: 'Coding sandbox execution error.' });
  }
});

app.post(
  '/api/assessments/submissions/:submissionId/challenge',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      const user = await resolveDbUser(req);
      const submissionId = String(req.params.submissionId);
      const { reason } = req.body as { reason?: string };

      if (!reason?.trim() || reason.trim().length < 8) {
        res.status(400).json({ error: 'Please explain why you are challenging this grade.' });
        return;
      }

      const updated = await challengeTheorySubmission({
        submissionId,
        userId: user.id,
        reason,
      });

      res.json({ submission: updated });
    } catch (error) {
      console.error('Challenge submission failed:', error);
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Unable to submit grade challenge.',
      });
    }
  },
);

app.get('/api/assessments/calibration-test', requireAuth, async (_req, res) => {
  try {
    const suite = await runTheoryCalibrationSuite();
    res.json(suite);
  } catch (error) {
    console.error('Calibration suite error:', error);
    res.status(500).json({ error: 'Unable to run calibration tests.' });
  }
});

// 13. Unified Roadmap & Student Overview
app.get('/api/roadmap', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureVtuCurriculumSeeded();
    const user = await resolveDbUser(req);
    const roadmap = await buildUnifiedRoadmap(user.id);
    res.json(roadmap);
  } catch (error) {
    console.error('Failed to build unified roadmap:', error);
    res.status(500).json({ error: 'Unable to load learning roadmap.' });
  }
});

app.get('/api/overview', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureVtuCurriculumSeeded();
    const user = await resolveDbUser(req);

    const masteryRows = await db
      .select()
      .from(conceptMastery)
      .where(eq(conceptMastery.userId, user.id));
    const avgAcademicMastery =
      masteryRows.length > 0
        ? Math.round(
            (masteryRows.reduce((s, m) => s + m.masteryScore, 0) / masteryRows.length) * 100,
          )
        : null;
    const openAcademicGaps = masteryRows.filter((m) => m.status === 'gap_detected').length;

    const career = await computeCareerDashboardForUser(user.id);
    const docs = await db
      .select({ id: uploadedDocuments.id, title: uploadedDocuments.title, pageCount: uploadedDocuments.pageCount })
      .from(uploadedDocuments)
      .where(eq(uploadedDocuments.userId, user.id))
      .orderBy(desc(uploadedDocuments.createdAt))
      .limit(5);

    const recentSubs = await db
      .select()
      .from(assessmentSubmissions)
      .where(eq(assessmentSubmissions.userId, user.id))
      .orderBy(desc(assessmentSubmissions.createdAt))
      .limit(6);

    const roadmap = await buildUnifiedRoadmap(user.id);

    res.json({
      academicSummary: {
        assessedConcepts: masteryRows.length,
        avgAcademicMastery,
        openAcademicGaps,
      },
      careerSummary: {
        activeGoal: career.activeGoal,
        readinessSummary: career.readinessSummary,
        topGaps: career.skills.slice(0, 4),
      },
      studyMaterials: docs,
      recentSubmissions: recentSubs,
      nextSteps: roadmap.steps.slice(0, 4),
    });
  } catch (error) {
    console.error('Overview load failed:', error);
    res.status(500).json({ error: 'Unable to load student overview.' });
  }
});

// 14. Teacher Phase 2 Extensions (Authorized Shared Docs, Challenge Queue, Readiness Insights)
app.get('/api/teacher/phase2-insights', requireAuth, async (req: AuthRequest, res) => {
  try {
    const teacher = await requireTeacher(req, res);
    if (!teacher) return;

    const teacherClasses = await db
      .select()
      .from(classes)
      .where(eq(classes.teacherId, teacher.id));
    const classIds = teacherClasses.map((c) => c.id);

    const enrollments =
      classIds.length > 0
        ? await db
            .select()
            .from(classEnrollments)
            .where(inArray(classEnrollments.classId, classIds))
        : [];

    const studentIds = Array.from(
      new Set(enrollments.map((e) => e.studentId).filter((id): id is string => Boolean(id))),
    );

    if (studentIds.length === 0) {
      res.json({
        sharedDocuments: [],
        reviewQueue: [],
        recentSubmissions: [],
        careerReadinessCohort: [],
      });
      return;
    }

    const studentUsers = await db.select().from(users).where(inArray(users.id, studentIds));
    const studentById = new Map(studentUsers.map((u) => [u.id, u]));

    // Only fetch student PDFs where student explicitly enabled sharedWithTeacher = true
    const sharedDocuments = await db
      .select()
      .from(uploadedDocuments)
      .where(
        and(
          inArray(uploadedDocuments.userId, studentIds),
          eq(uploadedDocuments.sharedWithTeacher, true),
        ),
      )
      .orderBy(desc(uploadedDocuments.createdAt));

    const allSubs = await db
      .select()
      .from(assessmentSubmissions)
      .where(inArray(assessmentSubmissions.userId, studentIds))
      .orderBy(desc(assessmentSubmissions.createdAt))
      .limit(50);

    const qIds = Array.from(new Set(allSubs.map((s) => s.questionId)));
    const qRows =
      qIds.length > 0
        ? await db.select().from(generatedQuestions).where(inArray(generatedQuestions.id, qIds))
        : [];
    const qById = new Map(qRows.map((q) => [q.id, q]));

    const enrichedSubs = allSubs.map((s) => ({
      ...s,
      studentName: studentById.get(s.userId)?.name ?? 'Student',
      studentUsn: studentById.get(s.userId)?.usn ?? null,
      questionPrompt: qById.get(s.questionId)?.prompt ?? 'Assessment Item',
    }));

    const reviewQueue = enrichedSubs.filter(
      (s) => s.reviewStatus === 'challenged' || s.reviewStatus === 'requires_manual_review',
    );

    const activeGoals = await db
      .select()
      .from(careerGoals)
      .where(and(inArray(careerGoals.userId, studentIds), eq(careerGoals.isActive, true)));

    const careerReadinessCohort = await Promise.all(
      activeGoals.map(async (g) => {
        const dash = await computeCareerDashboardForUser(g.userId);
        return {
          studentId: g.userId,
          studentName: studentById.get(g.userId)?.name ?? 'Student',
          usn: studentById.get(g.userId)?.usn ?? null,
          company: g.company,
          role: g.role,
          readinessScore: dash.readinessSummary.skillReadinessScore,
          assessedSkillsCount: dash.readinessSummary.assessedSkillsCount,
          totalSkillsCount: dash.readinessSummary.totalSkillsCount,
        };
      }),
    );

    res.json({
      sharedDocuments: sharedDocuments.map((d) => ({
        ...d,
        studentName: studentById.get(d.userId)?.name ?? 'Student',
      })),
      reviewQueue,
      recentSubmissions: enrichedSubs.slice(0, 20),
      careerReadinessCohort,
    });
  } catch (error) {
    console.error('Teacher Phase 2 insights failed:', error);
    res.status(500).json({ error: 'Unable to load Phase 2 cohort insights.' });
  }
});

app.post('/api/teacher/submissions/:submissionId/review', requireAuth, async (req: AuthRequest, res) => {
  try {
    const teacher = await requireTeacher(req, res);
    if (!teacher) return;

    const submissionId = String(req.params.submissionId);
    const { overrideMarks, teacherFeedback } = req.body as {
      overrideMarks?: number;
      teacherFeedback?: string;
    };

    const [sub] = await db
      .select()
      .from(assessmentSubmissions)
      .where(eq(assessmentSubmissions.id, submissionId));

    if (!sub) {
      res.status(404).json({ error: 'Submission not found.' });
      return;
    }

    // Verify teacher actually teaches this student
    const teacherClasses = await db.select().from(classes).where(eq(classes.teacherId, teacher.id));
    const classIds = teacherClasses.map((c) => c.id);
    const [enrolled] =
      classIds.length > 0
        ? await db
            .select()
            .from(classEnrollments)
            .where(
              and(
                inArray(classEnrollments.classId, classIds),
                eq(classEnrollments.studentId, sub.userId),
              ),
            )
        : [];

    if (!enrolled) {
      res.status(403).json({ error: 'Not authorized to grade this student submission.' });
      return;
    }

    const awarded =
      typeof overrideMarks === 'number'
        ? Math.max(0, Math.min(sub.maxMarks, overrideMarks))
        : sub.marksAwarded;
    const nextPercent = Math.round((awarded / Math.max(1, sub.maxMarks)) * 100);

    const [updated] = await db
      .update(assessmentSubmissions)
      .set({
        marksAwarded: awarded,
        scorePercent: nextPercent,
        isCorrect: nextPercent >= 60,
        teacherOverrideScore: awarded,
        teacherFeedback: teacherFeedback?.trim() || 'Reviewed by instructor.',
        reviewedByTeacherId: teacher.id,
        reviewStatus: 'teacher_reviewed',
        updatedAt: new Date(),
      })
      .where(eq(assessmentSubmissions.id, sub.id))
      .returning();

    await recordAssessmentSkillEvidence({
      userId: sub.userId,
      careerSkillId: sub.careerSkillId,
      conceptId: sub.conceptId,
      dimension: sub.dimension as AssessmentDimension,
      scorePercent: nextPercent,
    });

    res.json({ submission: updated });
  } catch (error) {
    console.error('Teacher submission override failed:', error);
    res.status(500).json({ error: 'Unable to save instructor review.' });
  }
});

// Vite Dev Middleware or Static Production Build
const startServer = async () => {
  const port = Number(process.env['PORT']) || 3000;

  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`EDUVERSE server listening on http://0.0.0.0:${port}`);
  });
};

startServer();
