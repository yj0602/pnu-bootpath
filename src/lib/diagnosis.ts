import { z } from "zod";
import { evaluateModelCombination, groupIds, groups, satisfiesPbl, type Group, type Model } from "./completion-models";
import { courseIds, courses, isClosedGroup, trackCourseIds, type CourseId, type TrackId } from "./curriculum";
import { defaultGoal, goalModels, goalSchema, requiredCourseIds, type Goal } from "./goal";

export const completionRule = {
  academicYear: 2026,
  sourceCheckedOn: "2026-12-28",
  version: "bootcamp-2026-v4",
} as const;

export const planningYear = 2027;

const { academicYear: ruleYear } = completionRule;

const courseRecordSchema = z.object({
  courseId: z.enum(courseIds),
  state: z.enum(["completed", "in_progress", "planned"]),
  academicYear: z.number().int().min(2000).max(planningYear),
}).strict().refine(
  // Plans saved before the roadmap year was separated carry the rule year.
  ({ state, academicYear }) => state === "planned" ? academicYear >= ruleYear
    : state === "in_progress" ? academicYear === ruleYear : academicYear <= ruleYear,
  { message: "과목 상태에 맞는 수강 학년도를 입력해야 합니다." },
).refine(
  ({ courseId, academicYear }) => courseId !== "ai-sprint-pbl" || academicYear >= ruleYear,
  { message: "확인한 AI 스프린트 PBL은 2026학년도 회차입니다." },
);

export const courseRecordsSchema = z.array(courseRecordSchema).max(courseIds.length).refine(
  (records) => new Set(records.map((record) => record.courseId)).size === records.length,
  "한 과목에는 기록을 한 번만 입력할 수 있습니다.",
);

export const diagnosisInputSchema = z.object({
  mode: z.enum(["manual", "demo"]),
  goal: goalSchema.default(defaultGoal),
  records: courseRecordsSchema,
}).strict();

export type CourseRecord = z.infer<typeof courseRecordSchema>;
export type DiagnosisInput = z.infer<typeof diagnosisInputSchema>;
type EvaluatedRecord = Pick<CourseRecord, "courseId" | "academicYear">;

export const exampleRecords = [
  { courseId: "ai-sprint-pbl", state: "completed", academicYear: 2026 },
  { courseId: "computer-algorithms", state: "completed", academicYear: 2026 },
  { courseId: "computer-networks", state: "planned", academicYear: planningYear },
] as const satisfies readonly CourseRecord[];

// The notice counts one intensive course as three courses in the recent-year ratio.
function yearWeight(group: Group) {
  return group === "intermediateIntensive" || group === "advancedIntensive" ? 3 : 1;
}

type Usage = { group: Group; need: number; used: EvaluatedRecord[]; openCount: number; unrecorded: CourseId[] };
type Filled = { usage: Usage[]; unmet: number };

// Courses that are not finished yet stay open, except in closed groups where only a known record keeps them open.
function recordsByGroup(model: Model, trackId: TrackId, records: readonly EvaluatedRecord[], known: readonly EvaluatedRecord[] = records) {
  return groupIds.filter((group) => model.counts[group]).map((group) => {
    const ids = trackCourseIds(trackId, group);
    return {
      group,
      required: requiredCourseIds(trackId, model).filter((id) => ids.includes(id)),
      need: model.counts[group] ?? 0,
      recorded: records.filter(({ courseId }) => ids.includes(courseId))
        .sort((left, right) => right.academicYear - left.academicYear || left.courseId.localeCompare(right.courseId)),
      unrecorded: ids.filter((id) => !records.some(({ courseId }) => courseId === id) &&
        (!isClosedGroup(trackId, group) || known.some(({ courseId }) => courseId === id))),
    };
  });
}

type GroupRecords = ReturnType<typeof recordsByGroup>;

function hasPbl(model: Model, usage: readonly Pick<Usage, "group" | "used">[]) {
  return !model.pbl || usage.some(({ group, used }) =>
    used.some(({ courseId }) => satisfiesPbl(model, { group, pbl: courses[courseId].pbl })));
}

// Newest records first, after the courses that must be included.
function takeRecords(recorded: EvaluatedRecord[], count: number, required: readonly CourseId[]) {
  const isRequired = ({ courseId }: EvaluatedRecord) => required.includes(courseId);
  return [...recorded.filter(isRequired), ...recorded.filter((record) => !isRequired(record))].slice(0, count);
}

function missingCourses(required: readonly CourseId[], used: readonly EvaluatedRecord[]) {
  return required.filter((id) => !used.some(({ courseId }) => courseId === id));
}

function recentYears(usage: readonly Usage[]) {
  let recent = 0;
  let total = 0;
  for (const { group, need, used, openCount } of usage) {
    recent += (used.filter(({ academicYear }) => academicYear >= ruleYear).length + openCount) * yearWeight(group);
    total += need * yearWeight(group);
  }
  return { recent, required: Math.ceil(total / 2) };
}

// Fill the model with a given number of records per group. The rest are new courses taken from now on.
function fill(model: Model, byGroup: GroupRecords, keep: readonly number[]): Filled | null {
  const pblRecords = model.pbl ? byGroup.flatMap(({ group, recorded }) => recorded
    .filter(({ courseId }) => satisfiesPbl(model, { group, pbl: courses[courseId].pbl })).map(({ courseId }) => courseId)) : [];
  let fallback: Filled | null = null;
  for (const pbl of [undefined, ...pblRecords]) {
    const usage = byGroup.map(({ group, need, required, recorded, unrecorded }, index) => {
      const used = takeRecords(recorded, keep[index], pbl ? [...required, pbl] : required);
      return { group, need, unrecorded, used, openCount: need - keep[index], missing: missingCourses(required, used) };
    });
    // A mandatory course must be among the records used or still possible to take in an open slot.
    if (usage.some(({ missing, openCount, unrecorded }) => missing.length > openCount || missing.some((id) => !unrecorded.includes(id)))) continue;
    const unmet = usage.reduce((total, { missing }) => total + missing.length, 0);
    const { recent, required: requiredRecent } = recentYears(usage);
    if (recent < requiredRecent) continue;
    if (hasPbl(model, usage)) return { usage, unmet };
    const openPbl = usage.some(({ group, openCount, unrecorded, missing }) =>
      (openCount > missing.length ? unrecorded : missing).some((id) => satisfiesPbl(model, { group, pbl: courses[id].pbl })));
    if (openPbl) fallback ??= { usage, unmet: unmet + 1 };
  }
  return fallback;
}

function keepOptions(byGroup: GroupRecords): number[][] {
  return byGroup.reduce<number[][]>((rows, { need, recorded, unrecorded }) => {
    const most = Math.min(need, recorded.length);
    const least = Math.max(0, need - unrecorded.length);
    return rows.flatMap((row) => Array.from({ length: Math.max(0, most - least + 1) }, (_, index) => [...row, most - index]));
  }, [[]]);
}

// True only when the records alone complete the model.
export function completesModel(model: Model, trackId: TrackId, records: readonly EvaluatedRecord[]) {
  const byGroup = recordsByGroup(model, trackId, records);
  if (byGroup.some(({ need, recorded }) => recorded.length < need)) return false;
  return fill(model, byGroup, byGroup.map(({ need }) => need)) !== null;
}

// The combination that leaves the fewest new courses for one model.
export function evaluateModel(model: Model, trackId: TrackId, records: readonly EvaluatedRecord[], known?: readonly EvaluatedRecord[]) {
  const byGroup = recordsByGroup(model, trackId, records, known);
  let best: Filled | null = null;
  let fewest = Infinity;
  for (const keep of keepOptions(byGroup)) {
    const open = byGroup.reduce((total, { need }, index) => total + need - keep[index], 0);
    if (open > fewest || (open === fewest && best?.unmet === 0)) continue;
    const filled = fill(model, byGroup, keep);
    if (!filled || (open === fewest && best && filled.unmet >= best.unmet)) continue;
    best = filled;
    fewest = open;
  }

  // Without a feasible combination, show the closest records so that the unmet rule stays visible.
  const usage = best?.usage ?? byGroup.map(({ group, need, required, recorded, unrecorded }) => {
    const pbl = recorded.find(({ courseId }) => satisfiesPbl(model, { group, pbl: courses[courseId].pbl }));
    const used = takeRecords(recorded, need, pbl ? [...required, pbl.courseId] : required);
    return { group, need, unrecorded, used, openCount: need - used.length };
  });
  const pblMet = hasPbl(model, usage);
  const required = requiredCourseIds(trackId, model);
  const missingIds = missingCourses(required, usage.flatMap(({ used }) => used));
  const open = usage.flatMap(({ group, openCount, unrecorded }) => {
    // Name a course only when it is mandatory or there is no other choice left in its group.
    const named = unrecorded.length === openCount ? unrecorded : missingIds.filter((id) => unrecorded.includes(id));
    return Array.from({ length: openCount }, (_, index) => ({ group, courseId: named[index] as CourseId | undefined }));
  });
  const used = usage.flatMap(({ group, used }) => used.map(({ courseId }) => ({ id: courseId, group, pbl: courses[courseId].pbl })));
  const takenYears = recentYears(usage.map((item) => ({ ...item, openCount: 0 })));
  const recentMet = takenYears.recent >= takenYears.required;
  const { countsMet, pblMet: combinationPblMet } = evaluateModelCombination(model, used);

  const singleCourse = usage.reduce((total, { need }) => total + need, 0) === 1;

  const checks = [
    ...usage.map(({ group, need, used }) => ({
      id: group as string, label: `${groups[group]} ${need}과목`, met: used.length === need, value: `${used.length}/${need}`,
    })),
    ...required.map((id) => {
      const met = !missingIds.includes(id);
      return { id: id as string, label: `${courses[id].name} 포함`, met, value: met ? "완료" : "필요" };
    }),
    ...(model.pbl === "advancedCourse" ? [{
      id: "pbl", label: "고급 교과형 PBL 1과목 포함", met: pblMet, value: pblMet ? "완료" : "필요",
    }] : []),
    singleCourse ? {
      id: "recent", met: recentMet, label: `${ruleYear}년 이후 수강`, value: recentMet ? "완료" : "필요",
    } : {
      id: "recent", met: recentMet,
      label: `${ruleYear}년 이후 수강 절반 이상${usage.some(({ group }) => yearWeight(group) > 1) ? " (몰입형은 3과목으로 계산)" : ""}`,
      value: `${Math.min(takenYears.recent, takenYears.required)}/${takenYears.required}`,
    },
  ];

  return {
    modelId: model.id,
    satisfied: countsMet && combinationPblMet && missingIds.length === 0 && recentMet,
    feasible: best !== null,
    // The model needs a course that is not offered to this track and is not on record either.
    closed: byGroup.some(({ group, recorded, unrecorded }) => isClosedGroup(trackId, group) && !recorded.length && !unrecorded.length),
    remaining: open.length,
    needsPbl: Boolean(model.pbl) && !pblMet,
    missingIds,
    selectedIds: used.map(({ id }) => id),
    open,
    checks,
  };
}

export type ModelProgress = ReturnType<typeof evaluateModel>;

// Any one model of the goal is enough. The best route is the one with the fewest courses left.
// `known` adds courses in progress or planned, which keep their route open without counting as finished.
export function evaluateGoal(goal: Goal, records: readonly EvaluatedRecord[], known?: readonly EvaluatedRecord[]) {
  const routes = goalModels(goal).map((model) => evaluateModel(model, goal.track, records, known));
  const [best] = [...routes].sort((left, right) =>
    Number(right.feasible) - Number(left.feasible) || Number(left.closed) - Number(right.closed) || left.remaining - right.remaining);
  return { satisfied: best.satisfied, best, routes };
}

export function diagnose(input: DiagnosisInput) {
  const { records, mode, goal } = diagnosisInputSchema.parse(input);
  return {
    mode,
    goal,
    ruleVersion: completionRule.version,
    current: evaluateGoal(goal, records.filter((record) => record.state === "completed"), records),
    projected: evaluateGoal(goal, records),
    includesUncompletedRecords: records.some((record) => record.state !== "completed"),
  };
}

export type Diagnosis = ReturnType<typeof diagnose>;
