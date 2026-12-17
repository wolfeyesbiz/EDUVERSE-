import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  careerSkills,
  conceptMastery,
  concepts,
  studentSkillEvidence,
  type AssessmentDimension,
  type SkillDimensionWeights,
} from '../db/schema.ts';

export const ALL_DIMENSIONS: AssessmentDimension[] = [
  'conceptual',
  'theoretical',
  'practical',
  'real_world',
];

export const DIMENSION_LABELS: Record<AssessmentDimension, string> = {
  conceptual: 'Conceptual Understanding',
  theoretical: 'Theoretical Knowledge',
  practical: 'Practical Implementation',
  real_world: 'Real-World Application',
};

export function getDefaultDimensionWeights(category: string): SkillDimensionWeights {
  switch (category) {
    case 'language':
    case 'framework':
      return {
        conceptual: { applicable: true, weight: 0.2 },
        theoretical: { applicable: true, weight: 0.15 },
        practical: { applicable: true, weight: 0.4 },
        real_world: { applicable: true, weight: 0.25 },
      };
    case 'tool':
      return {
        conceptual: { applicable: true, weight: 0.25 },
        theoretical: { applicable: false, weight: 0 },
        practical: { applicable: true, weight: 0.45 },
        real_world: { applicable: true, weight: 0.3 },
      };
    case 'domain':
      return {
        conceptual: { applicable: true, weight: 0.3 },
        theoretical: { applicable: true, weight: 0.25 },
        practical: { applicable: true, weight: 0.2 },
        real_world: { applicable: true, weight: 0.25 },
      };
    case 'core_cs':
    default:
      return {
        conceptual: { applicable: true, weight: 0.3 },
        theoretical: { applicable: true, weight: 0.3 },
        practical: { applicable: true, weight: 0.25 },
        real_world: { applicable: true, weight: 0.15 },
      };
  }
}

export interface Skill1to4Metrics {
  demonstratedScore: number | null; // null if 0 assessed dimensions — NEVER treated as 0
  assessedDimensionsCount: number;
  applicableDimensionsCount: number;
  remainingDimensions: AssessmentDimension[];
  remainingLabels: string[];
  dimensionBreakdown: Array<{
    dimension: AssessmentDimension;
    label: string;
    applicable: boolean;
    weight: number;
    score: number | null;
    status: 'assessed' | 'not_assessed' | 'not_applicable';
  }>;
}

/**
 * Computes weighted 1:4 skill mastery ONLY across dimensions that have observable evidence.
 * Unassessed dimensions remain null ("Not Assessed") and NEVER penalize the average as 0.
 */
export function compute1to4SkillMetrics(
  scores: Partial<Record<AssessmentDimension, number | null>>,
  weights: SkillDimensionWeights,
): Skill1to4Metrics {
  let weightedSum = 0;
  let totalAssessedWeight = 0;
  let assessedCount = 0;
  let applicableCount = 0;
  const remaining: AssessmentDimension[] = [];
  const breakdown: Skill1to4Metrics['dimensionBreakdown'] = [];

  for (const dim of ALL_DIMENSIONS) {
    const cfg = weights[dim] ?? { applicable: true, weight: 0.25 };
    const rawScore = scores[dim] ?? null;

    if (!cfg.applicable) {
      breakdown.push({
        dimension: dim,
        label: DIMENSION_LABELS[dim],
        applicable: false,
        weight: 0,
        score: null,
        status: 'not_applicable',
      });
      continue;
    }

    applicableCount += 1;
    const effectiveWeight = cfg.weight > 0 ? cfg.weight : 0.25;

    if (typeof rawScore === 'number' && !Number.isNaN(rawScore)) {
      assessedCount += 1;
      weightedSum += rawScore * effectiveWeight;
      totalAssessedWeight += effectiveWeight;
      breakdown.push({
        dimension: dim,
        label: DIMENSION_LABELS[dim],
        applicable: true,
        weight: effectiveWeight,
        score: Math.round(rawScore * 10) / 10,
        status: 'assessed',
      });
    } else {
      remaining.push(dim);
      breakdown.push({
        dimension: dim,
        label: DIMENSION_LABELS[dim],
        applicable: true,
        weight: effectiveWeight,
        score: null,
        status: 'not_assessed',
      });
    }
  }

  const demonstratedScore =
    assessedCount > 0 && totalAssessedWeight > 0
      ? Math.round((weightedSum / totalAssessedWeight) * 10) / 10
      : null;

  return {
    demonstratedScore,
    assessedDimensionsCount: assessedCount,
    applicableDimensionsCount: applicableCount,
    remainingDimensions: remaining,
    remainingLabels: remaining.map((d) => DIMENSION_LABELS[d]),
    dimensionBreakdown: breakdown,
  };
}

/**
 * Deterministic evidence update when a student submits an assessment linked to a career skill
 * and/or VTU concept. Updates the specific 1:4 dimension score and propagates to Learning Twin.
 */
export async function recordAssessmentSkillEvidence(params: {
  userId: string;
  careerSkillId?: string | null;
  conceptId?: string | null;
  dimension: AssessmentDimension;
  scorePercent: number;
}): Promise<void> {
  const { userId, careerSkillId, conceptId, dimension, scorePercent } = params;
  const clampedScore = Math.max(0, Math.min(100, Math.round(scorePercent * 10) / 10));

  // 1. Update Career Skill 1:4 Evidence if linked
  let linkedConceptId = conceptId ?? null;
  if (careerSkillId) {
    const [skill] = await db
      .select()
      .from(careerSkills)
      .where(and(eq(careerSkills.id, careerSkillId), eq(careerSkills.userId, userId)));

    if (skill) {
      if (!linkedConceptId && skill.linkedConceptId) {
        linkedConceptId = skill.linkedConceptId;
      }

      const [existing] = await db
        .select()
        .from(studentSkillEvidence)
        .where(
          and(
            eq(studentSkillEvidence.userId, userId),
            eq(studentSkillEvidence.skillSlug, skill.skillSlug),
          ),
        );

      const dimMap: Partial<Record<AssessmentDimension, number | null>> = {
        conceptual: existing?.conceptualScore ?? null,
        theoretical: existing?.theoreticalScore ?? null,
        practical: existing?.practicalScore ?? null,
        real_world: existing?.realWorldScore ?? null,
      };

      const prevDimScore = dimMap[dimension];
      dimMap[dimension] =
        typeof prevDimScore === 'number'
          ? Math.round((prevDimScore * 0.35 + clampedScore * 0.65) * 10) / 10
          : clampedScore;

      const metrics = compute1to4SkillMetrics(dimMap, skill.dimensionWeights);

      await db
        .insert(studentSkillEvidence)
        .values({
          userId,
          skillSlug: skill.skillSlug,
          skillName: skill.skillName,
          conceptualScore: dimMap.conceptual ?? null,
          theoreticalScore: dimMap.theoretical ?? null,
          practicalScore: dimMap.practical ?? null,
          realWorldScore: dimMap.real_world ?? null,
          demonstratedScore: metrics.demonstratedScore,
          assessedDimensionsCount: metrics.assessedDimensionsCount,
          applicableDimensionsCount: metrics.applicableDimensionsCount,
          attemptsCount: (existing?.attemptsCount ?? 0) + 1,
          lastEvidenceAt: new Date(),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [studentSkillEvidence.userId, studentSkillEvidence.skillSlug],
          set: {
            skillName: skill.skillName,
            conceptualScore: dimMap.conceptual ?? null,
            theoreticalScore: dimMap.theoretical ?? null,
            practicalScore: dimMap.practical ?? null,
            realWorldScore: dimMap.real_world ?? null,
            demonstratedScore: metrics.demonstratedScore,
            assessedDimensionsCount: metrics.assessedDimensionsCount,
            applicableDimensionsCount: metrics.applicableDimensionsCount,
            attemptsCount: (existing?.attemptsCount ?? 0) + 1,
            lastEvidenceAt: new Date(),
            updatedAt: new Date(),
          },
        });
    }
  }

  // 2. Propagate verified evidence into the Unified Learning Twin conceptMastery
  if (linkedConceptId) {
    const [concept] = await db.select().from(concepts).where(eq(concepts.id, linkedConceptId));
    if (concept) {
      const [prev] = await db
        .select()
        .from(conceptMastery)
        .where(and(eq(conceptMastery.userId, userId), eq(conceptMastery.conceptId, linkedConceptId)));

      const normalized = clampedScore / 100;
      const nextMastery = prev
        ? Math.max(0.05, Math.min(1, prev.masteryScore * 0.4 + normalized * 0.6))
        : Math.max(0.05, Math.min(1, normalized));

      const nextStatus =
        nextMastery >= 0.78 ? 'mastered' : nextMastery >= 0.55 ? 'developing' : 'gap_detected';

      const gapReason =
        nextStatus === 'mastered'
          ? null
          : `Recent ${dimension.replace('_', '-')} assessment scored ${Math.round(clampedScore)}% on ${concept.conceptName}.`;

      await db
        .insert(conceptMastery)
        .values({
          userId,
          conceptId: linkedConceptId,
          masteryScore: nextMastery,
          baselineScore: prev ? prev.baselineScore : nextMastery,
          status: nextStatus,
          gapReason,
          rootCauseConceptId: prev?.rootCauseConceptId ?? null,
          misconceptionPatterns: prev?.misconceptionPatterns ?? [],
          attemptsCount: (prev?.attemptsCount ?? 0) + 1,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [conceptMastery.userId, conceptMastery.conceptId],
          set: {
            masteryScore: nextMastery,
            status: nextStatus,
            gapReason,
            attemptsCount: (prev?.attemptsCount ?? 0) + 1,
            updatedAt: new Date(),
          },
        });
    }
  }
}
