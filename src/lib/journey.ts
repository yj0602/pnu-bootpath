import { groups, referenceModels, type Group, type ModelId, type Stage } from "./completion-models";
import { courses, trackIds, type CourseId, type TermId } from "./curriculum";
import { evaluateGoal, planningYear, type CourseRecord } from "./diagnosis";
import { trackStages, type Goal } from "./goal";

type Plan = { modelId: ModelId; courses: readonly { id: string; courseId: CourseId; termId: TermId }[] };

export type JourneyStop =
  | { key: string; kind: "done" | "current" | "planned"; courseId: CourseId; termId?: TermId }
  | { key: string; kind: "open"; group: Group; courseId?: CourseId };

function completedOnly(records: readonly CourseRecord[]) {
  return records.filter(({ state }) => state === "completed");
}

// Courses still to finish on the shortest route. Null means that no new course can complete it.
export function remainingCount(goal: Goal, records: readonly CourseRecord[]): number | null {
  const { best } = evaluateGoal(goal, completedOnly(records), records);
  return best.feasible ? best.remaining : null;
}

// Courses left for every track and stage, with the nearest track of the chosen stage first.
// A stage is missing when the track does not offer it.
export function compareTracks(records: readonly CourseRecord[], sortBy: Stage) {
  const rows = trackIds.map((track) => ({
    track,
    remaining: Object.fromEntries(trackStages(track).map((stage) => [stage, remainingCount({ track, stage }, records)])) as Partial<Record<Stage, number | null>>,
  }));
  const distance = (row: (typeof rows)[number]) => row.remaining[sortBy] ?? Number.MAX_SAFE_INTEGER;
  return rows.sort((left, right) => distance(left) - distance(right));
}

// Stops on the way to completion: recorded courses that count, then the plan or the open slots.
export function journeyStops(goal: Goal, records: readonly CourseRecord[], plan?: Plan | null): JourneyStop[] {
  const completed = completedOnly(records);
  const recorded = evaluateGoal(goal, completed).satisfied ? completed
    : plan ? records.filter(({ state }) => state !== "planned") : records;
  const planned = plan?.courses ?? [];
  const { best } = evaluateGoal(plan ? { ...goal, model: plan.modelId } : goal, [
    ...recorded.filter(({ courseId }) => !planned.some((course) => course.courseId === courseId)),
    ...planned.map(({ courseId }) => ({ courseId, academicYear: planningYear })),
  ]);

  const order = { completed: 0, in_progress: 1, planned: 2 };
  const kinds = { completed: "done", in_progress: "current", planned: "planned" } as const;
  return [
    ...recorded.filter(({ courseId }) => best.selectedIds.includes(courseId) && !planned.some((course) => course.courseId === courseId))
      .sort((left, right) => order[left.state] - order[right.state] || left.academicYear - right.academicYear)
      .map(({ courseId, state }): JourneyStop => ({ key: courseId, kind: kinds[state], courseId })),
    ...planned.map(({ id, courseId, termId }): JourneyStop => ({ key: id, kind: "planned", courseId, termId })),
    ...(plan ? [] : best.open.map(({ group, courseId }, index): JourneyStop => ({ key: `open-${index}`, kind: "open", group, courseId }))),
  ];
}

export function completionHint(goal: Goal, records: readonly CourseRecord[]) {
  const current = evaluateGoal(goal, completedOnly(records), records);
  const moreRecent = "2026년 이후 수강한 인정 과목 부족";
  if (current.satisfied) return "이수 신청 기간은 학교 공지에서 확인";
  if (!current.best.feasible) return moreRecent;
  const { satisfied, best, routes } = evaluateGoal(goal, records);
  if (satisfied) return "수강 중·예정 과목까지 마치면 충족 예상";
  if (!best.feasible) return moreRecent;
  const model = referenceModels.find(({ id }) => id === best.modelId);
  if (best.missingIds.length) return `${model?.name} 필수 과목: ${best.missingIds.map((id) => courses[id].name).join(", ")}`;
  if (best.needsPbl) return "고급 교과형 PBL 1과목 이상 필요";
  if (routes.filter(({ closed }) => !closed).length > 1) return `${model?.name} 기준`;
  const openGroups = [...new Set(best.open.map(({ group }) => groups[group]))];
  return `남은 과목: ${openGroups.join(", ")}`;
}
