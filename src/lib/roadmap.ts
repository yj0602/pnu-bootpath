import { z } from "zod";
import { diagnosisInputSchema, diagnosisModel, evaluateCoursework } from "./diagnosis";
import { commitmentSchema, lockReasons } from "./plan-commitments";
import {
  exampleOfferings,
  manualOfferings,
  planningYear,
  termIds,
  weekdayNames,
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
  preserveOfferingIds: z.array(z.string().max(80)).max(3).optional(),
  commitments: z.array(commitmentSchema).max(10).optional(),
}).refine(
  ({ startTerm, targetTerm }) => termIds.indexOf(startTerm) <= termIds.indexOf(targetTerm),
  { message: "목표 학기는 시작 학기와 같거나 이후여야 합니다." },
).refine(({ mode, excludedOfferingIds = [], preserveOfferingIds = [], commitments = [] }) => {
  const catalog = mode === "demo" ? exampleOfferings : manualOfferings;
  const commitmentIds = commitments.map(({ offeringId }) => offeringId);
  return new Set(commitmentIds).size === commitmentIds.length &&
    [...excludedOfferingIds, ...preserveOfferingIds, ...commitmentIds].every((id) => catalog.some((offering) => offering.id === id));
}, { message: "현재 모드의 개설 후보를 선택해 주세요." });

export type RoadmapInput = z.infer<typeof roadmapInputSchema>;

type Offering = (typeof manualOfferings)[number];

type Candidate = {
  id: string;
  completionTerm: TermId;
  additionalCredits: number;
  peakCredits: number;
  retainedPlannedCourses: number;
  status: "conditional";
  terms: { id: TermId; credits: number; courses: Offering[] }[];
};

const candidateLimit = 3;

export function overlaps(left: WeeklySlot, right: WeeklySlot) {
  return left.weekday === right.weekday && left.start < right.end && right.start < left.end;
}

function hasScheduleConflict(offerings: Offering[], unavailable: WeeklySlot | undefined, blocks: NonNullable<RoadmapInput["simulatedBlocks"]>) {
  return offerings.some(({ meeting, termId }, index) => {
    if (!meeting) return false;
    if (unavailable && overlaps(meeting, unavailable)) return true;
    if (blocks.some((block) => block.termId === termId && overlaps(meeting, block.slot))) return true;
    return offerings.slice(index + 1).some((other) =>
      other.termId === termId && other.meeting && overlaps(meeting, other.meeting),
    );
  });
}

export function generateRoadmap(input: RoadmapInput, includeCandidateId?: string) {
  const { mode, records, startTerm, targetTerm, creditsPerTerm, blockedSlot, simulatedBlocks = [], excludedOfferingIds = [], preserveOfferingIds = [], commitments = [] } = roadmapInputSchema.parse(input);
  const locked = commitments.filter((commitment) => lockReasons(commitment).length > 0);
  const completed = records.filter(({ state }) => state === "completed");
  const inProgress = records.filter(({ state }) => state === "in_progress");
  const baseline = [...completed, ...inProgress];
  const planned = new Set(records.filter(({ state }) => state === "planned").map(({ courseId }) => courseId));
  const current = evaluateCoursework(completed);
  const assumedBaseline = evaluateCoursework(baseline);
  const periods = termIds.slice(termIds.indexOf(startTerm), termIds.indexOf(targetTerm) + 1);
  const context = {
    planningYear,
    referenceRuleVersion: diagnosisModel.version,
    current,
    assumedBaseline,
    inProgressIds: inProgress.map(({ courseId }) => courseId),
    mode,
  };

  if (!locked.length && current.satisfied) return { ...context, status: "already_satisfied" } as const;
  if (!locked.length && assumedBaseline.satisfied) return { ...context, status: "covered_by_in_progress" } as const;

  const catalog = mode === "demo" ? exampleOfferings : manualOfferings;
  const existingIds = new Set(baseline.map(({ courseId }) => courseId));
  const eligible = catalog.filter(({ id, courseId, termId }) => periods.includes(termId) && !existingIds.has(courseId) && !excludedOfferingIds.includes(id));
  const unavailableLocks = locked.filter(({ offeringId }) => {
    const offering = eligible.find(({ id }) => id === offeringId);
    return !offering || hasScheduleConflict([offering], blockedSlot, simulatedBlocks);
  });
  if (unavailableLocks.length) return { ...context, status: "no_plan", reason: "locked_conflict", conflicts: unavailableLocks } as const;
  const lockedIds = new Set(locked.map(({ offeringId }) => offeringId));
  const groups = [...new Set(eligible.map(({ courseId }) => courseId))]
    .map((courseId) => eligible.filter((offering) => offering.courseId === courseId));
  const candidates: Candidate[] = [];
  let hasCourseworkPath = false;
  let hasCreditPath = false;

  // Each group represents one course. The search chooses no section or exactly one section from it.
  function search(index: number, selection: Offering[]) {
    if (index < groups.length) {
      search(index + 1, selection);
      for (const offering of groups[index]) search(index + 1, [...selection, offering]);
      return;
    }
    if (selection.length === 0 || selection.length > diagnosisModel.requiredCourseCount + lockedIds.size) return;
    if (locked.some(({ offeringId }) => !selection.some(({ id }) => id === offeringId))) return;

    const future = selection.map(({ courseId }) => ({ courseId, academicYear: planningYear }));
    const projected = evaluateCoursework([...baseline, ...future]);
    // Every scheduled course must contribute to the model. Extra offerings only add load.
    if (!projected.satisfied) return;
    if (future.some((_, index) => !lockedIds.has(selection[index].id) &&
      evaluateCoursework([...baseline, ...future.filter((_, other) => other !== index)]).satisfied)) return;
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
      id: selection.map(({ id }) => id).sort().join("/"),
      completionTerm: completion.id,
      additionalCredits: selection.reduce((total, { credits }) => total + credits, 0),
      peakCredits,
      retainedPlannedCourses: selection.filter(({ courseId }) => planned.has(courseId)).length,
      status: "conditional",
      terms,
    });
  }

  search(0, []);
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
    termIds.indexOf(left.completionTerm) - termIds.indexOf(right.completionTerm) ||
    left.additionalCredits - right.additionalCredits ||
    left.peakCredits - right.peakCredits ||
    right.retainedPlannedCourses - left.retainedPlannedCourses ||
    left.id.localeCompare(right.id),
  );

  if (candidates.length > 0) {
    const visible = candidates.slice(0, candidateLimit);
    const selected = candidates.find(({ id }) => id === includeCandidateId);
    if (selected && !visible.includes(selected)) visible[visible.length - 1] = selected;
    return { ...context, status: "found", candidates: visible } as const;
  }

  if (locked.length && generateRoadmap({ ...input, commitments: [] }).status !== "no_plan") {
    return { ...context, status: "no_plan", reason: "locked_conflict", conflicts: locked } as const;
  }
  const missingPbl = !assumedBaseline.mandatoryCourseMet &&
    !eligible.some(({ courseId }) => courseId === diagnosisModel.requiredCourseId);
  const reason = missingPbl ? "missing_pbl"
    : !hasCourseworkPath ? "insufficient_candidates"
      : !hasCreditPath ? "credit_limit"
        : "time_conflict";
  return { ...context, status: "no_plan", reason } as const;
}

export type RoadmapResult = ReturnType<typeof generateRoadmap>;

function compareCosts(left: number[], right: number[]) {
  return left.reduce((comparison, cost, index) => comparison || cost - right[index], 0);
}
