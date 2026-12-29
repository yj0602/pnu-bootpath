import { describe, expect, it } from "vitest";
import { exampleRecords } from "./diagnosis";
import { defaultGoal } from "./goal";
import { simulateCancellation } from "./offering-simulation";
import { initialPlanningWindow } from "./roadmap-view";
import { generateRoadmap, type RoadmapInput } from "./roadmap";
import { lockReasons, type PlanCommitment } from "./plan-commitments";

const input: RoadmapInput = { mode: "demo", goal: defaultGoal, records: [...exampleRecords], ...initialPlanningWindow };

describe("미개설 시뮬레이션", () => {
  it("기존 계획을 유지한 채 대안을 제시하고 적용 입력을 재현한다", () => {
    const offeringId = "demo-machine-learning-spring";
    const preview = simulateCancellation({ input, candidateId: offeringId, offeringId });
    expect(preview?.baseline.id).toBe(offeringId);
    expect(preview?.result).toMatchObject({
      status: "found",
      candidates: expect.arrayContaining([expect.objectContaining({ id: "demo-networks-fall" })]),
    });
    expect(preview?.result).toHaveProperty("candidates.0.id", "demo-data-mining-fall");
    expect(preview?.input.excludedOfferingIds).toEqual([offeringId]);
    expect(input.excludedOfferingIds).toBeUndefined();
    if (!preview) throw new Error("대안 계산 실패");
    expect(generateRoadmap(preview.input)).toEqual(preview.result);
    expect(simulateCancellation({ input: preview.input, candidateId: "demo-data-mining-fall", offeringId: "demo-data-mining-fall" })?.input.excludedOfferingIds)
      .toEqual([offeringId, "demo-data-mining-fall"]);
  });

  it("양 학기에 열리는 과목은 다른 과목으로 바꾸기 전에 학기를 옮긴다", () => {
    const advanced: RoadmapInput = { ...input, goal: { track: "generative-ai", stage: "advanced", model: "advanced-2" }, records: [], targetTerm: "winter", creditsPerTerm: 9 };
    const baseline = generateRoadmap(advanced);
    if (baseline.status !== "found") throw new Error("기준 계획 없음");
    const plan = baseline.candidates.find(({ id }) => id.includes("capstone-design"));
    const capstone = plan?.terms.flatMap(({ courses }) => courses).find(({ courseId }) => courseId === "capstone-design");
    if (!plan || !capstone) throw new Error("캡스톤디자인 계획 없음");
    const other = `demo-capstone-design-${capstone.termId === "fall" ? "spring" : "fall"}`;
    expect(simulateCancellation({ input: advanced, candidateId: plan.id, offeringId: capstone.id })?.result)
      .toHaveProperty("candidates.0.id", expect.stringContaining(other));
  });

  it("선택한 계획의 과목만 제외할 수 있다", () => {
    expect(simulateCancellation({ input, candidateId: "demo-machine-learning-spring", offeringId: "demo-networks-fall" })).toBeNull();
    expect(simulateCancellation({ input, candidateId: "unknown", offeringId: "demo-machine-learning-spring" })).toBeNull();
  });

  it("시간 충돌은 그 학기에만 적용한다", () => {
    const offeringId = "demo-machine-learning-spring";
    // Computer networks meets at the same hour, but in the other semester.
    const unavailable = { weekday: 0, start: "10:00", end: "14:00" };
    const preview = simulateCancellation({ input, candidateId: offeringId, offeringId, unavailable });
    expect(preview?.result).toHaveProperty("candidates", expect.arrayContaining([expect.objectContaining({ id: "demo-networks-fall" })]));
    expect(preview?.input.simulatedBlocks).toEqual([{ termId: "spring", slot: unavailable }]);
    expect(preview?.input.excludedOfferingIds).toBeUndefined();
    expect(simulateCancellation({ input, candidateId: offeringId, offeringId, unavailable: { ...unavailable, start: "11:15" } })).toBeNull();

    const commitment = { offeringId, status: "applied", manualLock: false, releasedDefaultLock: false } as const;
    const locked = simulateCancellation({ input: { ...input, commitments: [commitment] }, candidateId: offeringId, offeringId, unavailable });
    expect(locked?.result).toMatchObject({ status: "no_plan", reason: "locked_conflict", conflicts: [commitment] });
  });

  it("필수 과목을 제외해 대안이 없으면 해 없음으로 응답한다", () => {
    const withoutPbl = { ...input, records: input.records.filter(({ courseId }) => courseId !== "ai-sprint-pbl") };
    const baseline = generateRoadmap(withoutPbl);
    if (baseline.status !== "found") throw new Error("기준 계획 없음");
    const preview = simulateCancellation({ input: withoutPbl, candidateId: baseline.candidates[0].id, offeringId: "demo-pbl-summer" });
    expect(preview?.result).toMatchObject({ status: "no_plan", reason: "missing_pbl" });
  });

  it.each(["applied", "confirmed"] as const)("참여 상태 %s의 기본 잠금은 수동 해제 전까지 적용을 막는다", (status) => {
    const offeringId = "demo-machine-learning-spring";
    const commitment = { offeringId, status, manualLock: false, releasedDefaultLock: false };
    const simulate = (record: PlanCommitment) => simulateCancellation({
      input: { ...input, commitments: [record] }, candidateId: offeringId, offeringId,
    });
    expect(simulate(commitment)?.result).toMatchObject({ status: "no_plan", reason: "locked_conflict", conflicts: [commitment] });
    const released = { ...commitment, releasedDefaultLock: true };
    const preview = simulate(released);
    expect(preview?.result).toHaveProperty("candidates.0.id", "demo-data-mining-fall");
    expect(preview?.input.commitments).toEqual([released]);
    expect(lockReasons(released)).toEqual([]);
  });

  it("다른 과목이 미개설돼도 직접 잠금 항목을 유지한다", () => {
    const offeringId = "demo-machine-learning-spring";
    const locked = { offeringId: "demo-algorithms-spring", status: "none", manualLock: true, releasedDefaultLock: false } as const;
    const plan = { ...input, records: input.records.filter(({ courseId }) => courseId !== "computer-algorithms"), commitments: [locked] };
    const original = generateRoadmap(plan);
    if (original.status !== "found") throw new Error("기준 계획 없음");
    const candidate = original.candidates.find(({ id }) => id.includes(offeringId));
    if (!candidate) throw new Error("대상 계획 없음");
    const result = simulateCancellation({ input: plan, candidateId: candidate.id, offeringId })?.result;
    expect(result).toHaveProperty("candidates.0.id", "demo-algorithms-spring/demo-data-mining-fall");
    expect(generateRoadmap({ ...plan, excludedOfferingIds: [locked.offeringId] })).toMatchObject({
      status: "no_plan", reason: "locked_conflict", conflicts: [locked],
    });
  });
});
