import { expect, test } from "@playwright/test";

// The sentence interpreter is replaced. The plans in the preview still come from the engine.

test("문장으로 바꾼 조건은 미리보기를 거쳐야 적용된다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/plan/request", async (route) => {
    const { input, candidateId } = route.request().postDataJSON();
    const next = { ...input, blockedSlot: { weekday: 0, start: "09:00", end: "12:00" }, preserveOfferingIds: ["demo-machine-learning-spring"] };
    const [baseline, result] = await Promise.all([input, next].map(async (data) => (await page.request.post("/api/plan", { data })).json()));
    await route.fulfill({ json: {
      baseline: baseline.candidates.find(({ id }: { id: string }) => id === candidateId), input: next, result,
      request: { conditions: ["월요일 09:00–12:00 수강 불가"], unsupported: false, timesUnknown: false },
    } });
  });
  await page.goto("/roadmap?mode=demo");
  await page.getByLabel("문장으로 조건 변경").fill("월요일 오전에 인턴해요");
  await page.getByRole("button", { name: "AI로 해석" }).click();

  const preview = page.getByRole("region", { name: "우회 노선" });
  await expect(preview.getByRole("list", { name: "AI가 해석한 조건" }).getByText("월요일 09:00–12:00 수강 불가")).toBeVisible();
  await expect(preview.getByRole("heading", { name: "이수 예상 1학기 → 2학기" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "2027년 1학기에 이수 예상" })).toBeVisible();
  await expect(page.getByLabel("못 듣는 요일")).toHaveValue("");
  await preview.getByRole("button", { name: "원래 계획으로" }).click();
  await expect(page.getByLabel("문장으로 조건 변경")).toBeFocused();

  await page.getByRole("button", { name: "AI로 해석" }).click();
  await preview.getByRole("button", { name: "이 노선으로 변경" }).click();
  await expect(page.getByRole("heading", { name: "2027년 2학기에 이수 예상" })).toBeVisible();
  await expect(page.getByLabel("못 듣는 요일")).toHaveValue("0");
  await expect(page.getByLabel("못 듣는 종료 시간")).toHaveValue("12:00");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("수강하지 않는 학기는 적용한 뒤 해제할 수 있다", async ({ page }) => {
  await page.route("**/api/plan/request", async (route) => {
    const { input } = route.request().postDataJSON();
    const next = { ...input, skippedTerms: ["spring"] };
    const [baseline, result] = await Promise.all([input, next].map(async (data) => (await page.request.post("/api/plan", { data })).json()));
    await route.fulfill({ json: {
      baseline: baseline.candidates[0], input: next, result,
      request: { conditions: ["1학기 수강 안 함"], unsupported: true, timesUnknown: false },
    } });
  });
  await page.goto("/roadmap?mode=demo");
  await page.getByLabel("문장으로 조건 변경").fill("1학기에 휴학할 거야");
  await page.getByRole("button", { name: "AI로 해석" }).click();
  await expect(page.getByText("문장의 다른 내용은 반영하지 못했습니다.")).toBeVisible();
  await page.getByRole("button", { name: "이 노선으로 변경" }).click();
  await expect(page.getByRole("heading", { name: "2027년 2학기에 이수 예상" })).toBeVisible();
  await page.getByRole("button", { name: "1학기 수강 안 함 해제" }).click();
  await expect(page.getByRole("button", { name: "1학기 수강 안 함 해제" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "2027년 1학기에 이수 예상" })).toBeVisible();
});

test("AI가 응답하지 않아도 계획은 그대로이고 직접 조건을 바꿀 수 있다", async ({ page }) => {
  await page.route("**/api/plan/request", (route) => route.fulfill({ status: 503, json: { reason: "unavailable" } }));
  await page.goto("/roadmap?mode=demo");
  await page.getByLabel("문장으로 조건 변경").fill("월요일 오전에 인턴해요");
  await page.getByRole("button", { name: "AI로 해석" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "AI 응답을 받지 못했습니다" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "2027년 1학기에 이수 예상" })).toBeVisible();
  await page.getByLabel("학기당 추가 학점 한도").fill("3");
  await page.getByRole("button", { name: "로드맵 만들기", exact: true }).click();
  await expect(page.getByRole("heading", { name: "2027년 1학기에 이수 예상" })).toBeVisible();
});
