import { describe, expect, it } from "vitest";
import { exampleRecords } from "./diagnosis";
import { defaultGoal } from "./goal";
import { simulateCancellation } from "./offering-simulation";
import { initialPlanningWindow } from "./roadmap-view";
import { generateRoadmap, type RoadmapInput } from "./roadmap";
import { lockReasons, type PlanCommitment } from "./plan-commitments";

const input: RoadmapInput = { mode: "demo", goal: defaultGoal, records: [...exampleRecords], ...initialPlanningWindow };

describe("미개설 시뮬레이션", () => {
  it("기존 계획을 유지한 채 같은 학기의 대안을 먼저 제시하고 적용 입력을 재현한다", () => {
    const offeringId = "demo-networks-spring";
    const preview = simulateCancellation({ input, candidateId: offeringId, offeringId });
    expect(preview?.baseline.id).toBe(offeringId);
    expect(preview?.result).toMatchObject({
      status: "found",
      candidates: expect.arrayContaining([expect.objectContaining({ id: "demo-networks-fall" })]),
    });
    expect(preview?.result).toHaveProperty("candidates.0.id", "demo-machine-learning-spring");
    expect(preview?.input.excludedOfferingIds).toEqual([offeringId]);
    expect(input.excludedOfferingIds).toBeUndefined();
    if (!preview) throw new Error("대안 계산 실패");
    expect(generateRoadmap(preview.input)).toEqual(preview.result);
    expect(simulateCancellation({ input: preview.input, candidateId: "demo-machine-learning-spring", offeringId: "demo-machine-learning-spring" })?.input.excludedOfferingIds)
      .toEqual([offeringId, "demo-machine-learning-spring"]);
  });

  it("선택한 계획의 과목만 제외할 수 있다", () => {
    expect(simulateCancellation({ input, candidateId: "demo-networks-spring", offeringId: "demo-networks-fall" })).toBeNull();
    expect(simulateCancellation({ input, candidateId: "unknown", offeringId: "demo-networks-spring" })).toBeNull();
  });

  it("같은 학기의 시간 충돌만 제외하고 다른 학기로 이동할 수 있다", () => {
    const offeringId = "demo-networks-spring";
    const unavailable = { weekday: 0, start: "09:00", end: "10:15" };
    const preview = simulateCancellation({ input, candidateId: offeringId, offeringId, unavailable });
    expect(preview?.result).toHaveProperty("candidates.0.id", "demo-networks-fall");
    expect(preview?.input.simulatedBlocks).toEqual([{ termId: "spring", slot: unavailable }]);
    expect(preview?.input.excludedOfferingIds).toBeUndefined();
    expect(simulateCancellation({ input, candidateId: offeringId, offeringId, unavailable: { ...unavailable, start: "10:15", end: "11:15" } })).toBeNull();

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
    const offeringId = "demo-networks-spring";
    const commitment = { offeringId, status, manualLock: false, releasedDefaultLock: false };
    const simulate = (record: PlanCommitment) => simulateCancellation({
      input: { ...input, commitments: [record] }, candidateId: offeringId, offeringId,
    });
    expect(simulate(commitment)?.result).toMatchObject({ status: "no_plan", reason: "locked_conflict", conflicts: [commitment] });
    const released = { ...commitment, releasedDefaultLock: true };
    const preview = simulate(released);
    expect(preview?.result).toHaveProperty("candidates.0.id", "demo-machine-learning-spring");
    expect(preview?.input.commitments).toEqual([released]);
    expect(lockReasons(released)).toEqual([]);
  });

  it("다른 과목이 미개설돼도 직접 잠금 항목을 유지한다", () => {
    const offeringId = "demo-networks-spring";
    const locked = { offeringId: "demo-algorithms-spring", status: "none", manualLock: true, releasedDefaultLock: false } as const;
    const plan = { ...input, records: input.records.filter(({ courseId }) => courseId !== "computer-algorithms"), commitments: [locked] };
    const original = generateRoadmap(plan);
    if (original.status !== "found") throw new Error("기준 계획 없음");
    const candidate = original.candidates.find(({ id }) => id.includes(offeringId));
    if (!candidate) throw new Error("대상 계획 없음");
    const result = simulateCancellation({ input: plan, candidateId: candidate.id, offeringId })?.result;
    expect(result).toHaveProperty("candidates.0.id", "demo-algorithms-spring/demo-machine-learning-spring");
    expect(generateRoadmap({ ...plan, excludedOfferingIds: [locked.offeringId] })).toMatchObject({
      status: "no_plan", reason: "locked_conflict", conflicts: [locked],
    });
  });
});
