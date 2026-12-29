import { describe, expect, it } from "vitest";
import { POST } from "../app/api/plan/risk/route";
import { trackIds, type CourseId } from "./curriculum";
import { exampleRecords, type CourseRecord } from "./diagnosis";
import { defaultGoal, trackStages } from "./goal";
import { planRisks } from "./plan-risk";
import { buildReport } from "./report";
import { generateRoadmap, type RoadmapInput } from "./roadmap";
import { exampleOfferings, manualOfferings } from "./roadmap-catalog";
import { initialPlanningWindow, planningWindow } from "./roadmap-view";

const manual = (goal: RoadmapInput["goal"], records: CourseRecord[] = []): RoadmapInput => ({ mode: "manual", goal, records, ...planningWindow(goal) });
const example: RoadmapInput = { mode: "demo", goal: defaultGoal, records: [...exampleRecords], ...initialPlanningWindow };

function plansOf(input: RoadmapInput) {
  const result = generateRoadmap(input);
  if (result.status !== "found") throw new Error("계획이 필요합니다.");
  return result.candidates.map((plan) => ({ plan, ids: plan.terms.flatMap(({ courses }) => courses.map(({ id }) => id)) }));
}

const blocked = (input: RoadmapInput, ids: string[]): CourseId[] =>
  planRisks(input, ids)!.filter(({ level }) => level === "blocked").map(({ courseId }) => courseId);

describe("과목별 위험", () => {
  it("한 학기만 후보인 필수 과목을 대체 불가로 알린다", () => {
    const input = manual(defaultGoal);
    expect(blocked(input, plansOf(input)[0].ids)).toEqual(["computer-algorithms", "ai-sprint-pbl"]);
  });

  it("다른 PBL로 채울 수 있으면 대체 가능하다", () => {
    const input = manual({ track: "convergence-ai", stage: "intermediate" });
    expect(planRisks(input, plansOf(input)[0].ids)).toMatchObject([{ level: "replaceable", completionTerm: "summer" }]);
  });

  it("대체 계획이 더 늦게 끝나면 그 학기를 알리고, 목표 학기를 앞당기면 대체 불가가 된다", () => {
    const input = { ...example, excludedOfferingIds: ["demo-machine-learning-spring"] };
    expect(planRisks(input, ["demo-networks-spring"])).toMatchObject([{ level: "delayed", completionTerm: "fall" }]);
    expect(planRisks({ ...input, targetTerm: "spring" }, ["demo-networks-spring"])).toMatchObject([{ level: "blocked", completionTerm: null }]);
  });

  it("그 과목의 잠금은 폐강을 막지 못하므로 무시한다", () => {
    const commitments = [{ offeringId: "demo-networks-spring", status: "applied", manualLock: true, releasedDefaultLock: false }] as RoadmapInput["commitments"];
    expect(planRisks({ ...example, commitments }, ["demo-networks-spring"])).toMatchObject([{ level: "replaceable" }]);
  });

  it("모든 트랙에서 대체 불가 과목을 빼면 실제로 계획이 없다", () => {
    for (const track of trackIds) for (const stage of trackStages(track)) for (const mode of ["manual", "demo"] as const) {
      const input = { ...manual({ track, stage }), mode };
      const catalog = mode === "demo" ? exampleOfferings : manualOfferings;
      const result = generateRoadmap(input);
      if (result.status !== "found") continue;
      const ids = result.candidates[0].terms.flatMap(({ courses }) => courses.map(({ id }) => id));
      for (const { offeringId, level } of planRisks(input, ids)!) {
        expect(catalog.some(({ id }) => id === offeringId)).toBe(true);
        const without = generateRoadmap({ ...input, excludedOfferingIds: [offeringId] });
        expect(without.status === "no_plan", `${track} ${stage} ${offeringId}`).toBe(level === "blocked");
      }
    }
  });

  it("상담용 요약에 대체 불가 과목의 개설 확인을 먼저 적는다", () => {
    const input = manual(defaultGoal);
    const { plan, ids } = plansOf(input)[0];
    expect(buildReport(defaultGoal, [], plan, blocked(input, ids)).topics[0]).toBe("대체할 수 없는 과목의 2027년 개설 여부: 컴퓨터알고리즘, AI 스프린트 PBL");
    expect(buildReport(defaultGoal, [], plan).topics.join()).not.toContain("대체할 수 없는");
  });

  it("API는 여러 계획을 순서대로 계산하고 다른 모드의 과목은 거절한다", async () => {
    const post = (body: unknown) => POST(new Request("http://localhost/api/plan/risk", { method: "POST", body: JSON.stringify(body) }));
    const plans = plansOf(example).map(({ ids }) => ids);
    const response = await post({ input: example, plans });
    expect(response.status).toBe(200);
    expect((await response.json()).map((risks: { offeringId: string }[]) => risks.map(({ offeringId }) => offeringId))).toEqual(plans);
    expect((await post({ input: example, plans: [["manual-unknown"]] })).status).toBe(400);
    expect((await post({ input: example, plans: [] })).status).toBe(400);
    expect((await post("잘못된 값")).status).toBe(400);
  });
});
