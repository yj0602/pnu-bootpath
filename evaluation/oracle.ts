import { groupIds, type Model } from "../src/lib/completion-models";
import { courses, isClosedGroup, trackCourseIds, type CourseId } from "../src/lib/curriculum";
import { goalModels, requiredCourseIds, type Goal } from "../src/lib/goal";
import { termIds, type Offering, type TermId, type WeeklySlot } from "../src/lib/roadmap-catalog";

// A second, deliberately simple planner that lists every possible plan. It shares the course data and
// the model table with the app, but none of its planning, judging or replanning code.

export type Taken = { courseId: CourseId; academicYear: number };
export type Limits = { startTerm: TermId; targetTerm: TermId; creditsPerTerm: number };

function pick<T>(items: readonly T[], count: number): T[][] {
  if (count === 0) return [[]];
  return items.flatMap((item, index) => pick(items.slice(index + 1), count - 1).map((rest) => [item, ...rest]));
}

function modelMet(goal: Goal, model: Model, taken: readonly Taken[]) {
  const needed = groupIds.filter((group) => model.counts[group]);
  const pools = needed.map((group) => taken.filter(({ courseId }) => trackCourseIds(goal.track, group).includes(courseId)));
  if (pools.some((pool, index) => pool.length < model.counts[needed[index]]!)) return false;
  const required = requiredCourseIds(goal.track, model);

  const search = (index: number, used: { taken: Taken; weight: number; advanced: boolean }[]): boolean => {
    if (index < needed.length) {
      const group = needed[index];
      const weight = group.endsWith("Intensive") ? 3 : 1;
      return pick(pools[index], model.counts[group]!).some((set) =>
        search(index + 1, [...used, ...set.map((item) => ({ taken: item, weight, advanced: group === "advancedCourse" }))]));
    }
    const total = used.reduce((sum, { weight }) => sum + weight, 0);
    const recent = used.reduce((sum, { taken: { academicYear }, weight }) => sum + (academicYear >= 2026 ? weight : 0), 0);
    return recent * 2 >= total && required.every((id) => used.some(({ taken: { courseId } }) => courseId === id)) &&
      (model.pbl !== "advancedCourse" || used.some(({ taken: { courseId }, advanced }) => advanced && courses[courseId].pbl));
  };
  return search(0, []);
}

export function meetsGoal(goal: Goal, taken: readonly Taken[]) {
  return goalModels(goal).some((model) => modelMet(goal, model, taken));
}

const clash = (a: WeeklySlot, b: WeeklySlot) => a.weekday === b.weekday && a.start < b.end && b.start < a.end;

function sameTermConflict(a: Offering, b: Offering) {
  if (a.termId !== b.termId) return false;
  if ((a.termId === "summer" || a.termId === "winter") && (a.fullTime || b.fullTime)) return true;
  return Boolean(a.meeting && b.meeting && clash(a.meeting, b.meeting));
}

export function withinLimits(plan: readonly Offering[], { startTerm, targetTerm, creditsPerTerm }: Limits) {
  return new Set(plan.map(({ courseId }) => courseId)).size === plan.length &&
    plan.every(({ termId }) => termIds.indexOf(termId) >= termIds.indexOf(startTerm) && termIds.indexOf(termId) <= termIds.indexOf(targetTerm)) &&
    termIds.every((term) => plan.filter(({ termId }) => termId === term).reduce((sum, { credits }) => sum + credits, 0) <= creditsPerTerm) &&
    plan.every((a, index) => plan.slice(index + 1).every((b) => !sameTermConflict(a, b)));
}

const taking = (records: readonly Taken[], plan: readonly Offering[]): Taken[] =>
  [...records, ...plan.map(({ courseId }) => ({ courseId, academicYear: 2027 }))];

// Every plan that reaches the goal and has no course that could simply be dropped.
export function everyPlan(goal: Goal, records: readonly Taken[], catalog: readonly Offering[], limits: Limits): Offering[][] {
  const open = groupIds.filter((group) => !isClosedGroup(goal.track, group)).flatMap((group) => trackCourseIds(goal.track, group));
  const offerings = catalog.filter(({ courseId }) => open.includes(courseId) && !records.some((record) => record.courseId === courseId));
  const plans: Offering[][] = [];
  const extend = (plan: Offering[], from: number) => {
    if (plan.length && meetsGoal(goal, taking(records, plan))) {
      // More courses never undo a finished goal, so longer plans on this branch only add load.
      if (plan.every((course) => !meetsGoal(goal, taking(records, plan.filter((kept) => kept !== course))))) plans.push(plan);
      return;
    }
    for (let index = from; index < offerings.length; index += 1) {
      const next = [...plan, offerings[index]];
      if (withinLimits(next, limits)) extend(next, index + 1);
    }
  };
  extend([], 0);
  return plans;
}

export const endOf = (plan: readonly Offering[]) => Math.max(...plan.map(({ termId }) => termIds.indexOf(termId)));

// Terms of delay, original courses given up, then entries that differ from the original plan.
export function changes(before: readonly Offering[], after: readonly Offering[]) {
  return {
    delay: Math.max(0, endOf(after) - endOf(before)),
    dropped: before.filter(({ courseId }) => !after.some((course) => course.courseId === courseId)).length,
    edits: before.filter(({ id }) => !after.some((course) => course.id === id)).length +
      after.filter(({ id }) => !before.some((course) => course.id === id)).length,
  };
}

export const rank = ({ delay, dropped, edits }: ReturnType<typeof changes>) => delay * 10_000 + dropped * 100 + edits;
