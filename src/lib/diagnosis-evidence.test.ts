import { afterEach, expect, it, vi } from "vitest";
import { POST } from "../app/api/explain/route";
import { exampleRecords } from "./diagnosis";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function request(records = [...exampleRecords]) {
  return POST(new Request("http://localhost/api/explain", {
    method: "POST", body: JSON.stringify({ mode: "demo", records }),
  }));
}

it("API 키가 없으면 검증된 기본 설명과 출처를 반환한다", async () => {
  vi.stubEnv("GEMINI_API_KEY", "");
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  const response = await request();
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ mode: "basic", facts: [expect.objectContaining({ id: "application" }), ...["required", "coursework", "recent"].map((id) => expect.objectContaining({ id, source: expect.objectContaining({ url: expect.stringMatching(/^https:\/\//) }) }))] });
  expect(send).not.toHaveBeenCalled();
});

it("공개 요약만 제공하고 허용된 근거를 Gemini 응답 순서로 배치한다", async () => {
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.stubEnv("GEMINI_MODEL", "gemini-test");
  const send = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify({ supportingIds: ["recent", "coursework", "required"] }) }] } }] }));
  vi.stubGlobal("fetch", send);
  const response = await request();
  const explanation = await response.json();
  expect(explanation.mode).toBe("gemini");
  expect(explanation.facts.map(({ id }: { id: string }) => id)).toEqual(["application", "recent", "coursework", "required"]);
  const payload = String(send.mock.calls[0][1]?.body);
  expect(payload).not.toMatch(/computer-networks|academicYear.*2026.*records|in_progress|planned/);
  const repeated = await request();
  expect(await repeated.json()).toEqual(explanation);
  expect(send).toHaveBeenCalledTimes(1);
});

it("잘못된 근거 또는 제공자 오류에는 기본 설명을 유지한다", async () => {
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.stubEnv("GEMINI_MODEL", "gemini-test");
  const send = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: '{"supportingIds":["invented"]}' }] } }] }))
    .mockResolvedValue(new Response(null, { status: 429 }));
  vi.stubGlobal("fetch", send);
  expect(await (await request([])).json()).toMatchObject({ mode: "basic", focus: "required" });
  expect(await (await request([exampleRecords[0], exampleRecords[1]].map((record) => ({ ...record })))).json()).toMatchObject({ mode: "basic", focus: "coursework" });
  // The configured model and one fallback were tried before giving up.
  expect(send).toHaveBeenCalledTimes(3);
});
