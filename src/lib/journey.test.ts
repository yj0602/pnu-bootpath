import { describe, expect, it } from "vitest";
import type { CourseRecord } from "./diagnosis";
import { journeyStops, remainingCourses } from "./journey";

const pbl: CourseRecord = { courseId: "ai-sprint-pbl", state: "completed", academicYear: 2026 };
const algorithms: CourseRecord = { courseId: "computer-algorithms", state: "completed", academicYear: 2026 };

describe("remainingCourses", () => {
  it("기록이 없으면 필수 과목을 포함한 3과목이 남는다", () => {
    const remaining = remainingCourses([]);
    expect(remaining).toHaveLength(3);
    expect(remaining).toContain("ai-sprint-pbl");
  });

  it("3과목을 채워도 필수 PBL이 없으면 1과목이 남는다", () => {
    expect(remainingCourses([
      algorithms,
      { ...algorithms, courseId: "computer-networks" },
      { ...algorithms, courseId: "machine-learning" },
    ])).toEqual(["ai-sprint-pbl"]);
  });

  it("2025학년도 기록만 있으면 최근 수강 조건까지 계산한다", () => {
    expect(remainingCourses([
      { ...algorithms, academicYear: 2025 },
      { ...algorithms, courseId: "computer-networks", academicYear: 2025 },
    ])).toHaveLength(2);
  });

  it("요건을 채웠으면 0과목, 채울 방법이 없으면 null이다", () => {
    expect(remainingCourses([pbl, algorithms, { ...algorithms, courseId: "machine-learning" }])).toEqual([]);
    expect(remainingCourses([
      pbl,
      ...(["computer-algorithms", "computer-networks", "machine-learning", "data-mining"] as const)
        .map((courseId): CourseRecord => ({ courseId, state: "completed", academicYear: 2025 })),
    ])).toBeNull();
  });
});

describe("journeyStops", () => {
  it("이수한 과목 뒤에 남은 자리를 표시하고 선택 과목은 단정하지 않는다", () => {
    expect(journeyStops([algorithms])).toEqual([
      { key: "computer-algorithms", kind: "done", courseId: "computer-algorithms" },
      { key: "open-0", kind: "open", courseId: "ai-sprint-pbl" },
      { key: "open-1", kind: "open", courseId: undefined },
    ]);
  });

  it("계획이 있으면 예정 기록 대신 계획의 과목과 학기를 표시한다", () => {
    const stops = journeyStops(
      [pbl, algorithms, { courseId: "computer-networks", state: "planned", academicYear: 2026 }],
      [{ id: "ml", courseId: "machine-learning", termId: "spring" }],
    );
    expect(stops.map(({ kind, courseId }) => [kind, courseId])).toEqual([
      ["done", "ai-sprint-pbl"], ["done", "computer-algorithms"], ["planned", "machine-learning"],
    ]);
  });
});
