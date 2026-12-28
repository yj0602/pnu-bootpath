import { describe, expect, it } from "vitest";
import { POST } from "../app/api/diagnose/route";
import { courses, trackCourseIds, trackIds, type CourseId } from "./curriculum";
import { diagnose, diagnosisInputSchema, evaluateGoal, exampleRecords, type CourseRecord } from "./diagnosis";
import { changeGoal, defaultGoal, goalFromQuery, goalSchema, trackModels, trackStages, type Goal } from "./goal";

function completed(courseId: CourseId, academicYear = 2026): CourseRecord {
  return { courseId, academicYear, state: "completed" };
}

function current(goal: Goal, records: CourseRecord[]) {
  return diagnose({ mode: "manual", goal, records }).current;
}

const intermediate = defaultGoal;
const cloudAdvanced: Goal = { track: "cloud-ai", stage: "advanced" };

describe("중급형 1", () => {
  it("기이수와 예정 과목의 결과를 구분한다", () => {
    const result = diagnose({ mode: "demo", goal: intermediate, records: [...exampleRecords] });
    expect(result.current).toMatchObject({ satisfied: false, best: { modelId: "intermediate-1", remaining: 1 } });
    expect(result.projected).toMatchObject({ satisfied: true, best: { remaining: 0 } });
    expect(result.includesUncompletedRecords).toBe(true);
  });

  it("다른 인정 과목을 세 과목 이수해도 AI 스프린트 PBL이 남는다", () => {
    const { satisfied, best } = current(intermediate, [completed("computer-algorithms"), completed("computer-networks"), completed("machine-learning")]);
    expect(satisfied).toBe(false);
    expect(best).toMatchObject({ remaining: 1, needsPbl: true, open: [{ group: "intermediateCourse", courseId: "ai-sprint-pbl" }] });
  });

  it("세 과목 중 2026년 수강분이 두 과목이면 충족하고 한 과목이면 부족하다", () => {
    const old = completed("computer-algorithms", 2025);
    expect(current(intermediate, [completed("ai-sprint-pbl"), old, completed("computer-networks")]).satisfied).toBe(true);
    expect(current(intermediate, [completed("ai-sprint-pbl"), old, completed("computer-networks", 2025)]))
      .toMatchObject({ satisfied: false, best: { feasible: true, remaining: 1, needsPbl: false } });
  });

  it("새로 들을 과목이 없고 2025년 기록만 남으면 충족할 수 없다고 표시한다", () => {
    const { best } = current(intermediate, [
      completed("ai-sprint-pbl"),
      ...(["computer-algorithms", "computer-networks", "machine-learning", "data-mining"] as const).map((id) => completed(id, 2025)),
    ]);
    expect(best.feasible).toBe(false);
    expect(best.checks.find(({ id }) => id === "recent")).toMatchObject({ met: false, value: "1/2" });
  });

  it("후보가 세 과목보다 많으면 유효한 조합을 고르고 입력 순서에 영향받지 않는다", () => {
    const records = [
      completed("computer-algorithms", 2025), completed("computer-networks", 2025),
      completed("machine-learning"), completed("ai-sprint-pbl"), completed("data-mining"),
    ];
    const result = current(intermediate, records);
    expect(result).toMatchObject({ satisfied: true, best: { selectedIds: ["ai-sprint-pbl", "computer-algorithms", "data-mining"] } });
    expect(current(intermediate, [...records].reverse())).toEqual(result);
  });
});

describe("AI 스프린트 PBL 없이 이수하는 경우", () => {
  it("융합 AI 중급형은 중급 몰입형 한 과목으로 충족한다", () => {
    const goal: Goal = { track: "convergence-ai", stage: "intermediate" };
    expect(current(goal, [completed("nvidia-deep-learning-pbl")])).toMatchObject({ satisfied: true, best: { modelId: "intermediate-2" } });
    expect(current(goal, [completed("nvidia-deep-learning-pbl", 2025)]).satisfied).toBe(false);
    expect(current(goal, [completed("ai-sprint-pbl")]).satisfied).toBe(false);
  });

  it("고급형 3의 중급 교과형 세 과목에는 스프린트가 없어도 된다", () => {
    expect(current(cloudAdvanced, [
      completed("intro-ai"), completed("computer-algorithms"), completed("computer-networks"), completed("machine-learning"), completed("cloud-ai-pbl"),
    ])).toMatchObject({ satisfied: true, best: { modelId: "advanced-3" } });
  });

  it("고급형 5는 다른 교과형 PBL로도 충족하고, PBL이 없으면 충족하지 않는다", () => {
    const base = [
      completed("intro-ai"), completed("computer-algorithms"), completed("computer-networks"), completed("machine-learning"),
      completed("cloud-computing"), completed("quantum-computing"),
    ];
    const goal: Goal = { ...cloudAdvanced, model: "advanced-5" };
    expect(current(goal, base).best).toMatchObject({ remaining: 1, needsPbl: true });
    expect(current(goal, [...base, completed("iot-platform")]).satisfied).toBe(true);

    const xr: Goal = { track: "xr", stage: "advanced", model: "advanced-5" };
    const withoutPbl = (["intro-ai", "computer-algorithms", "machine-learning", "data-mining", "computer-graphics", "virtual-reality", "human-computer-interaction"] as const)
      .map((id) => completed(id));
    expect(current(xr, withoutPbl).best).toMatchObject({ satisfied: false, remaining: 1, needsPbl: true });
    expect(current(xr, [...withoutPbl, completed("capstone-design")]).satisfied).toBe(true);
  });
});

describe("학교 이수 가이드의 트랙별 필수 과목", () => {
  const withoutAlgorithms = [completed("ai-sprint-pbl"), completed("computer-networks"), completed("machine-learning")];

  it("클라우드 AI 중급형 1에는 컴퓨터알고리즘이 있어야 하고 다른 트랙에는 없어도 된다", () => {
    expect(current(intermediate, withoutAlgorithms)).toMatchObject({
      satisfied: false, best: { remaining: 1, missingIds: ["computer-algorithms"], open: [{ courseId: "computer-algorithms" }] },
    });
    expect(current(intermediate, [...withoutAlgorithms, completed("computer-algorithms", 2025)]).satisfied).toBe(true);
    expect(current({ track: "physical-ai", stage: "intermediate" }, withoutAlgorithms).satisfied).toBe(true);
    expect(current(intermediate, []).best.open.map(({ courseId }) => courseId)).toEqual(["ai-sprint-pbl", "computer-algorithms", undefined]);
  });

  it("고급형 3에는 컴퓨터알고리즘을 요구하지 않는다", () => {
    expect(current(cloudAdvanced, [
      completed("intro-ai"), completed("computer-networks"), completed("machine-learning"), completed("data-mining"), completed("cloud-ai-pbl"),
    ]).satisfied).toBe(true);
  });

  it("XR 초급형은 AI프로그래밍만 인정하고 고급형의 초급 과목은 둘 다 인정한다", () => {
    const xr: Goal = { track: "xr", stage: "introductory" };
    expect(current(xr, [completed("intro-ai")])).toMatchObject({ satisfied: false, best: { remaining: 1, missingIds: ["ai-programming"] } });
    expect(current(xr, [completed("ai-programming")]).satisfied).toBe(true);
    expect(current({ track: "cloud-ai", stage: "introductory" }, [completed("intro-ai")]).satisfied).toBe(true);
    expect(current({ track: "xr", stage: "advanced" }, [completed("intro-ai"), completed("nvidia-deep-learning-pbl"), completed("xr-pbl")]).satisfied).toBe(true);
  });

  it("고급형 5의 PBL은 가이드에 적힌 고급 교과형 과목이다", () => {
    const listed = Object.fromEntries(trackIds.filter((id) => id !== "convergence-ai")
      .map((id) => [id, trackCourseIds(id, "advancedCourse").filter((courseId) => courses[courseId].pbl).sort()]));
    expect(listed).toEqual({
      "cloud-ai": ["embedded-systems", "iot-platform"],
      "physical-ai": ["embedded-systems", "iot-platform"],
      "generative-ai": ["capstone-design"],
      "xr": ["capstone-design"],
      "security-ai": ["capstone-design"],
      "industrial-ai": ["ie-deep-learning", "ie-reinforcement-learning", "smart-manufacturing"],
    });
    expect(current({ ...cloudAdvanced, model: "advanced-5" }, [
      completed("intro-ai"), completed("ai-sprint-pbl"), completed("computer-algorithms"), completed("machine-learning"),
      completed("cloud-computing"), completed("quantum-computing"),
    ]).best).toMatchObject({ satisfied: false, remaining: 1, needsPbl: true });
  });
});

describe("전공·산업 트랙의 중급 몰입형", () => {
  const tracksWithoutNewIntensive = trackIds.filter((id) => id !== "convergence-ai");

  it.each(tracksWithoutNewIntensive)("%s은 이수한 딥러닝 PBL을 인정하지만 새 과목으로 세지 않는다", (track) => {
    const goal: Goal = { track, stage: "intermediate" };
    const empty = current(goal, []);
    expect(empty.best).toMatchObject({ modelId: "intermediate-1", remaining: 3 });
    expect(empty.routes.find(({ modelId }) => modelId === "intermediate-2")).toMatchObject({ closed: true, feasible: false });
    expect(current(goal, [completed("nvidia-deep-learning-pbl")])).toMatchObject({ satisfied: true, best: { modelId: "intermediate-2", closed: false } });
    expect(current(goal, [completed("data-analysis-pbl")]).satisfied).toBe(false);
  });

  it("수강 중인 딥러닝 PBL은 남은 1과목으로 세고 충족으로 보지 않는다", () => {
    const records: CourseRecord[] = [{ courseId: "nvidia-deep-learning-pbl", state: "in_progress", academicYear: 2026 }];
    const result = diagnose({ mode: "manual", goal: intermediate, records });
    expect(result.current).toMatchObject({ satisfied: false, best: { modelId: "intermediate-2", remaining: 1 } });
    expect(result.projected.satisfied).toBe(true);
  });

  it("고급형 1은 이수한 딥러닝 PBL이 있어야 계산한다", () => {
    const base = [completed("intro-ai"), completed("cloud-ai-pbl")];
    expect(current({ ...cloudAdvanced, model: "advanced-1" }, base).best).toMatchObject({ closed: true, feasible: false });
    expect(current(cloudAdvanced, [...base, completed("nvidia-deep-learning-pbl")])).toMatchObject({ satisfied: true, best: { modelId: "advanced-1" } });
  });
});

describe("수강연도 비율", () => {
  it("몰입형 한 과목을 세 과목으로 계산한다", () => {
    const intro = completed("intro-ai", 2025);
    const recentIntensive = [
      intro, completed("computer-algorithms", 2025), completed("computer-networks", 2025), completed("machine-learning"), completed("cloud-ai-pbl"),
    ];
    expect(current(cloudAdvanced, recentIntensive).satisfied).toBe(true);
    const oldIntensive = [
      completed("intro-ai", 2025), completed("computer-algorithms"), completed("computer-networks"), completed("machine-learning"), completed("cloud-ai-pbl", 2025),
    ];
    expect(current(cloudAdvanced, oldIntensive).satisfied).toBe(false);
    expect(current(cloudAdvanced, [completed("intro-ai"), ...oldIntensive.slice(1)]).satisfied).toBe(true);
  });
});

describe("트랙과 목표", () => {
  const supported: [Goal["track"], Goal["stage"], string[]][] = trackIds.flatMap((track) =>
    trackStages(track).map((stage): [Goal["track"], Goal["stage"], string[]] => [track, stage, trackModels(track, stage).map(({ id }) => id)]));

  it("모든 트랙에서 자료로 확인된 모델만 계산한다", () => {
    expect(new Set(supported.map(([track]) => track)).size).toBe(7);
    for (const [track, stage, models] of supported) {
      const expected = stage === "introductory" ? ["introductory-1"]
        : track === "convergence-ai" ? ["intermediate-2"]
          : stage === "intermediate" ? ["intermediate-1", "intermediate-2"] : ["advanced-1", "advanced-2", "advanced-3", "advanced-4", "advanced-5"];
      expect(models).toEqual(expected);
    }
    expect(trackStages("convergence-ai")).toEqual(["introductory", "intermediate"]);
  });

  it.each(supported)("%s %s의 기록이 없으면 전 과목이 남고, 다 들으면 충족한다", (track, stage) => {
    const empty = evaluateGoal({ track, stage }, []);
    expect(empty.satisfied).toBe(false);
    expect(empty.best.feasible).toBe(true);
    expect(empty.best.remaining).toBeGreaterThan(0);
    const all = [...new Set((["introductoryCourse", "intermediateCourse", "intermediateIntensive", "advancedCourse", "advancedIntensive"] as const)
      .flatMap((group) => trackCourseIds(track, group)))].map((id) => completed(id));
    expect(evaluateGoal({ track, stage }, all).satisfied).toBe(true);
  });

  it("다른 트랙의 과목과 다른 학과의 같은 이름 과목을 인정하지 않는다", () => {
    const industrial: Goal = { track: "industrial-ai", stage: "intermediate" };
    expect(current(industrial, [completed("ai-sprint-pbl"), completed("data-mining"), completed("computer-algorithms")]).best.selectedIds).toEqual(["ai-sprint-pbl"]);
    expect(current(industrial, [completed("ai-sprint-pbl"), completed("ie-data-mining"), completed("quality-management")]).satisfied).toBe(true);
  });

  it("트랙이 제공하지 않는 단계와 모델을 거부하고 가능한 단계로 바꾼다", () => {
    expect(goalSchema.safeParse({ track: "convergence-ai", stage: "advanced" }).success).toBe(false);
    expect(goalSchema.safeParse({ track: "convergence-ai", stage: "intermediate", model: "intermediate-1" }).success).toBe(false);
    expect(goalSchema.safeParse({ track: "cloud-ai", stage: "advanced", model: "intermediate-2" }).success).toBe(false);
    expect(changeGoal({ ...cloudAdvanced, model: "advanced-5" }, { track: "convergence-ai" })).toEqual({ track: "convergence-ai", stage: "intermediate" });
    expect(goalFromQuery({ track: "xr", stage: "advanced" })).toEqual({ track: "xr", stage: "advanced" });
    expect(goalFromQuery({ track: "unknown" })).toBeNull();
  });
});

describe("입력과 API", () => {
  it("중복 과목, 잘못된 ID와 상태에 맞지 않는 학년도를 거부한다", () => {
    for (const records of [
      [completed("ai-sprint-pbl"), { ...completed("ai-sprint-pbl"), state: "planned" }],
      [{ courseId: "unknown", state: "completed", academicYear: 2026 }],
      [completed("computer-algorithms", 2027)],
      [{ courseId: "computer-algorithms", state: "in_progress", academicYear: 2027 }],
      [{ courseId: "computer-algorithms", state: "planned", academicYear: 2025 }],
      [completed("ai-sprint-pbl", 2025)],
    ]) {
      expect(diagnosisInputSchema.safeParse({ mode: "manual", records }).success).toBe(false);
    }
  });

  it("목표가 없는 이전 요청과 2026학년도로 저장된 예정 과목을 계속 읽는다", () => {
    const parsed = diagnosisInputSchema.parse({ mode: "manual", records: [{ courseId: "computer-networks", state: "planned", academicYear: 2026 }] });
    expect(parsed.goal).toEqual(defaultGoal);
  });

  it("API 응답을 캐시하지 않고 정상 결과와 잘못된 요청을 구분한다", async () => {
    const apiRequest = (body: string) => new Request("http://localhost/api/diagnose", { method: "POST", body });
    const valid = await POST(apiRequest(JSON.stringify({ mode: "demo", records: exampleRecords })));
    expect(valid.status).toBe(200);
    expect(valid.headers.get("Cache-Control")).toBe("no-store");
    await expect(valid.json()).resolves.toMatchObject({ goal: defaultGoal, projected: { satisfied: true } });
    expect((await POST(apiRequest("{"))).status).toBe(400);
  });
});
