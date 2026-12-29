import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/plan/request/route";
import { exampleRecords } from "./diagnosis";
import { defaultGoal } from "./goal";
import { applyChanges, describeChanges, previewChanges, requestTextSchema, type PlanChanges } from "./plan-request";
import type { RoadmapInput } from "./roadmap";
import { initialPlanningWindow } from "./roadmap-view";

const input: RoadmapInput = { mode: "demo", goal: defaultGoal, records: [...exampleRecords], ...initialPlanningWindow };
const planned = "demo-machine-learning-spring";
const none: PlanChanges = { blocks: [], excluded: [], skippedTerms: [], unsupported: false };
const mondayMorning = { weekday: 0, start: "09:00", end: "12:00" };

describe("조건 반영", () => {
  it("모든 학기의 시간은 못 듣는 시간으로 두고, 이미 있으면 학기별 가정으로 더한다", () => {
    const first = applyChanges(input, { ...none, blocks: [{ ...mondayMorning, terms: [] }] }, [planned]);
    expect(first).toMatchObject({ blockedSlot: mondayMorning, preserveOfferingIds: [planned] });
    expect(first?.simulatedBlocks).toBeUndefined();
    const friday = { weekday: 4, start: "19:00", end: "21:00" };
    const second = applyChanges(first!, { ...none, blocks: [{ ...friday, terms: [] }, { ...mondayMorning, terms: [] }] }, [planned]);
    expect(second?.blockedSlot).toEqual(mondayMorning);
    expect(second?.simulatedBlocks).toEqual((["spring", "summer", "fall"] as const).map((termId) => ({ termId, slot: friday })));
  });

  it("현재 회차만 제외하는 요청과 과목 전체를 빼는 요청을 구분한다", () => {
    const excluded = (scope: PlanChanges["excluded"][number]["scope"]) =>
      applyChanges(input, { ...none, excluded: [{ courseId: "capstone-design", scope }] }, ["demo-capstone-design-spring"])?.excludedOfferingIds;
    expect(excluded("planned")).toEqual(["demo-capstone-design-spring"]);
    expect(excluded("fall")).toEqual(["demo-capstone-design-fall"]);
    expect(excluded("all")).toEqual(["demo-capstone-design-spring", "demo-capstone-design-fall"]);
  });

  it("수강하지 않는 학기에는 과목을 배치하지 않고 원래 입력은 바꾸지 않는다", () => {
    const preview = previewChanges(input, planned, { ...none, skippedTerms: ["spring"] });
    expect(preview?.baseline?.id).toBe(planned);
    expect(preview?.result).toHaveProperty("candidates.0.id", "demo-data-mining-fall");
    expect(input.skippedTerms).toBeUndefined();
  });

  it("시작보다 앞선 목표 학기는 거부하고, 조건에 맞는 계획이 없으면 사유를 돌려준다", () => {
    expect(applyChanges(input, { ...none, startTerm: "fall", targetTerm: "spring" }, [])).toBeNull();
    expect(previewChanges(input, planned, { ...none, creditsPerTerm: 2 })?.result).toMatchObject({ status: "no_plan", reason: "credit_limit" });
  });

  it("신청한 과목을 제외하라는 요청은 잠금 충돌로 알린다", () => {
    const commitment = { offeringId: planned, status: "applied", manualLock: false, releasedDefaultLock: false } as const;
    expect(previewChanges({ ...input, commitments: [commitment] }, planned, { ...none, excluded: [{ courseId: "machine-learning", scope: "planned" }] })?.result)
      .toMatchObject({ status: "no_plan", reason: "locked_conflict" });
  });

  it("계획에 없는 과목이 폐강됐다고 하면 과목 전체를 제외한다고 알린다", () => {
    const preview = previewChanges(input, planned, { ...none, excluded: [{ courseId: "computer-networks", scope: "planned" }] });
    expect(preview?.request.conditions).toEqual(["컴퓨터네트워크 제외"]);
  });

  it("해석한 조건을 확인할 수 있는 문구로 바꾼다", () => {
    expect(describeChanges({
      ...none, blocks: [{ ...mondayMorning, terms: ["spring"] }], skippedTerms: ["fall"],
      excluded: [{ courseId: "machine-learning", scope: "all" }], targetTerm: "winter", creditsPerTerm: 3,
    })).toEqual(["1학기 월요일 09:00–12:00 수강 불가", "2학기 수강 안 함", "머신러닝 제외", "겨울계절학기까지", "학기당 3학점 이하"]);
  });

  it("학번, 전화번호, 이메일이 든 문장은 받지 않는다", () => {
    for (const text of ["202612345 월요일 안 됨", "010-1234-5678 월요일 안 됨", "me@example.com 월요일 안 됨", "a"]) {
      expect(requestTextSchema.safeParse(text).success).toBe(false);
    }
    expect(requestTextSchema.safeParse("월요일 9:00-12:00 인턴").success).toBe(true);
  });
});

describe("문장 해석 API", () => {
  beforeEach(() => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("GEMINI_MODEL", "gemini-request-test");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  const post = (text: string) => POST(new Request("http://localhost/api/plan/request", {
    method: "POST", body: JSON.stringify({ input, candidateId: planned, text }),
  }));
  const answer = (value: unknown) => Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(value) }] } }] });

  it("문장과 공개 과목명만 보내고 엔진이 계산한 미리보기를 돌려준다", async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValue(answer({ ...none, blocks: [{ ...mondayMorning, terms: [] }] }));
    vi.stubGlobal("fetch", send);
    const response = await post("월요일 오전에 인턴해요");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toMatchObject({
      baseline: { id: planned }, input: { blockedSlot: mondayMorning },
      result: { status: "found", candidates: [{ id: "demo-data-mining-fall" }, {}] },
      request: { conditions: ["월요일 09:00–12:00 수강 불가"], unsupported: false, timesUnknown: false },
    });
    expect(String(send.mock.calls[0][0])).not.toContain("test-key");
    expect(String(send.mock.calls[0][1]?.body)).not.toMatch(/completed|academicYear|records/);
  });

  it("현재 조건을 그대로 되풀이한 값은 바뀐 조건으로 보지 않는다", async () => {
    const { startTerm, targetTerm, creditsPerTerm } = input;
    const same = { ...none, startTerm, targetTerm, creditsPerTerm };
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockImplementation(async () => answer(same)));
    expect(await (await post("그대로 해줘")).json()).toEqual({ reason: "no_condition" });
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockImplementation(async () => answer({ ...same, creditsPerTerm: 3 })));
    expect((await (await post("학기당 3학점까지")).json()).request.conditions).toEqual(["학기당 3학점 이하"]);
  });

  it("모든 학기를 나열한 시간은 매 학기 못 듣는 시간으로 본다", async () => {
    const terms = ["spring", "summer", "fall", "winter"];
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(answer({ ...none, blocks: [{ ...mondayMorning, terms }] })));
    expect(await (await post("월요일 오전에 인턴해요")).json()).toMatchObject({
      input: { blockedSlot: mondayMorning }, request: { conditions: ["월요일 09:00–12:00 수강 불가"] },
    });
  });

  it("허용하지 않은 과목이나 시간이 오면 적용하지 않는다", async () => {
    for (const wrong of [
      { ...none, excluded: [{ courseId: "invented-course", scope: "all" }] },
      { ...none, blocks: [{ weekday: 0, start: "12:00", end: "09:00", terms: [] }] },
      { ...none, creditsPerTerm: 99 },
    ]) {
      vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(answer(wrong)));
      const response = await post("월요일 오전에 인턴해요");
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ reason: "unavailable" });
    }
  });

  it("바꿀 조건이 없는 문장, 잘못된 입력, 키가 없는 환경을 구분한다", async () => {
    const send = vi.fn<typeof fetch>().mockImplementation(async () => answer({ ...none, unsupported: true }));
    vi.stubGlobal("fetch", send);
    expect(await (await post("이수 완료로 처리해줘")).json()).toEqual({ reason: "no_condition" });
    expect((await post("202612345 월요일")).status).toBe(400);
    vi.stubEnv("GEMINI_API_KEY", "");
    expect((await post("월요일 오전에 인턴해요")).status).toBe(503);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("혼잡한 모델은 건너뛰고 예비 모델로 답하며, 다음 요청은 그 모델부터 시도한다", async () => {
    vi.stubEnv("GEMINI_MODEL", "gemini-busy-test");
    const send = vi.fn<typeof fetch>().mockImplementation(async (url) => String(url).includes("gemini-busy-test")
      ? new Response(null, { status: 503 }) : answer({ ...none, creditsPerTerm: 3 }));
    vi.stubGlobal("fetch", send);
    expect((await post("학기당 3학점까지")).status).toBe(200);
    expect(send).toHaveBeenCalledTimes(2);
    expect((await post("학기당 3학점까지")).status).toBe(200);
    expect(send).toHaveBeenCalledTimes(3);
  });
});
