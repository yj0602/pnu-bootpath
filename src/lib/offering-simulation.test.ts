import { describe, expect, it } from "vitest";
import { exampleRecords } from "./diagnosis";
import { simulateCancellation } from "./offering-simulation";
import { initialPlanningWindow } from "./roadmap-view";
import { generateRoadmap, type RoadmapInput } from "./roadmap";

const input: RoadmapInput = { mode: "demo", records: [...exampleRecords], ...initialPlanningWindow };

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

  it("필수 과목을 제외해 대안이 없으면 해 없음으로 응답한다", () => {
    const withoutPbl = { ...input, records: input.records.filter(({ courseId }) => courseId !== "ai-sprint-pbl") };
    const baseline = generateRoadmap(withoutPbl);
    if (baseline.status !== "found") throw new Error("기준 계획 없음");
    const preview = simulateCancellation({ input: withoutPbl, candidateId: baseline.candidates[0].id, offeringId: "demo-pbl-summer" });
    expect(preview?.result).toMatchObject({ status: "no_plan", reason: "missing_pbl" });
  });
});
