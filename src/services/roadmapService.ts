import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  careerGoals,
  careerSkills,
  conceptMastery,
  concepts,
  prerequisites,
  remediationSteps,
  studentSkillEvidence,
  uploadedDocuments,
} from '../db/schema.ts';
import { compute1to4SkillMetrics } from './skillScoringService.ts';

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

/**
 * Generates a prerequisite-safe Unified Learning Roadmap merging:
 * 1. Academic foundational prerequisite gaps (VTU DAG)
 * 2. Career skills requiring baseline 1:4 evidence ("Insufficient Evidence")
 * 3. Assessed career skill gaps ordered by Priority = (Required - Demonstrated) * Weight
 * 4. Linked PDF study materials (without ever mutating mastery when materials are viewed)
 */
export async function buildUnifiedRoadmap(userId: string) {
  const [activeGoal] = await db
    .select()
    .from(careerGoals)
    .where(and(eq(careerGoals.userId, userId), eq(careerGoals.isActive, true)))
    .orderBy(desc(careerGoals.createdAt))
    .limit(1);

  const allConcepts = await db.select().from(concepts);
  const conceptById = new Map(allConcepts.map((c) => [c.id, c]));
  const allPrereqs = await db.select().from(prerequisites);

  const masteryRows = await db
    .select()
    .from(conceptMastery)
    .where(eq(conceptMastery.userId, userId));
  const masteryByConcept = new Map(masteryRows.map((m) => [m.conceptId, m]));

  const acadRemediation = await db
    .select()
    .from(remediationSteps)
    .where(eq(remediationSteps.userId, userId))
    .orderBy(remediationSteps.priorityOrder);

  const docs = await db
    .select()
    .from(uploadedDocuments)
    .where(eq(uploadedDocuments.userId, userId))
    .orderBy(desc(uploadedDocuments.createdAt));

  const steps: UnifiedRoadmapStep[] = [];
  const addedConceptIds = new Set<string>();

  // 1. Prioritize Academic Root-Cause Prerequisite Gaps first (prerequisites unlock downstream!)
  for (const r of acadRemediation) {
    if (r.status === 'completed') continue;
    const concept = conceptById.get(r.conceptId);
    if (!concept) continue;
    const mastery = masteryByConcept.get(r.conceptId);
    const pct = mastery ? Math.round(mastery.masteryScore * 100) : null;
    addedConceptIds.add(concept.id);

    const matchingDoc = docs.find(
      (d) =>
        d.conceptId === concept.id ||
        d.title.toLowerCase().includes(concept.conceptName.toLowerCase().split(' ')[0]),
    );

    steps.push({
      id: `acad-${r.id}`,
      order: steps.length + 1,
      kind: 'academic_foundation',
      title: `${concept.conceptName}`,
      subtitle: r.isPrerequisiteGap ? 'Root-Cause VTU Prerequisite' : 'Academic Concept Remediation',
      reason: r.reason,
      priorityScore: r.isPrerequisiteGap ? 120 : 95,
      masteryStatus:
        pct === null
          ? 'Insufficient Evidence'
          : pct >= 78
            ? 'Demonstrated Mastery'
            : 'Suspected Gap',
      currentScore: pct,
      targetScore: 78,
      linkedConceptId: concept.id,
      linkedCareerSkillId: null,
      linkedDocumentId: matchingDoc?.id ?? null,
      recommendedAction: matchingDoc
        ? `Review "${matchingDoc.title}" or run targeted Remediation practice`
        : 'Complete targeted lesson & take reassessment',
      actionRoute: '/remediation',
    });
  }

  // 2. Integrate Active Career Goal Skills (sorted by Priority = Gap * Weight)
  if (activeGoal) {
    const goalSkills = await db
      .select()
      .from(careerSkills)
      .where(and(eq(careerSkills.goalId, activeGoal.id), eq(careerSkills.userId, userId)));

    const evRows = await db
      .select()
      .from(studentSkillEvidence)
      .where(eq(studentSkillEvidence.userId, userId));
    const evBySlug = new Map(evRows.map((e) => [e.skillSlug, e]));

    const careerCandidates: UnifiedRoadmapStep[] = [];
    for (const sk of goalSkills) {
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

      // Skip already mastered skills with sufficient coverage (>= 2 dims & >= requiredMastery)
      if (
        metrics.demonstratedScore !== null &&
        metrics.demonstratedScore >= sk.requiredMastery &&
        metrics.assessedDimensionsCount >= 2
      ) {
        continue;
      }

      // Check if an unmastered VTU prerequisite blocks the linked concept
      if (sk.linkedConceptId) {
        const prereqEdges = allPrereqs.filter((p) => p.conceptId === sk.linkedConceptId);
        for (const pe of prereqEdges) {
          const prereqConcept = conceptById.get(pe.prerequisiteConceptId);
          const prereqMastery = masteryByConcept.get(pe.prerequisiteConceptId);
          if (
            prereqConcept &&
            !addedConceptIds.has(prereqConcept.id) &&
            (!prereqMastery || prereqMastery.masteryScore < 0.65)
          ) {
            addedConceptIds.add(prereqConcept.id);
            careerCandidates.push({
              id: `prereq-${prereqConcept.id}`,
              order: 0,
              kind: 'academic_foundation',
              title: `Prerequisite: ${prereqConcept.conceptName}`,
              subtitle: `Required before advancing ${sk.skillName}`,
              reason: `${sk.skillName} links to ${conceptById.get(sk.linkedConceptId)?.conceptName ?? 'an engineering module'}, which depends on ${prereqConcept.conceptName}.`,
              priorityScore: 110,
              masteryStatus: prereqMastery ? 'Suspected Gap' : 'Insufficient Evidence',
              currentScore: prereqMastery ? Math.round(prereqMastery.masteryScore * 100) : null,
              targetScore: 75,
              linkedConceptId: prereqConcept.id,
              linkedCareerSkillId: sk.id,
              linkedDocumentId: null,
              recommendedAction: 'Stabilize VTU prerequisite foundation first',
              actionRoute: '/remediation',
            });
          }
        }
      }

      const gap =
        metrics.demonstratedScore !== null
          ? Math.max(0, sk.requiredMastery - metrics.demonstratedScore)
          : sk.requiredMastery * 0.75; // Prioritization factor only — never displayed as mastery=0
      const priorityScore = Math.round(gap * sk.weight * (sk.classification === 'required' ? 1.25 : 0.85));

      const matchingDoc = docs.find(
        (d) =>
          (sk.linkedConceptId && d.conceptId === sk.linkedConceptId) ||
          d.title.toLowerCase().includes(sk.skillName.toLowerCase().split(' ')[0]),
      );

      const nextDim = metrics.remainingLabels[0] ?? 'Practical Implementation';

      careerCandidates.push({
        id: `career-${sk.id}`,
        order: 0,
        kind: metrics.demonstratedScore === null ? 'career_baseline' : 'career_gap',
        title: sk.skillName,
        subtitle: `${activeGoal.company} · ${sk.classification.toUpperCase()} · ${metrics.assessedDimensionsCount}/${metrics.applicableDimensionsCount} dims`,
        reason:
          metrics.demonstratedScore === null
            ? `No verified assessment evidence yet. Complete a ${nextDim} baseline check.`
            : `Gap of ${Math.round(sk.requiredMastery - metrics.demonstratedScore)}% vs ${Math.round(sk.requiredMastery)}% target. Next unassessed dimension: ${nextDim}.`,
        priorityScore,
        masteryStatus:
          metrics.demonstratedScore === null
            ? 'Insufficient Evidence'
            : metrics.demonstratedScore >= sk.requiredMastery
              ? 'Confirmed Evidence'
              : 'Suspected Gap',
        currentScore: metrics.demonstratedScore,
        targetScore: Math.round(sk.requiredMastery),
        linkedConceptId: sk.linkedConceptId,
        linkedCareerSkillId: sk.id,
        linkedDocumentId: matchingDoc?.id ?? null,
        recommendedAction:
          sk.category === 'language' || sk.category === 'core_cs'
            ? `Attempt ${nextDim} Assessment`
            : `Generate grounded practice on ${sk.skillName}`,
        actionRoute: matchingDoc ? '/study-materials' : '/assessments',
      });
    }

    careerCandidates.sort((a, b) => b.priorityScore - a.priorityScore);
    for (const item of careerCandidates) {
      steps.push({ ...item, order: steps.length + 1 });
    }
  }

  return {
    activeGoal: activeGoal ?? null,
    steps,
  };
}
