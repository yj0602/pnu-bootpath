import { mkdirSync, writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { courses, isClosedGroup, trackCourseIds, trackIds, tracks } from "../src/lib/curriculum";
import { groupIds, stages } from "../src/lib/completion-models";
import type { CourseRecord } from "../src/lib/diagnosis";
import { trackStages, type Goal } from "../src/lib/goal";
import { generateRoadmap, type RoadmapInput } from "../src/lib/roadmap";
import { exampleOfferings, manualOfferings, termIds, type Offering } from "../src/lib/roadmap-catalog";
import { planningWindow } from "../src/lib/roadmap-view";
import { changes, endOf, everyPlan, meetsGoal, rank, withinLimits } from "./oracle";

const studentsPerGoal = Number(process.env.STUDENTS ?? 40);

// A fixed seed gives the same made-up students on every run.
let state = 20270117;
function random() {
  state = (state + 0x6d2b79f5) | 0;
  let value = Math.imul(state ^ (state >>> 15), 1 | state);
  value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
  return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
}

function student({ track }: Goal, index: number): CourseRecord[] {
  if (index === 0) return [];
  const share = 0.1 + random() * 0.5;
  return groupIds.flatMap((group) => trackCourseIds(track, group).flatMap((courseId): CourseRecord[] => {
    if (random() >= (isClosedGroup(track, group) ? share / 3 : share)) return [];
    if (random() < 0.2) return [{ courseId, state: "in_progress", academicYear: 2026 }];
    return [{ courseId, state: "completed", academicYear: courseId === "ai-sprint-pbl" ? 2026 : 2023 + Math.floor(random() * 4) }];
  }));
}

// before: the cancellation is known before enrolment. during: it is known when that term starts.
// clash: another weekly commitment takes the class time.
type Scenario = "before" | "during" | "clash";

const empty = () => ({
  cases: 0, solved: 0, onTime: 0, noPlan: 0,
  missed: 0, invalid: 0, notMinimal: 0,
  otherCourses: 0, keptAll: 0, scratchKeptAll: 0, lost: 0, scratchLost: 0, scratchDelayLess: 0, milliseconds: [] as number[],
});
type Tally = ReturnType<typeof empty>;

const coursesOf = (plan: { terms: { courses: Offering[] }[] }) => plan.terms.flatMap((term) => term.courses);

it("모든 트랙에서 과목 하나를 못 듣게 하고 다시 계획한다", () => {
  const totals: Record<Scenario, Tally> = { before: empty(), during: empty(), clash: empty() };
  const byStage: Record<string, Tally> = {};
  const byTrack: Record<string, Tally> = {};
  const byOption: Record<string, Tally> = {};
  const hopeless: Record<string, number> = {};
  const students = { total: 0, done: 0, noPlan: 0, planned: 0 };
  const plans = { compared: 0, mismatched: 0 };
  const problems: string[] = [];

  function compare(scenario: Scenario, option: number, goal: Goal, input: RoadmapInput, before: Offering[], lost: Offering, possible: Offering[][]) {
    const started = performance.now();
    const result = generateRoadmap(input);
    const elapsed = performance.now() - started;
    const label = `${scenario} ${goal.track} ${goal.stage} ${lost.id} ${JSON.stringify(input.records)}`;
    const tallies = [totals[scenario], ...(scenario === "before" ? [
      byStage[stages[goal.stage]] ??= empty(), byTrack[tracks[goal.track].name] ??= empty(),
      byOption[option === 0 ? "첫 번째 후보" : "다른 후보"] ??= empty(),
    ] : [])];
    const add = (key: Exclude<keyof Tally, "milliseconds">, amount: number | boolean) => { for (const tally of tallies) tally[key] += Number(amount); };
    add("cases", 1);
    for (const tally of tallies) tally.milliseconds.push(elapsed);

    if (result.status !== "found") {
      add("noPlan", 1);
      add("missed", possible.length > 0);
      if (possible.length || result.status !== "no_plan") problems.push(`놓친 대안: ${label}`);
      if (scenario === "before") hopeless[courses[lost.courseId].name] = (hopeless[courses[lost.courseId].name] ?? 0) + 1;
      return;
    }
    const after = coursesOf(result.candidates[0]);
    const taken = [...input.records, ...after.map(({ courseId }) => ({ courseId, academicYear: 2027 }))];
    const valid = meetsGoal(goal, taken) && withinLimits(after, input) && possible.some((plan) =>
      plan.length === after.length && plan.every(({ id }) => after.some((course) => course.id === id)));
    add("solved", 1);
    add("invalid", !valid);
    if (!valid) problems.push(`잘못된 계획: ${label}`);

    const cost = changes(before, after);
    const least = Math.min(...possible.map((plan) => rank(changes(before, plan))));
    add("onTime", cost.delay === 0);
    add("notMinimal", rank(cost) !== least);
    if (rank(cost) !== least) problems.push(`최소 변경 아님: ${label}`);

    // The same planner without any memory of the original plan.
    const scratch = generateRoadmap({ ...input, preserveOfferingIds: undefined });
    if (scratch.status !== "found") throw new Error("같은 조건에서 새 계획이 필요합니다.");
    const remaining = before.filter(({ id }) => id !== lost.id);
    const gone = (plan: Offering[]) => remaining.filter(({ id }) => !plan.some((course) => course.id === id)).length;
    const fresh = coursesOf(scratch.candidates[0]);
    add("otherCourses", remaining.length);
    add("lost", gone(after));
    add("scratchLost", gone(fresh));
    add("keptAll", gone(after) === 0);
    add("scratchKeptAll", gone(fresh) === 0);
    add("scratchDelayLess", endOf(fresh) < endOf(after));
  }

  for (const track of trackIds) for (const stage of trackStages(track)) for (let index = 0; index < studentsPerGoal; index += 1) {
    const goal: Goal = { track, stage };
    const records = student(goal, index);
    const base = { goal, records, ...planningWindow(goal) };
    students.total += 1;

    for (const mode of ["manual", "demo"] as const) {
      const input: RoadmapInput = { ...base, mode };
      const catalog = mode === "manual" ? manualOfferings : exampleOfferings;
      const original = generateRoadmap(input);
      if (original.status === "already_satisfied" || original.status === "covered_by_in_progress") {
        if (mode === "manual") students.done += 1;
        if (!meetsGoal(goal, records)) problems.push(`이수 판정 불일치: ${track} ${stage} ${JSON.stringify(records)}`);
        continue;
      }
      if (meetsGoal(goal, records)) problems.push(`이수 판정 불일치: ${track} ${stage} ${JSON.stringify(records)}`);
      const all = everyPlan(goal, records, catalog, input);
      plans.compared += 1;
      if ((original.status === "found") !== all.length > 0) {
        plans.mismatched += 1;
        problems.push(`첫 계획 불일치: ${mode} ${track} ${stage} ${JSON.stringify(records)}`);
      }
      if (mode === "manual") students[original.status === "found" ? "planned" : "noPlan"] += 1;
      if (original.status !== "found") continue;

      // The student may have chosen any of the plans on the screen.
      for (const [option, before] of original.candidates.map(coursesOf).entries()) for (const lost of before) {
        const preserveOfferingIds = before.map(({ id }) => id);
        if (mode === "demo") {
          const slot = lost.meeting!;
          const free = all.filter((plan) => !plan.some(({ termId, meeting }) => termId === lost.termId && meeting &&
            meeting.weekday === slot.weekday && meeting.start < slot.end && slot.start < meeting.end));
          compare("clash", option, goal, { ...input, preserveOfferingIds, simulatedBlocks: [{ termId: lost.termId, slot }] }, before, lost, free);
          continue;
        }
        const cancelled = { ...input, preserveOfferingIds, excludedOfferingIds: [lost.id] };
        compare("before", option, goal, cancelled, before, lost, all.filter((plan) => !plan.some(({ id }) => id === lost.id)));

        // The earlier terms are over: their courses are finished, and nothing can be added there.
        const isPast = ({ termId }: Offering) => termIds.indexOf(termId) < termIds.indexOf(lost.termId);
        const past = before.filter(isPast);
        const later = before.filter((course) => !isPast(course));
        const during: RoadmapInput = {
          ...cancelled, startTerm: lost.termId, preserveOfferingIds: later.map(({ id }) => id),
          records: [...records, ...past.map(({ courseId }): CourseRecord => ({ courseId, state: "completed", academicYear: 2026 }))],
        };
        compare("during", option, goal, during, later, lost,
          everyPlan(goal, during.records, catalog.filter(({ id }) => id !== lost.id), during));
      }
    }
  }

  const summary = (tally: Tally) => {
    const times = tally.milliseconds.toSorted((left, right) => left - right);
    return { ...tally, milliseconds: { median: Number(times[Math.floor(times.length / 2)].toFixed(1)), p95: Number(times[Math.floor(times.length * 0.95)].toFixed(1)), max: Number(times.at(-1)!.toFixed(1)) } };
  };
  const all = (tallies: Record<string, Tally>) => Object.fromEntries(Object.entries(tallies).map(([key, tally]) => [key, summary(tally)]));
  mkdirSync("evaluation/results", { recursive: true });
  writeFileSync("evaluation/results/replan.json", `${JSON.stringify({
    studentsPerGoal, students, plans, scenarios: all(totals), byStage: all(byStage), byTrack: all(byTrack), byOption: all(byOption),
    hopeless: Object.fromEntries(Object.entries(hopeless).sort(([, left], [, right]) => right - left)),
    problems: problems.length,
  }, null, 2)}\n`);
  expect(problems.slice(0, 10)).toEqual([]);
});
