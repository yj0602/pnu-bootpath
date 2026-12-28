import { describe, expect, it } from "vitest";
import { exampleRecords, type CourseRecord } from "./diagnosis";
import { defaultGoal } from "./goal";
import { compareTracks, remainingCount } from "./journey";
import { buildReport } from "./report";
import { generateRoadmap } from "./roadmap";
import { initialPlanningWindow, planningWindow } from "./roadmap-view";

const done = (courseId: CourseRecord["courseId"], academicYear = 2026): CourseRecord => ({ courseId, state: "completed", academicYear });

describe("트랙 비교", () => {
  it("모든 트랙을 같은 기록으로 계산하고, 고른 단계에서 남은 과목이 적은 트랙부터 보여준다", () => {
    const records = [done("ai-sprint-pbl"), done("manufacturing-engineering"), done("operations-management")];
    const rows = compareTracks(records, "intermediate");
    expect(rows).toHaveLength(7);
    expect(rows[0]).toMatchObject({ track: "industrial-ai", remaining: { intermediate: 0 } });
    for (const { track, remaining } of rows) {
      expect(remaining.intermediate).toBe(remainingCount({ track, stage: "intermediate" }, records));
    }
    const counts = rows.map(({ remaining }) => remaining.intermediate ?? Infinity);
    expect(counts).toEqual([...counts].sort((left, right) => left - right));
  });

  it("예정 과목은 완료로 세지 않고, 운영하지 않는 단계는 비워 둔다", () => {
    const rows = compareTracks(exampleRecords, "advanced");
    expect(rows.find(({ track }) => track === "cloud-ai")?.remaining.intermediate).toBe(1);
    const last = rows[rows.length - 1];
    expect(last.track).toBe("convergence-ai");
    expect(last.remaining).not.toHaveProperty("advanced");
  });
});

describe("상담용 요약", () => {
  it("계획이 있으면 예정 기록 대신 학기 계획을 싣고 학교에 확인할 내용을 적는다", () => {
    const result = generateRoadmap({ mode: "demo", goal: defaultGoal, records: [...exampleRecords], ...initialPlanningWindow });
    if (result.status !== "found") throw new Error("예시 계획이 필요합니다.");
    const report = buildReport(defaultGoal, exampleRecords, result.candidates[0]);
    expect(report).toMatchObject({
      title: "클라우드 AI 중급형 1", satisfied: false, completion: "2027년 1학기", open: [],
      terms: [{ name: "2027년 1학기", courses: ["컴퓨터네트워크 (3학점)"] }],
    });
    expect(report.records.map(({ name, counted }) => [name, counted])).toEqual([["AI 스프린트 PBL", "반영"], ["컴퓨터알고리즘", "반영"]]);
    expect(report.topics).toContain("계획한 과목의 2027년 개설 여부와 수업 시간");
    expect(report.topics.join()).not.toContain("몰입형");
  });

  it("몰입형이 들어간 계획에는 모집과 선발을 확인하게 한다", () => {
    const goal = { track: "security-ai", stage: "advanced" } as const;
    const result = generateRoadmap({ mode: "manual", goal, records: [], ...planningWindow(goal) });
    if (result.status !== "found") throw new Error("보안 계획이 필요합니다.");
    const report = buildReport(goal, [], result.candidates[0]);
    expect(report.goal.model).toBe(result.candidates[0].modelId);
    expect(report.topics).toContain("몰입형 과정의 모집 일정과 선발 기준");
  });

  it("계획이 없으면 남은 과목을, 요건을 채웠으면 신청에 필요한 내용을 보여준다", () => {
    expect(buildReport(defaultGoal, exampleRecords)).toMatchObject({ open: ["중급 교과형 1과목"], terms: [], completion: null });
    const satisfied = buildReport(defaultGoal, [done("ai-sprint-pbl"), done("computer-algorithms"), done("computer-networks"), done("blockchain")]);
    expect(satisfied).toMatchObject({ satisfied: true, open: [], topics: ["이수 신청 기간과 제출 서류", "입력한 과목의 이수 인정 여부"] });
    expect(satisfied.records.find(({ name }) => name === "블록체인")?.counted).toBe("반영 안 됨");
  });
});
