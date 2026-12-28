import { groups, referenceModels, type Group, type ModelId } from "./completion-models";
import type { CourseId, TermId } from "./curriculum";
import { evaluateGoal, planningYear, type CourseRecord } from "./diagnosis";
import { goalModels, type Goal } from "./goal";

type Plan = { modelId: ModelId; courses: readonly { id: string; courseId: CourseId; termId: TermId }[] };

export type JourneyStop =
  | { key: string; kind: "done" | "current" | "planned"; courseId: CourseId; termId?: TermId }
  | { key: string; kind: "open"; group: Group; courseId?: CourseId };

function completedOnly(records: readonly CourseRecord[]) {
  return records.filter(({ state }) => state === "completed");
}

// Courses still to finish on the shortest route. Null means that no new course can complete it.
export function remainingCount(goal: Goal, records: readonly CourseRecord[]): number | null {
  const { best } = evaluateGoal(goal, completedOnly(records));
  return best.feasible ? best.remaining : null;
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
  const current = evaluateGoal(goal, completedOnly(records));
  const moreRecent = "2026년 이후에 수강한 인정 과목이 더 필요해요.";
  if (current.satisfied) return "학교 공지에서 이수 신청 기간을 확인하세요.";
  if (!current.best.feasible) return moreRecent;
  const { satisfied, best } = evaluateGoal(goal, records);
  if (satisfied) return "예정 과목까지 마치면 충족 예상이에요.";
  if (!best.feasible) return moreRecent;
  const model = referenceModels.find(({ id }) => id === best.modelId);
  if (best.needsPbl) return model?.pbl === "aiSprint"
    ? `${model.name}에는 AI 스프린트 PBL이 꼭 들어가요.`
    : "남은 과목 중 하나는 교과형 PBL이어야 해요.";
  if (goalModels(goal).length > 1) return `${model?.name} 기준으로 셌어요.`;
  const openGroups = [...new Set(best.open.map(({ group }) => groups[group]))];
  return `${openGroups.join(", ")} 과목이 남았어요.`;
}
