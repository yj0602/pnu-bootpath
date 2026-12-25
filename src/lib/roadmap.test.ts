import { describe, expect, it } from "vitest";
import { POST } from "../app/api/plan/route";
import { exampleRecords, type CourseRecord } from "./diagnosis";
import { generateRoadmap, type RoadmapInput } from "./roadmap";

const example: RoadmapInput = {
  mode: "demo",
  records: [...exampleRecords],
  startTerm: "spring",
  targetTerm: "fall",
  creditsPerTerm: 6,
};

const completedPbl: CourseRecord = { courseId: "ai-sprint-pbl", academicYear: 2026, state: "completed" };

describe("학기별 로드맵", () => {
  it("한 학기만 선택하면 부족한 과목을 해당 학기에 배치하고 기존 예정 과목을 우선한다", () => {
    const result = generateRoadmap({ ...example, targetTerm: "spring" });

    expect(result).toMatchObject({
      status: "found",
      candidates: [
        { completionTerm: "spring", additionalCredits: 3, retainedPlannedCourses: 1, status: "conditional" },
        { completionTerm: "spring", additionalCredits: 3, retainedPlannedCourses: 0 },
      ],
    });
    if (result.status !== "found") throw new Error("로드맵이 필요합니다.");
    expect(result.candidates[0].terms).toMatchObject([{ id: "spring", courses: [{ courseId: "computer-networks" }] }]);
    expect(generateRoadmap({ ...example, records: [...example.records].reverse(), targetTerm: "spring" })).toEqual(result);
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

  it("겹치는 두 과목과 수강 불가 시간에 걸리는 분반을 배제한다", () => {
    const result = generateRoadmap({ ...example, targetTerm: "spring", records: [completedPbl] });
    if (result.status !== "found") throw new Error("로드맵이 필요합니다.");

    expect(result.candidates).toHaveLength(2);
    expect(result.candidates.every(({ terms }) => terms[0].courses.some(({ courseId }) => courseId === "computer-algorithms"))).toBe(true);
    const blocked = { weekday: 0, start: "09:00", end: "11:15" };
    expect(generateRoadmap({ ...example, targetTerm: "spring", blockedSlot: blocked })).toMatchObject({
      status: "no_plan", reason: "time_conflict",
    });
    const later = generateRoadmap({ ...example, blockedSlot: blocked });
    expect(later).toHaveProperty("candidates.0.completionTerm", "fall");
    const adjacent = generateRoadmap({ ...example, targetTerm: "spring", blockedSlot: { ...blocked, start: "08:00", end: "09:00" } });
    expect(adjacent).toHaveProperty("candidates.0.retainedPlannedCourses", 1);
  });

  it("확정 여부와 기간·학점 제한에 따른 해 없음 사유를 구분한다", () => {
    expect(generateRoadmap({ ...example, records: [], targetTerm: "spring" })).toMatchObject({
      status: "no_plan", reason: "missing_pbl",
    });
    expect(generateRoadmap({ ...example, records: [completedPbl], startTerm: "summer", targetTerm: "summer" })).toMatchObject({
      status: "no_plan", reason: "insufficient_candidates",
    });
    expect(generateRoadmap({ ...example, creditsPerTerm: 2 })).toMatchObject({
      status: "no_plan", reason: "credit_limit",
    });
    const records = example.records.map((record) => record.state === "planned" ? { ...record, state: "completed" as const } : record);
    expect(generateRoadmap({ ...example, records }).status).toBe("already_satisfied");
    const ongoing = records.map((record) => record.courseId === "computer-networks" ? { ...record, state: "in_progress" as const } : record);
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
