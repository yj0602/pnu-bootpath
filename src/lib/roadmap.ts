import { z } from "zod";
import { groupIds, type Model, type ModelId } from "./completion-models";
import { plannableCourseIds, trackCourseIds } from "./curriculum";
import { completesModel, completionRule, diagnosisInputSchema, evaluateGoal } from "./diagnosis";
import { goalModels, requiredCourseIds } from "./goal";
import { commitmentSchema, lockReasons } from "./plan-commitments";
import {
  exampleOfferings,
  manualOfferings,
  planningYear,
  termIds,
  weekdayNames,
  type Offering,
  type TermId,
  type WeeklySlot,
} from "./roadmap-catalog";

const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);

export const blockedSlotSchema = z.object({
  weekday: z.number().int().min(0).max(weekdayNames.length - 1),
  start: time,
  end: time,
}).strict().refine(({ start, end }) => start < end, { message: "종료 시간은 시작 시간보다 뒤여야 합니다." });

export const roadmapInputSchema = diagnosisInputSchema.extend({
  startTerm: z.enum(termIds),
  targetTerm: z.enum(termIds),
  creditsPerTerm: z.number().int().min(0).max(24),
  blockedSlot: blockedSlotSchema.optional(),
  simulatedBlocks: z.array(z.object({ termId: z.enum(termIds), slot: blockedSlotSchema }).strict()).max(12).optional(),
  excludedOfferingIds: z.array(z.string().max(80)).max(10).optional(),
  // Terms in which no course is taken, such as a leave or a full-time placement.
  skippedTerms: z.array(z.enum(termIds)).max(termIds.length).optional(),
  preserveOfferingIds: z.array(z.string().max(80)).max(16).optional(),
  commitments: z.array(commitmentSchema).max(10).optional(),
}).refine(
  ({ startTerm, targetTerm }) => termIds.indexOf(startTerm) <= termIds.indexOf(targetTerm),
  { message: "목표 학기는 시작 학기와 같거나 이후여야 합니다." },
).refine(({ mode, excludedOfferingIds = [], preserveOfferingIds = [], commitments = [] }) => {
  const catalog = mode === "demo" ? exampleOfferings : manualOfferings;
  const commitmentIds = commitments.map(({ offeringId }) => offeringId);
  return new Set(commitmentIds).size === commitmentIds.length &&
    [...excludedOfferingIds, ...preserveOfferingIds, ...commitmentIds].every((id) => catalog.some((offering) => offering.id === id));
}, { message: "현재 모드의 개설 후보를 선택해야 합니다." });

export type RoadmapInput = z.infer<typeof roadmapInputSchema>;

type Candidate = {
  id: string;
  modelId: ModelId;
  completionTerm: TermId;
  additionalCredits: number;
  peakCredits: number;
  retainedPlannedCourses: number;
  unknownTerms: number;
  status: "conditional";
  terms: { id: TermId; credits: number; courses: Offering[] }[];
};

const candidateLimit = 3;

export function overlaps(left: WeeklySlot, right: WeeklySlot) {
  return left.weekday === right.weekday && left.start < right.end && right.start < left.end;
}

const vacations: readonly TermId[] = ["summer", "winter"];

function hasScheduleConflict(offerings: Offering[], unavailable: WeeklySlot | undefined, blocks: NonNullable<RoadmapInput["simulatedBlocks"]>) {
  return offerings.some(({ meeting, termId, fullTime }, index) => {
    if (vacations.includes(termId) && offerings.slice(index + 1).some((other) =>
      other.termId === termId && (fullTime || other.fullTime))) return true;
    if (!meeting) return false;
    if (unavailable && overlaps(meeting, unavailable)) return true;
    if (blocks.some((block) => block.termId === termId && overlaps(meeting, block.slot))) return true;
    return offerings.slice(index + 1).some((other) =>
      other.termId === termId && other.meeting && overlaps(meeting, other.meeting),
    );
  });
}

export function generateRoadmap(input: RoadmapInput, includeCandidateId?: string) {
  const { mode, goal, records, startTerm, targetTerm, creditsPerTerm, blockedSlot, simulatedBlocks = [], excludedOfferingIds = [], skippedTerms = [], preserveOfferingIds = [], commitments = [] } = roadmapInputSchema.parse(input);
  const locked = commitments.filter((commitment) => lockReasons(commitment).length > 0);
  const completed = records.filter(({ state }) => state === "completed");
  const inProgress = records.filter(({ state }) => state === "in_progress");
  const baseline = [...completed, ...inProgress];
  const planned = new Set(records.filter(({ state }) => state === "planned").map(({ courseId }) => courseId));
  const models = goalModels(goal);
  const current = evaluateGoal(goal, completed);
  const assumedBaseline = evaluateGoal(goal, baseline);
  const periods = termIds.slice(termIds.indexOf(startTerm), termIds.indexOf(targetTerm) + 1);
  const context = {
    planningYear,
    referenceRuleVersion: completionRule.version,
    goal,
    current,
    assumedBaseline,
    inProgressIds: inProgress.map(({ courseId }) => courseId),
    mode,
  };

  if (!locked.length && current.satisfied) return { ...context, status: "already_satisfied" } as const;
  if (!locked.length && assumedBaseline.satisfied) return { ...context, status: "covered_by_in_progress" } as const;

  const catalog = mode === "demo" ? exampleOfferings : manualOfferings;
  const existingIds = new Set(baseline.map(({ courseId }) => courseId));
  const trackIds = new Set(plannableCourseIds(goal.track));
  const eligible = catalog.filter(({ id, courseId, termId }) => trackIds.has(courseId) &&
    periods.includes(termId) && !skippedTerms.includes(termId) && !existingIds.has(courseId) && !excludedOfferingIds.includes(id));
  const lockedOfferings = locked.flatMap(({ offeringId }) => eligible.find(({ id }) => id === offeringId) ?? []);
  const unavailableLocks = locked.filter(({ offeringId }) => {
    const offering = lockedOfferings.find(({ id }) => id === offeringId);
    return !offering || hasScheduleConflict([offering], blockedSlot, simulatedBlocks);
  });
  if (unavailableLocks.length) return { ...context, status: "no_plan", reason: "locked_conflict", conflicts: unavailableLocks } as const;
  if (new Set(lockedOfferings.map(({ courseId }) => courseId)).size < lockedOfferings.length) {
    return { ...context, status: "no_plan", reason: "locked_conflict", conflicts: locked } as const;
  }
  const lockedIds = new Set(lockedOfferings.map(({ id }) => id));
  const candidates: Candidate[] = [];
  let hasCourseworkPath = false;
  let hasCreditPath = false;

  const asRecords = (selection: readonly Offering[]) =>
    [...baseline, ...selection.map(({ courseId }) => ({ courseId, academicYear: planningYear }))];

  function consider(model: Model, selection: Offering[]) {
    if (selection.length === 0 || !completesModel(model, goal.track, asRecords(selection))) return;
    // Every scheduled course must contribute to the goal. Extra offerings only add load.
    if (selection.some((course) => !lockedIds.has(course.id) && models.some((other) =>
      completesModel(other, goal.track, asRecords(selection.filter((kept) => kept !== course)))))) return;
    const id = selection.map(({ id }) => id).sort().join("/");
    if (candidates.some((candidate) => candidate.id === id)) return;
    hasCourseworkPath = true;

    const terms = periods.map((id) => {
      const courses = selection.filter(({ termId }) => termId === id);
      return { id, courses, credits: courses.reduce((total, { credits }) => total + credits, 0) };
    });
    const peakCredits = Math.max(...terms.map(({ credits }) => credits));
    if (peakCredits > creditsPerTerm) return;
    hasCreditPath = true;
    if (hasScheduleConflict(selection, blockedSlot, simulatedBlocks)) return;

    const completion = terms.findLast(({ courses }) => courses.length > 0);
    if (!completion) return;

    candidates.push({
      id,
      modelId: model.id,
      completionTerm: completion.id,
      additionalCredits: selection.reduce((total, { credits }) => total + credits, 0),
      peakCredits,
      retainedPlannedCourses: selection.filter(({ courseId }) => planned.has(courseId)).length,
      unknownTerms: selection.filter(({ timing }) => timing === "unknown").length,
      status: "conditional",
      terms,
    });
  }

  // Only the number of courses each stage group still needs is combined, one offering per course.
  for (const model of models) {
    const byGroup = groupIds.filter((group) => model.counts[group]).map((group) => {
      const ids = trackCourseIds(goal.track, group);
      const need = model.counts[group] ?? 0;
      const covered = [...existingIds, ...lockedOfferings.map(({ courseId }) => courseId)].filter((id) => ids.includes(id)).length;
      const choices = ids.map((id) => eligible.filter(({ id: offeringId, courseId }) =>
        courseId === id && !lockedOfferings.some((course) => course.id === offeringId || course.courseId === id)));
      return offeringSets(choices.filter(({ length }) => length > 0), Math.max(0, need - covered), need);
    });
    combine(byGroup, (selection) => consider(model, [...lockedOfferings, ...selection]));
  }

  const baselineOfferings = catalog.filter(({ id }) => preserveOfferingIds.includes(id));
  const baselineCompletion = Math.max(...baselineOfferings.map(({ termId }) => termIds.indexOf(termId)));
  function changeCost(candidate: Candidate) {
    const courses = candidate.terms.flatMap(({ courses }) => courses);
    return [
      commitments.filter(({ status, offeringId }) => status !== "none" && preserveOfferingIds.includes(offeringId) &&
        !courses.some(({ id }) => id === offeringId)).length,
      Math.max(0, termIds.indexOf(candidate.completionTerm) - baselineCompletion),
      baselineOfferings.filter(({ courseId }) => !courses.some((course) => course.courseId === courseId)).length,
      courses.filter(({ id }) => !preserveOfferingIds.includes(id)).length +
        baselineOfferings.filter(({ id }) => !courses.some((course) => course.id === id)).length,
    ];
  }
  candidates.sort((left, right) =>
    (baselineOfferings.length ? compareCosts(changeCost(left), changeCost(right)) : 0) ||
    left.unknownTerms - right.unknownTerms ||
    termIds.indexOf(left.completionTerm) - termIds.indexOf(right.completionTerm) ||
    left.additionalCredits - right.additionalCredits ||
    left.peakCredits - right.peakCredits ||
    right.retainedPlannedCourses - left.retainedPlannedCourses ||
    left.id.localeCompare(right.id),
  );

  if (candidates.length > 0) {
    // Show different ways to complete the goal first. A replanned roadmap stays ordered by its changes.
    const shortlist = baselineOfferings.length ? candidates : [
      ...models.flatMap(({ id }) => candidates.find(({ modelId }) => modelId === id) ?? []),
      ...candidates,
    ];
    const visible = [...new Set(shortlist)].slice(0, candidateLimit)
      .sort((left, right) => candidates.indexOf(left) - candidates.indexOf(right));
    const selected = candidates.find(({ id }) => id === includeCandidateId);
    if (selected && !visible.includes(selected)) visible[visible.length - 1] = selected;
    return { ...context, status: "found", candidates: visible } as const;
  }

  if (locked.length && generateRoadmap({ ...input, commitments: [] }).status !== "no_plan") {
    return { ...context, status: "no_plan", reason: "locked_conflict", conflicts: locked } as const;
  }
  // Mandatory courses that neither the records nor the chosen terms can provide, when every open route needs one.
  const missingRequired = models.filter(({ id }) => !assumedBaseline.routes.some(({ modelId, closed }) => modelId === id && closed))
    .map((model) => requiredCourseIds(goal.track, model).filter((id) => !existingIds.has(id) && !eligible.some(({ courseId }) => courseId === id)));
  const blocked = missingRequired.length > 0 && missingRequired.every(({ length }) => length > 0);
  const reason = blocked ? missingRequired[0].includes("ai-sprint-pbl") ? "missing_pbl" : "missing_course"
    : !hasCourseworkPath ? "insufficient_candidates"
      : !hasCreditPath ? "credit_limit"
        : "time_conflict";
  return { ...context, status: "no_plan", reason } as const;
}

export type RoadmapResult = ReturnType<typeof generateRoadmap>;

function compareCosts(left: number[], right: number[]) {
  return left.reduce((comparison, cost, index) => comparison || cost - right[index], 0);
}

function offeringSets(choices: Offering[][], least: number, most: number): Offering[][] {
  return choices.reduce<Offering[][]>((sets, offerings) => [
    ...sets,
    ...sets.filter(({ length }) => length < most).flatMap((set) => offerings.map((offering) => [...set, offering])),
  ], [[]]).filter(({ length }) => length >= least);
}

function combine(groups: Offering[][][], visit: (selection: Offering[]) => void, selection: Offering[] = [], index = 0) {
  if (index === groups.length) return visit(selection);
  for (const set of groups[index]) combine(groups, visit, [...selection, ...set], index + 1);
}
