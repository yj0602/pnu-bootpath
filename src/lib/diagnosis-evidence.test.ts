import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/explain/route";
import { exampleRecords, type CourseRecord } from "./diagnosis";

const [sprint, algorithms, machineLearning] = exampleRecords;
const twoDone = [sprint, algorithms];

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const request = (records: readonly CourseRecord[] = exampleRecords) => POST(new Request("http://localhost/api/explain", {
  method: "POST", body: JSON.stringify({ mode: "demo", records }),
}));
const answer = (...sentences: [text: string, ...factIds: string[]][]) => Response.json({ candidates: [{ finishReason: "STOP", content: {
  parts: [{ text: JSON.stringify({ sentences: sentences.map(([text, ...factIds]) => ({ text, factIds })) }) }],
} }] });

it("API 키가 없으면 AI 설명 없이 검증된 근거와 출처를 반환한다", async () => {
  vi.stubEnv("GEMINI_API_KEY", "");
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  const response = await request();
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ mode: "basic", summary: [], facts: [expect.objectContaining({ id: "application" }), ...["required", "coursework", "recent"].map((id) => expect.objectContaining({ id, source: expect.objectContaining({ url: expect.stringMatching(/^https:\/\//) }) }))] });
  expect(send).not.toHaveBeenCalled();
});

describe("AI 설명", () => {
  beforeEach(() => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubEnv("GEMINI_MODEL", "gemini-test");
  });

  it("계산한 결과만 보내고, 근거가 달린 문장을 돌려주며, 같은 결과는 다시 묻지 않는다", async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValue(answer(
      ["필수 과목인 AI 스프린트 PBL과 컴퓨터알고리즘을 채웠습니다.", "required"],
      ["예정한 과목까지 마치면 중급 교과형 3과목을 채울 예정입니다.", "coursework"],
    ));
    vi.stubGlobal("fetch", send);
    const explanation = await (await request()).json();
    expect(explanation).toMatchObject({ mode: "gemini", summary: [{ factIds: ["required"] }, { factIds: ["coursework"] }] });
    const payload = String(send.mock.calls[0][1]?.body);
    expect(payload).not.toMatch(/machine-learning|"state|in_progress|records|courseId/);
    // The instructions quote a course name as a style example, so only the result is checked.
    expect(payload.split("Result: ")[1]).not.toContain("머신러닝");
    expect(await (await request()).json()).toEqual(explanation);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("남은 과목을 고를 수 있도록 아직 듣지 않은 과목명만 보낸다", async () => {
    const send = vi.fn<typeof fetch>().mockImplementation(async () => answer(["컴퓨터네트워크 등에서 1과목을 더 이수해야 합니다.", "coursework"]));
    vi.stubGlobal("fetch", send);
    expect(await (await request(twoDone)).json()).toMatchObject({ mode: "gemini" });
    const prompt: string = JSON.parse(String(send.mock.calls[0][1]?.body)).contents[0].parts[0].text;
    const [toTake] = JSON.parse(prompt.split("Result: ")[1]).coursesToTake;
    expect(toTake).toMatchObject({ count: 1, mustInclude: [], chooseFrom: expect.arrayContaining(["컴퓨터네트워크"]) });
    expect(toTake.chooseFrom).not.toContain("컴퓨터알고리즘");
  });

  it("결과에 없는 숫자·과목·근거, 승인이나 이수 완료 표현이 있으면 쓰지 않는다", async () => {
    for (const [text, factId] of [
      ["앞으로 5과목을 더 이수해야 합니다.", "coursework"],
      ["블록체인을 이수하면 됩니다.", "coursework"],
      ["중급 교과형 1과목이 더 필요합니다.", "invented"],
      ["학교의 이수 승인을 받았습니다.", "coursework"],
      ["이수 요건을 모두 충족했습니다.", "coursework"],
      ["1과목만 더 들으면 돼요.", "coursework"],
      ["졸업까지 1과목이 남았습니다.", "coursework"],
    ]) {
      const send = vi.fn<typeof fetch>().mockImplementation(async () => answer([text, factId]));
      vi.stubGlobal("fetch", send);
      expect(await (await request([algorithms, machineLearning])).json(), text).toMatchObject({ mode: "basic", summary: [] });
      // Refused twice, then the evidence is shown alone.
      expect(send).toHaveBeenCalledTimes(2);
    }
  });

  it("두 과목 이상 남았는데 일부만 들어도 충족된다는 문장은 쓰지 않는다", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockImplementation(async () =>
      answer(["AI 스프린트 PBL, 컴퓨터알고리즘을 이수하면 요건을 충족할 것으로 예상합니다.", "required"])));
    expect(await (await request([{ courseId: "machine-learning", state: "completed", academicYear: 2026 }])).json()).toMatchObject({ mode: "basic", summary: [] });
  });

  it("비율 때문에 세지 못하는 이전 과목 수를 알린다", async () => {
    const send = vi.fn<typeof fetch>().mockImplementation(async () => answer(["2026년 전에 수강한 과목 1개는 셀 수 없습니다.", "recent"]));
    vi.stubGlobal("fetch", send);
    const old = [algorithms, machineLearning].map(({ courseId }) => ({ courseId, state: "completed" as const, academicYear: 2024 }));
    expect(await (await request([sprint, ...old])).json()).toMatchObject({ mode: "gemini" });
    const body = String(send.mock.calls[0][1]?.body);
    expect(body).toContain('olderCoursesNotCounted\\":1');
    // A course that was already taken is not suggested again.
    expect(body.split("Result: ")[1]).not.toContain("머신러닝");
  });

  it("제공자 오류에는 근거만 돌려주고, 다시 요청하면 새로 묻는다", async () => {
    const send = vi.fn<typeof fetch>().mockImplementation(async () => new Response(null, { status: 429 }));
    vi.stubGlobal("fetch", send);
    expect(await (await request([])).json()).toMatchObject({ mode: "basic", summary: [], focus: "required" });
    expect(send).toHaveBeenCalledTimes(3);
    send.mockImplementation(async () => answer(["필수 과목인 컴퓨터알고리즘을 먼저 이수해야 합니다.", "required"]));
    expect(await (await request([])).json()).toMatchObject({ mode: "gemini" });
  });
});
