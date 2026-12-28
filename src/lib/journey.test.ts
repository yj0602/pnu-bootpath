import { describe, expect, it } from "vitest";
import type { CourseRecord } from "./diagnosis";
import { defaultGoal } from "./goal";
import { completionHint, journeyStops, remainingCount } from "./journey";

const pbl: CourseRecord = { courseId: "ai-sprint-pbl", state: "completed", academicYear: 2026 };
const algorithms: CourseRecord = { courseId: "computer-algorithms", state: "completed", academicYear: 2026 };

describe("remainingCount", () => {
  it("완료한 과목만 세고, 채울 방법이 없으면 null이다", () => {
    expect(remainingCount(defaultGoal, [])).toBe(3);
    expect(remainingCount(defaultGoal, [pbl, algorithms, { ...algorithms, courseId: "machine-learning", state: "in_progress" }])).toBe(1);
    expect(remainingCount(defaultGoal, [pbl, algorithms, { ...algorithms, courseId: "machine-learning" }])).toBe(0);
    expect(remainingCount(defaultGoal, [
      pbl,
      ...(["computer-algorithms", "computer-networks", "machine-learning", "data-mining"] as const)
        .map((courseId): CourseRecord => ({ courseId, state: "completed", academicYear: 2025 })),
    ])).toBeNull();
  });

  it("고급형은 가장 적게 남은 이수 모델을 기준으로 센다", () => {
    expect(remainingCount({ track: "cloud-ai", stage: "advanced" }, [])).toBe(5);
    expect(remainingCount({ track: "cloud-ai", stage: "advanced", model: "advanced-5" }, [])).toBe(7);
  });
});

describe("journeyStops", () => {
  it("이수한 과목 뒤에 남은 자리를 표시하고 선택 과목은 단정하지 않는다", () => {
    expect(journeyStops(defaultGoal, [algorithms])).toEqual([
      { key: "computer-algorithms", kind: "done", courseId: "computer-algorithms" },
      { key: "open-0", kind: "open", group: "intermediateCourse", courseId: "ai-sprint-pbl" },
      { key: "open-1", kind: "open", group: "intermediateCourse", courseId: undefined },
    ]);
  });

  it("그룹에 남은 과목이 하나뿐이면 이름을 표시한다", () => {
    const stops = journeyStops({ track: "cloud-ai", stage: "advanced", model: "advanced-3" }, []);
    expect(stops).toHaveLength(5);
    expect(stops.at(-1)).toMatchObject({ kind: "open", courseId: "cloud-ai-pbl" });
  });

  it("계획이 있으면 예정 기록 대신 계획의 과목과 학기를 표시한다", () => {
    const stops = journeyStops(
      defaultGoal,
      [pbl, algorithms, { courseId: "computer-networks", state: "planned", academicYear: 2027 }],
      { modelId: "intermediate-1", courses: [{ id: "ml", courseId: "machine-learning", termId: "spring" }] },
    );
    expect(stops.map((stop) => [stop.kind, stop.courseId])).toEqual([
      ["done", "ai-sprint-pbl"], ["done", "computer-algorithms"], ["planned", "machine-learning"],
    ]);
  });

  it("완료한 과목으로 충족했으면 예정 과목을 노선에 넣지 않는다", () => {
    const stops = journeyStops(defaultGoal, [
      pbl, algorithms, { ...algorithms, courseId: "machine-learning" }, { courseId: "computer-networks", state: "planned", academicYear: 2027 },
    ]);
    expect(stops.every(({ kind }) => kind === "done")).toBe(true);
  });
});

it("스프린트 안내는 중급형 1에서만 나온다", () => {
  expect(completionHint(defaultGoal, [])).toBe("중급형 1 필수 과목: AI 스프린트 PBL, 컴퓨터알고리즘");
  expect(completionHint({ track: "convergence-ai", stage: "intermediate" }, [])).not.toContain("스프린트");
  expect(completionHint({ track: "cloud-ai", stage: "advanced" }, [])).not.toContain("스프린트");
  expect(completionHint({ track: "cloud-ai", stage: "advanced", model: "advanced-5" }, [])).toContain("교과형 PBL");
});
