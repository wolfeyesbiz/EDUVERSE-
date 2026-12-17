import { eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  assessmentAttempts,
  conceptMastery,
  concepts,
  prerequisites,
  questions,
  remediationSteps,
  studentResponses,
  type DiagnosticSummary,
} from '../db/schema.ts';

export interface AnswerSubmission {
  questionId: string;
  selectedOptionId: string;
  responseTimeSeconds: number;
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

/**
 * Deterministic Learning Gap & Knowledge Tracing Engine.
 * Operates completely independently of any LLM API.
 */
export async function evaluateAndUpdateLearningTwin(params: {
  userId: string;
  subjectId: string;
  attemptType: 'diagnostic' | 'reassessment';
  answers: AnswerSubmission[];
}): Promise<EvaluatedAssessmentResult> {
  const { userId, subjectId, attemptType, answers } = params;

  if (answers.length === 0) {
    throw new Error('At least one answer must be submitted.');
  }

  const questionIds = answers.map((a) => a.questionId);
  const questionRows = await db
    .select()
    .from(questions)
    .where(inArray(questions.id, questionIds));

  const questionMap = new Map(questionRows.map((q) => [q.id, q]));

  // Load all concepts & prerequisites for full cross-semester DAG tracing
  const allConcepts = await db.select().from(concepts);
  const conceptById = new Map(allConcepts.map((c) => [c.id, c]));
  const conceptBySlug = new Map(allConcepts.map((c) => [c.slug, c]));

  const allPrereqs = await db.select().from(prerequisites);
  // Map conceptId -> direct prerequisite IDs
  const prereqsByConcept = new Map<string, string[]>();
  for (const edge of allPrereqs) {
    const list = prereqsByConcept.get(edge.conceptId) ?? [];
    list.push(edge.prerequisiteConceptId);
    prereqsByConcept.set(edge.conceptId, list);
  }

  // Load student's existing mastery state
  const existingMasteryRows = await db
    .select()
    .from(conceptMastery)
    .where(eq(conceptMastery.userId, userId));
  const masteryByConcept = new Map(existingMasteryRows.map((m) => [m.conceptId, m]));

  // Score responses and collect per-concept stats + misconception patterns
  let correctCount = 0;
  let totalDuration = 0;

  const conceptStats = new Map<
    string,
    {
      correct: number;
      total: number;
      avgTime: number;
      misconceptionTags: string[];
      explicitRootSlug: string | null;
      misconceptionSummaries: string[];
    }
  >();

  const patternCounter = new Map<string, { count: number; description: string }>();
  const questionFeedback: EvaluatedAssessmentResult['questionFeedback'] = [];

  for (const ans of answers) {
    const q = questionMap.get(ans.questionId);
    if (!q) continue;

    const selectedOpt = q.options.find((o) => o.id === ans.selectedOptionId);
    const correctOpt = q.options.find((o) => o.isCorrect);
    const isCorrect = Boolean(selectedOpt?.isCorrect);
    const duration = Math.max(1, Math.min(600, Math.round(ans.responseTimeSeconds || 15)));
    totalDuration += duration;

    if (isCorrect) correctCount += 1;

    const stats = conceptStats.get(q.conceptId) ?? {
      correct: 0,
      total: 0,
      avgTime: 0,
      misconceptionTags: [],
      explicitRootSlug: null,
      misconceptionSummaries: [],
    };
    stats.total += 1;
    if (isCorrect) stats.correct += 1;
    stats.avgTime = (stats.avgTime * (stats.total - 1) + duration) / stats.total;

    if (!isCorrect && selectedOpt?.misconceptionTag) {
      stats.misconceptionTags.push(selectedOpt.misconceptionTag);
      const summary =
        selectedOpt.misconceptionSummary ??
        `Recurring difficulty in ${conceptById.get(q.conceptId)?.conceptName ?? 'concept'}.`;
      stats.misconceptionSummaries.push(summary);

      const existingPat = patternCounter.get(selectedOpt.misconceptionTag) ?? {
        count: 0,
        description: summary,
      };
      existingPat.count += 1;
      patternCounter.set(selectedOpt.misconceptionTag, existingPat);
    }

    if (!isCorrect && selectedOpt?.rootPrerequisiteSlug) {
      stats.explicitRootSlug = selectedOpt.rootPrerequisiteSlug;
    }

    conceptStats.set(q.conceptId, stats);

    questionFeedback.push({
      questionId: q.id,
      conceptId: q.conceptId,
      conceptName: conceptById.get(q.conceptId)?.conceptName ?? 'Concept',
      isCorrect,
      selectedOptionId: ans.selectedOptionId,
      correctOptionId: correctOpt?.id ?? '',
      explanation: q.explanation,
      misconceptionTag: isCorrect ? null : (selectedOpt?.misconceptionTag ?? null),
      misconceptionSummary: isCorrect ? null : (selectedOpt?.misconceptionSummary ?? null),
    });
  }

  const totalCount = questionFeedback.length;
  const scorePercent = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

  // Deterministic knowledge tracing update for each assessed concept
  const updatedMasteryScores = new Map<string, number>();
  for (const [cid, m] of masteryByConcept.entries()) {
    updatedMasteryScores.set(cid, m.masteryScore);
  }

  let baselineSum = 0;
  let newSum = 0;
  let comparedConcepts = 0;

  for (const [cid, stats] of conceptStats.entries()) {
    const rawAccuracy = stats.correct / stats.total;
    // Slight efficiency bonus for crisp understanding (< 45s) when accurate
    const timeBonus = rawAccuracy >= 0.8 && stats.avgTime <= 45 ? 0.05 : 0;
    const evidenceScore = Math.min(1, rawAccuracy + timeBonus);

    const prev = masteryByConcept.get(cid);
    const prevScore = prev ? prev.masteryScore : 0.35;
    baselineSum += prev?.baselineScore || prevScore;
    comparedConcepts += 1;

    // Bayesian-inspired exponential recency update:
    // Reassessments have stronger weight on updated mastery when evidence improves
    const alpha = attemptType === 'reassessment' ? 0.72 : prev ? 0.65 : 0.85;
    const newScore = prev
      ? Math.max(0.05, Math.min(1, prevScore * (1 - alpha) + evidenceScore * alpha))
      : Math.max(0.05, Math.min(1, evidenceScore));

    updatedMasteryScores.set(cid, newScore);
    newSum += newScore;
  }

  const masteryDelta =
    comparedConcepts > 0 ? Math.round(((newSum - baselineSum) / comparedConcepts) * 100) : 0;

  // Backward BFS through prerequisite DAG to isolate root-cause missing foundations
  const findRootCausePrerequisite = (
    targetConceptId: string,
    explicitSlug: string | null,
  ): { rootId: string | null; reason: string } => {
    if (explicitSlug) {
      const explicitPrereq = conceptBySlug.get(explicitSlug);
      if (explicitPrereq) {
        const prereqMastery = updatedMasteryScores.get(explicitPrereq.id);
        if (prereqMastery === undefined || prereqMastery < 0.75) {
          return {
            rootId: explicitPrereq.id,
            reason: `Answer pattern indicates a missing prerequisite in "${explicitPrereq.conceptName}".`,
          };
        }
      }
    }

    const visited = new Set<string>([targetConceptId]);
    const queue: string[] = [...(prereqsByConcept.get(targetConceptId) ?? [])];
    let deepestWeakPrereq: string | null = null;

    while (queue.length > 0) {
      const prereqId = queue.shift()!;
      if (visited.has(prereqId)) continue;
      visited.add(prereqId);

      const score = updatedMasteryScores.get(prereqId);
      // Either assessed weak (< 0.70) or unassessed upstream foundation when direct concept failed
      if (score !== undefined && score < 0.7) {
        deepestWeakPrereq = prereqId;
      }

      const upstream = prereqsByConcept.get(prereqId) ?? [];
      for (const u of upstream) {
        if (!visited.has(u)) queue.push(u);
      }
    }

    if (deepestWeakPrereq) {
      const prereqName = conceptById.get(deepestWeakPrereq)?.conceptName ?? 'foundational topic';
      return {
        rootId: deepestWeakPrereq,
        reason: `Root-cause trace linked difficulty to upstream prerequisite "${prereqName}".`,
      };
    }

    const directPrereqs = prereqsByConcept.get(targetConceptId) ?? [];
    if (directPrereqs.length > 0) {
      const firstUnassessed = directPrereqs.find((id) => updatedMasteryScores.get(id) === undefined);
      if (firstUnassessed) {
        const prereqName = conceptById.get(firstUnassessed)?.conceptName ?? 'prerequisite';
        return {
          rootId: firstUnassessed,
          reason: `Recommended reinforcing prerequisite "${prereqName}" before re-attempting.`,
        };
      }
    }

    return {
      rootId: null,
      reason: 'Direct conceptual gap identified from assessment response evidence.',
    };
  };

  const weakConcepts: EvaluatedAssessmentResult['weakConcepts'] = [];
  const rootCauseSet = new Set<string>();

  // Transactional persistence
  const attemptRecord = await db.transaction(async (tx) => {
    const weakConceptIds: string[] = [];

    for (const [cid, stats] of conceptStats.entries()) {
      const score = updatedMasteryScores.get(cid) ?? 0;
      const status =
        score >= 0.78 ? 'mastered' : score >= 0.55 ? 'developing' : 'gap_detected';

      const prev = masteryByConcept.get(cid);
      const mergedPatterns = Array.from(
        new Set([...(prev?.misconceptionPatterns ?? []), ...stats.misconceptionTags]),
      );

      let rootCauseConceptId: string | null = null;
      let gapReason: string | null = null;

      if (status !== 'mastered') {
        const trace = findRootCausePrerequisite(cid, stats.explicitRootSlug);
        rootCauseConceptId = trace.rootId;
        gapReason =
          stats.misconceptionSummaries[0]
            ? `${stats.misconceptionSummaries[0]} ${trace.reason}`
            : trace.reason;

        weakConceptIds.push(cid);
        if (rootCauseConceptId) rootCauseSet.add(rootCauseConceptId);

        weakConcepts.push({
          conceptId: cid,
          conceptName: conceptById.get(cid)?.conceptName ?? 'Concept',
          masteryScore: Math.round(score * 100),
          rootCauseConceptId,
          rootCauseConceptName: rootCauseConceptId
            ? (conceptById.get(rootCauseConceptId)?.conceptName ?? null)
            : null,
          gapReason,
          misconceptionTags: stats.misconceptionTags,
        });
      }

      await tx
        .insert(conceptMastery)
        .values({
          userId,
          conceptId: cid,
          masteryScore: score,
          baselineScore: prev ? prev.baselineScore : score,
          status,
          gapReason,
          rootCauseConceptId,
          misconceptionPatterns: mergedPatterns,
          attemptsCount: (prev?.attemptsCount ?? 0) + 1,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [conceptMastery.userId, conceptMastery.conceptId],
          set: {
            masteryScore: score,
            status,
            gapReason,
            rootCauseConceptId,
            misconceptionPatterns: mergedPatterns,
            attemptsCount: (prev?.attemptsCount ?? 0) + 1,
            updatedAt: new Date(),
          },
        });
    }

    const recurringPatterns = Array.from(patternCounter.entries()).map(([tag, info]) => ({
      tag,
      count: info.count,
      description: info.description,
    }));

    const summary: DiagnosticSummary = {
      weakConceptIds,
      rootCauseConceptIds: Array.from(rootCauseSet),
      recurringPatterns,
      masteryDelta,
    };

    const [insertedAttempt] = await tx
      .insert(assessmentAttempts)
      .values({
        userId,
        subjectId,
        attemptType,
        scorePercent,
        correctCount,
        totalCount,
        durationSeconds: totalDuration,
        diagnosticSummary: summary,
      })
      .returning();

    for (const fb of questionFeedback) {
      await tx.insert(studentResponses).values({
        attemptId: insertedAttempt.id,
        userId,
        questionId: fb.questionId,
        conceptId: fb.conceptId,
        selectedOptionId: fb.selectedOptionId,
        isCorrect: fb.isCorrect,
        misconceptionTag: fb.misconceptionTag,
        responseTimeSeconds: 15,
      });
    }

    // Generate topologically ordered Remediation Pathway (prerequisites first!)
    const orderedStepConcepts: Array<{
      conceptId: string;
      subjectId: string;
      isPrerequisiteGap: boolean;
      reason: string;
    }> = [];
    const seenInPath = new Set<string>();

    // First add root-cause prerequisite concepts (even from earlier VTU semesters!)
    for (const rootId of rootCauseSet) {
      if (seenInPath.has(rootId)) continue;
      const rootConcept = conceptById.get(rootId);
      if (!rootConcept) continue;
      seenInPath.add(rootId);
      orderedStepConcepts.push({
        conceptId: rootId,
        subjectId: rootConcept.subjectId,
        isPrerequisiteGap: true,
        reason: `Foundational prerequisite from Sem ${rootConcept.moduleNumber} needed to unlock downstream mastery.`,
      });

      // Ensure prerequisite also has a Learning Twin node if unassessed
      if (!masteryByConcept.has(rootId) && !conceptStats.has(rootId)) {
        await tx
          .insert(conceptMastery)
          .values({
            userId,
            conceptId: rootId,
            masteryScore: 0.42,
            baselineScore: 0.42,
            status: 'gap_detected',
            gapReason: `Identified as a missing prerequisite supporting ${subjectId ? 'your current subject' : 'target concepts'}.`,
            rootCauseConceptId: null,
            misconceptionPatterns: ['prerequisite-gap'],
            attemptsCount: 0,
            updatedAt: new Date(),
          })
          .onConflictDoNothing();
      }
    }

    // Next add the target weak concepts in order
    for (const wc of weakConcepts) {
      if (seenInPath.has(wc.conceptId)) continue;
      const c = conceptById.get(wc.conceptId);
      if (!c) continue;
      seenInPath.add(wc.conceptId);
      orderedStepConcepts.push({
        conceptId: wc.conceptId,
        subjectId: c.subjectId,
        isPrerequisiteGap: false,
        reason: wc.gapReason,
      });
    }

    let priority = 1;
    for (const step of orderedStepConcepts) {
      await tx
        .insert(remediationSteps)
        .values({
          userId,
          subjectId,
          conceptId: step.conceptId,
          priorityOrder: priority,
          reason: step.reason,
          isPrerequisiteGap: step.isPrerequisiteGap,
          watchedVideo: false,
          completedPractice: false,
          status: 'pending',
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [remediationSteps.userId, remediationSteps.conceptId],
          set: {
            priorityOrder: priority,
            reason: step.reason,
            isPrerequisiteGap: step.isPrerequisiteGap,
            status: 'pending',
            updatedAt: new Date(),
          },
        });
      priority += 1;
    }

    // Mark mastered concepts' remediation steps as completed
    for (const [cid] of conceptStats.entries()) {
      const score = updatedMasteryScores.get(cid) ?? 0;
      if (score >= 0.78) {
        await tx
          .update(remediationSteps)
          .set({ status: 'completed', completedPractice: true, updatedAt: new Date() })
          .where(eq(remediationSteps.conceptId, cid));
      }
    }

    return {
      attemptId: insertedAttempt.id,
      recurringPatterns,
      remediationCount: orderedStepConcepts.length,
    };
  });

  return {
    attemptId: attemptRecord.attemptId,
    attemptType,
    scorePercent,
    correctCount,
    totalCount,
    masteryDelta,
    weakConcepts,
    recurringPatterns: attemptRecord.recurringPatterns,
    remediationCount: attemptRecord.remediationCount,
    questionFeedback,
  };
}
