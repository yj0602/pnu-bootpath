import { z } from "zod";
import { diagnosisInputSchema, diagnosisModel, evaluateCoursework } from "./diagnosis";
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

const blockedSlotSchema = z.object({
  weekday: z.number().int().min(0).max(weekdayNames.length - 1),
  start: time,
  end: time,
}).strict().refine(({ start, end }) => start < end, { message: "종료 시간은 시작 시간보다 뒤여야 합니다." });

export const roadmapInputSchema = diagnosisInputSchema.extend({
  startTerm: z.enum(termIds),
  targetTerm: z.enum(termIds),
  creditsPerTerm: z.number().int().min(0).max(24),
  blockedSlot: blockedSlotSchema.optional(),
}).refine(
  ({ startTerm, targetTerm }) => termIds.indexOf(startTerm) <= termIds.indexOf(targetTerm),
  { message: "목표 학기는 시작 학기와 같거나 이후여야 합니다." },
);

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

function overlaps(left: WeeklySlot, right: WeeklySlot) {
  return left.weekday === right.weekday && left.start < right.end && right.start < left.end;
}

function hasScheduleConflict(offerings: Offering[], unavailable?: WeeklySlot) {
  return offerings.some(({ meeting, termId }, index) => {
    if (!meeting) return false;
    if (unavailable && overlaps(meeting, unavailable)) return true;
    return offerings.slice(index + 1).some((other) =>
      other.termId === termId && other.meeting && overlaps(meeting, other.meeting),
    );
  });
}

export function generateRoadmap(input: RoadmapInput) {
  const { mode, records, startTerm, targetTerm, creditsPerTerm, blockedSlot } = roadmapInputSchema.parse(input);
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

  if (current.satisfied) return { ...context, status: "already_satisfied" } as const;
  if (assumedBaseline.satisfied) return { ...context, status: "covered_by_in_progress" } as const;

  const catalog = mode === "demo" ? exampleOfferings : manualOfferings;
  const existingIds = new Set(baseline.map(({ courseId }) => courseId));
  const eligible = catalog.filter(({ courseId, termId }) => periods.includes(termId) && !existingIds.has(courseId));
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
    if (selection.length === 0 || selection.length > diagnosisModel.requiredCourseCount) return;

    const future = selection.map(({ courseId }) => ({ courseId, academicYear: planningYear }));
    const projected = evaluateCoursework([...baseline, ...future]);
    // Every scheduled course must contribute to the model. Extra offerings only add load.
    if (!projected.satisfied) return;
    if (future.some((_, index) => evaluateCoursework([...baseline, ...future.filter((_, other) => other !== index)]).satisfied)) return;
    hasCourseworkPath = true;

    const terms = periods.map((id) => {
      const courses = selection.filter(({ termId }) => termId === id);
      return { id, courses, credits: courses.reduce((total, { credits }) => total + credits, 0) };
    });
    const peakCredits = Math.max(...terms.map(({ credits }) => credits));
    if (peakCredits > creditsPerTerm) return;
    hasCreditPath = true;
    if (hasScheduleConflict(selection, blockedSlot)) return;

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
  candidates.sort((left, right) =>
    termIds.indexOf(left.completionTerm) - termIds.indexOf(right.completionTerm) ||
    left.additionalCredits - right.additionalCredits ||
    left.peakCredits - right.peakCredits ||
    right.retainedPlannedCourses - left.retainedPlannedCourses ||
    left.id.localeCompare(right.id),
  );

  if (candidates.length > 0) {
    return { ...context, status: "found", candidates: candidates.slice(0, candidateLimit) } as const;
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
