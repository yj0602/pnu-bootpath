import { groups, groupIds, referenceModels } from "./completion-models";
import { courses, trackCourseIds, tracks, type CourseId } from "./curriculum";
import { completionRule, evaluateGoal, planningYear, type CourseRecord } from "./diagnosis";
import type { Goal } from "./goal";
import type { RoadmapResult } from "./roadmap";
import { roadmapTerms } from "./roadmap-catalog";

type Plan = Extract<RoadmapResult, { status: "found" }>["candidates"][number];

const recordStates = { completed: "완료", in_progress: "듣는 중", planned: "예정" } as const;

// One page to bring to a consultation: what counts, what is planned, and what only the school can confirm.
export function buildReport(goal: Goal, records: readonly CourseRecord[], plan?: Plan | null, irreplaceable: readonly CourseId[] = []) {
  const target = plan ? { ...goal, model: plan.modelId } : goal;
  const { satisfied, best } = evaluateGoal(target, records.filter(({ state }) => state === "completed"), records);
  const model = referenceModels.find(({ id }) => id === best.modelId);
  const planned = plan?.terms.flatMap(({ courses }) => courses) ?? [];
  const isIntensive = (id: CourseId) => groupIds.some((group) =>
    (group === "intermediateIntensive" || group === "advancedIntensive") && trackCourseIds(goal.track, group).includes(id));

  return {
    // A plan follows one model, so the remaining count must be of that model too.
    goal: target,
    title: `${tracks[goal.track].name} ${model?.name}`,
    satisfied,
    checks: best.checks,
    // With a plan, its courses replace the ones that were only marked as planned.
    records: records.filter(({ state }) => !plan || state !== "planned").map(({ courseId, state, academicYear }) => ({
      name: courses[courseId].name,
      state: `${academicYear}년 ${recordStates[state]}`,
      counted: state === "completed" ? best.selectedIds.includes(courseId) ? "반영" : "반영 안 됨" : "완료 후 계산",
    })),
    open: plan ? [] : groupIds.flatMap((group) => {
      const count = best.open.filter((item) => item.group === group).length;
      return count ? [`${groups[group]} ${count}과목`] : [];
    }),
    terms: plan?.terms.filter(({ courses }) => courses.length > 0).map(({ id, courses: items }) => ({
      name: `${planningYear}년 ${roadmapTerms[id]}`,
      courses: items.map(({ courseId, credits }) => `${courses[courseId].name} (${credits}학점)`),
    })) ?? [],
    completion: plan ? `${planningYear}년 ${roadmapTerms[plan.completionTerm]}` : null,
    topics: satisfied ? ["이수 신청 기간과 제출 서류", "입력한 과목의 이수 인정 여부"] : [
      ...(irreplaceable.length ? [`대체할 수 없는 과목의 ${planningYear}년 개설 여부: ${irreplaceable.map((id) => courses[id].name).join(", ")}`] : []),
      ...(records.some(({ state }) => state === "completed") ? ["완료한 과목의 이수 인정 여부"] : []),
      ...(planned.length ? [`계획한 과목의 ${planningYear}년 개설 여부와 수업 시간`] : [`남은 과목의 ${planningYear}년 개설 여부`]),
      ...((planned.length ? planned.some(({ courseId }) => isIntensive(courseId)) : best.open.some(({ group }) => group.endsWith("Intensive")))
        ? ["몰입형 과정의 모집 일정과 선발 기준"] : []),
      `${completionRule.academicYear}학년도 이수 기준의 ${planningYear}학년도 적용 여부`,
    ],
  };
}
