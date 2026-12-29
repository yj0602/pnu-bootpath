import { describe, expect, it } from "vitest";
import { POST } from "../app/api/plan/route";
import { trackCourseIds, trackIds } from "./curriculum";
import { evaluateGoal, exampleRecords, type CourseRecord } from "./diagnosis";
import { defaultGoal, trackStages, type Goal } from "./goal";
import { generateRoadmap, overlaps, type RoadmapInput } from "./roadmap";

const example: RoadmapInput = {
  mode: "demo",
  goal: defaultGoal,
  records: [...exampleRecords],
  startTerm: "spring",
  targetTerm: "fall",
  creditsPerTerm: 6,
};

const completedPbl: CourseRecord = { courseId: "ai-sprint-pbl", academicYear: 2026, state: "completed" };

describe("학기별 로드맵", () => {
  it("한 학기만 선택하면 부족한 과목을 해당 학기에 배치하고 기존 예정 과목을 우선한다", () => {
    const records: CourseRecord[] = example.records.map((record) => record.state === "planned" ? { ...record, courseId: "computer-networks" } : record);
    const result = generateRoadmap({ ...example, records, startTerm: "fall" });

    expect(result).toMatchObject({
      status: "found",
      candidates: [
        { completionTerm: "fall", additionalCredits: 3, retainedPlannedCourses: 1, status: "conditional" },
        { completionTerm: "fall", additionalCredits: 3, retainedPlannedCourses: 0 },
      ],
    });
    if (result.status !== "found") throw new Error("로드맵이 필요합니다.");
    expect(result.candidates[0].terms).toMatchObject([{ id: "fall", courses: [{ courseId: "computer-networks" }] }]);
    expect(generateRoadmap({ ...example, records: [...records].reverse(), startTerm: "fall" })).toEqual(result);
  });

  it("학점 한도 아래에서 두 학기에 배치하고 동일 과목의 중복 분반을 제외한다", () => {
    const result = generateRoadmap({ ...example, records: [completedPbl], creditsPerTerm: 3 });

    if (result.status !== "found") throw new Error("로드맵이 필요합니다.");
    for (const candidate of result.candidates) {
      expect(candidate.completionTerm).toBe("fall");
      expect(candidate.terms.map(({ credits }) => credits)).toEqual([3, 0, 3]);
      const courseIds = candidate.terms.flatMap(({ courses }) => courses.map(({ courseId }) => courseId));
      expect(new Set(courseIds).size).toBe(2);
    }
  });

  it("수강 불가 시간에 걸리는 분반을 배제한다", () => {
    const result = generateRoadmap({ ...example, targetTerm: "spring", records: [completedPbl] });
    if (result.status !== "found") throw new Error("로드맵이 필요합니다.");

    expect(result.candidates).toHaveLength(1);
    expect(result.candidates.every(({ terms }) => terms[0].courses.some(({ courseId }) => courseId === "computer-algorithms"))).toBe(true);
    const blocked = { weekday: 0, start: "09:00", end: "11:15" };
    expect(generateRoadmap({ ...example, targetTerm: "spring", blockedSlot: blocked })).toMatchObject({
      status: "no_plan", reason: "time_conflict",
    });
    const later = generateRoadmap({ ...example, blockedSlot: blocked });
    expect(later).toHaveProperty("candidates.0.completionTerm", "fall");
    const adjacent = generateRoadmap({ ...example, targetTerm: "spring", blockedSlot: { ...blocked, start: "08:00", end: "10:00" } });
    expect(adjacent).toHaveProperty("candidates.0.retainedPlannedCourses", 1);
  });

  it("확정 여부와 기간·학점 제한에 따른 해 없음 사유를 구분한다", () => {
    expect(generateRoadmap({ ...example, records: [], targetTerm: "spring" })).toMatchObject({
      status: "no_plan", reason: "missing_pbl",
    });
    const summer: RoadmapInput = { ...example, records: [completedPbl], startTerm: "summer", targetTerm: "summer" };
    expect(generateRoadmap(summer)).toMatchObject({ status: "no_plan", reason: "missing_course" });
    expect(generateRoadmap({ ...summer, goal: { track: "physical-ai", stage: "intermediate" } })).toMatchObject({
      status: "no_plan", reason: "insufficient_candidates",
    });
    expect(generateRoadmap({ ...example, creditsPerTerm: 2 })).toMatchObject({
      status: "no_plan", reason: "credit_limit",
    });
    const records = example.records.map((record) => record.state === "planned" ? { ...record, state: "completed" as const, academicYear: 2026 } : record);
    expect(generateRoadmap({ ...example, records }).status).toBe("already_satisfied");
    const ongoing = records.map((record) => record.courseId === "machine-learning" ? { ...record, state: "in_progress" as const } : record);
    expect(generateRoadmap({ ...example, records: ongoing }).status).toBe("covered_by_in_progress");
  });

  it("내 기록용 후보에 예시 개설과 예시 시간이 들어가지 않는다", () => {
    const result = generateRoadmap({ ...example, mode: "manual" });
    if (result.status !== "found") throw new Error("로드맵이 필요합니다.");

    expect(result.candidates[0].terms[0].courses).toMatchObject([{ courseId: "machine-learning", timing: "unconfirmed" }]);
    for (const candidate of result.candidates) {
      expect(candidate.status).toBe("conditional");
      expect(candidate.terms.flatMap(({ courses }) => courses).every(({ meeting, id }) => !meeting && !id.startsWith("demo-"))).toBe(true);
    }
  });

  it("API가 반대 학기 범위, 허용되지 않은 학점 및 뒤집힌 시간을 거부한다", async () => {
    const post = (value: unknown) => POST(new Request("http://localhost/api/plan", {
      method: "POST",
      body: JSON.stringify(value),
    }));

    const valid = await post(example);
    expect(valid.status).toBe(200);
    expect(valid.headers.get("Cache-Control")).toBe("no-store");

    for (const input of [
      { ...example, startTerm: "fall", targetTerm: "spring" },
      { ...example, creditsPerTerm: 25 },
      { ...example, blockedSlot: { weekday: 0, start: "11:00", end: "09:00" } },
    ]) {
      expect((await post(input)).status).toBe(400);
    }
  });
});

describe("모든 트랙의 로드맵", () => {
  const goals = trackIds.flatMap((track) => trackStages(track).flatMap((stage) =>
    evaluateGoal({ track, stage }, []).routes.filter(({ closed }) => !closed).map(({ modelId: id }): [string, Goal] => [`${track} ${id}`, { track, stage, model: id }])));

  it.each(["manual", "demo"] as const)("%s 모드에서 모든 트랙과 모델의 유효한 계획을 만든다", (mode) => {
    for (const [name, goal] of goals) {
      const result = generateRoadmap({ mode, goal, records: [], startTerm: "spring", targetTerm: "winter", creditsPerTerm: 12 });
      if (result.status !== "found") throw new Error(`${name}: ${result.status}`);
      for (const candidate of result.candidates) {
        const planned = candidate.terms.flatMap(({ courses }) => courses);
        const records = planned.map(({ courseId }) => ({ courseId, academicYear: 2027 }));
        expect(candidate.modelId, name).toBe(goal.model);
        expect(evaluateGoal(goal, records).satisfied, name).toBe(true);
        for (const { id, courses } of candidate.terms) {
          for (const [index, { meeting }] of courses.entries()) {
            expect(courses.slice(index + 1).some((other) => meeting && other.meeting && overlaps(meeting, other.meeting)), name).toBe(false);
          }
          if (id === "summer" || id === "winter") expect(courses.some(({ fullTime }) => fullTime) ? courses.length : 1, name).toBe(1);
        }
      }
    }
  });

  it("클라우드 AI 중급형과 XR 초급형 계획에는 필수 과목이 항상 들어간다", () => {
    for (const [goal, required] of [
      [{ track: "cloud-ai", stage: "intermediate" }, "computer-algorithms"], [{ track: "xr", stage: "introductory" }, "ai-programming"],
    ] as const) {
      const result = generateRoadmap({ mode: "manual", goal, records: [], startTerm: "spring", targetTerm: "winter", creditsPerTerm: 12 });
      if (result.status !== "found") throw new Error("로드맵이 필요합니다.");
      expect(result.candidates.every(({ terms }) => terms.some(({ courses }) => courses.some(({ courseId }) => courseId === required)))).toBe(true);
    }
  });

  it("고급형은 서로 다른 이수 모델을 먼저 비교한다", () => {
    const result = generateRoadmap({ mode: "manual", goal: { track: "cloud-ai", stage: "advanced" }, records: [], startTerm: "spring", targetTerm: "winter", creditsPerTerm: 9 });
    if (result.status !== "found") throw new Error("로드맵이 필요합니다.");
    expect(result.candidates.map(({ modelId }) => modelId).sort()).toEqual(["advanced-2", "advanced-3", "advanced-5"]);
  });

  it("운영 시기를 모르는 과목보다 운영 이력이 있는 과목을 먼저 추천한다", () => {
    const result = generateRoadmap({ mode: "manual", goal: { track: "physical-ai", stage: "advanced", model: "advanced-3" }, records: [], startTerm: "spring", targetTerm: "winter", creditsPerTerm: 6 });
    if (result.status !== "found") throw new Error("로드맵이 필요합니다.");
    expect(result.candidates[0].unknownTerms).toBe(0);
    expect(result.candidates[0].id).toContain("on-device-ai-pbl-winter");
  });

  it("융합 AI 중급형은 몰입형 하나로 계획하고, 기간 밖이면 해 없음으로 응답한다", () => {
    const goal: Goal = { track: "convergence-ai", stage: "intermediate" };
    const result = generateRoadmap({ ...example, mode: "manual", goal, records: [] });
    expect(result).toHaveProperty("candidates.0.id", "nvidia-deep-learning-pbl-summer");
    expect(generateRoadmap({ ...example, mode: "manual", goal, records: [], targetTerm: "spring" }))
      .toMatchObject({ status: "no_plan", reason: "insufficient_candidates" });
  });

  it("개설되지 않는 중급 몰입형은 새로 계획하지 않고, 이수한 기록만 이어 쓴다", () => {
    const goal: Goal = { track: "cloud-ai", stage: "advanced", model: "advanced-1" };
    const input = { mode: "manual", goal, startTerm: "spring", targetTerm: "winter", creditsPerTerm: 12 } as const;
    expect(generateRoadmap({ ...input, records: [] })).toMatchObject({ status: "no_plan", reason: "insufficient_candidates" });
    const result = generateRoadmap({ ...input, records: [{ courseId: "nvidia-deep-learning-pbl", state: "completed", academicYear: 2026 }] });
    if (result.status !== "found") throw new Error("로드맵이 필요합니다.");
    const planned = result.candidates[0].terms.flatMap(({ courses }) => courses.map(({ courseId }) => courseId));
    expect(planned).toHaveLength(2);
    expect(planned).toContain("cloud-ai-pbl");
    expect(planned).not.toContain("nvidia-deep-learning-pbl");
  });

  it("목표 트랙에 없는 과목의 잠금은 유지할 수 없다고 응답한다", () => {
    const lock = { offeringId: "computer-networks-fall", status: "applied", manualLock: false, releasedDefaultLock: false } as const;
    expect(generateRoadmap({ ...example, mode: "manual", goal: { track: "industrial-ai", stage: "intermediate" }, records: [], commitments: [lock] }))
      .toMatchObject({ status: "no_plan", reason: "locked_conflict", conflicts: [lock] });
  });

  it("기록이 많은 고급형도 빠르게 계산한다", () => {
    const start = performance.now();
    for (const track of trackIds.filter((id) => id !== "convergence-ai")) {
      const old = [...trackCourseIds(track, "intermediateCourse"), ...trackCourseIds(track, "advancedCourse")].filter((id) => id !== "ai-sprint-pbl").slice(0, 5)
        .map((courseId): CourseRecord => ({ courseId, state: "completed", academicYear: 2025 }));
      for (const records of [[], old]) generateRoadmap({ mode: "manual", goal: { track, stage: "advanced" }, records, startTerm: "spring", targetTerm: "winter", creditsPerTerm: 24 });
    }
    expect((performance.now() - start) / 12).toBeLessThan(400);
  });
});
