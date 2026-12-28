import { expect, test } from "@playwright/test";

test("프로그램 화면의 모든 트랙에서 진단을 시작할 수 있다", async ({ page }) => {
  await page.goto("/programs");
  await expect(page.getByText("준비 중")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /진단하기$/ })).toHaveCount(7);
  await page.getByRole("link", { name: "AI융합보안 진단하기" }).click();
  await expect(page.getByLabel("트랙", { exact: true })).toHaveValue("security-ai");
  await expect(page.getByRole("group", { name: "정보보안 상태" })).toBeVisible();
});

test("AI 스프린트 PBL 없이 융합 AI 중급형을 채우고 목표를 다시 불러온다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/progress");
  await expect(page.getByRole("heading", { name: "이수까지 3과목" })).toBeVisible();
  await page.getByRole("button", { name: "융합 AI로 보기" }).click();
  await expect(page.getByRole("heading", { name: "이수까지 1과목" })).toBeVisible();
  await expect(page.getByRole("group", { name: "AI 스프린트 PBL 상태" })).toHaveCount(0);
  await page.getByRole("group", { name: "NVIDIA 딥러닝 PBL 상태" }).getByRole("radio", { name: "완료" }).check();
  await expect(page.getByRole("heading", { name: "이수 요건 충족" })).toBeVisible();
  await expect(page.getByText("이 브라우저에 저장됨")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("트랙", { exact: true })).toHaveValue("convergence-ai");
  await expect(page.getByRole("heading", { name: "이수 요건 충족" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("융합 AI 중급형", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("클라우드 AI에서 이수한 딥러닝 PBL로 중급형 2를 채운다", async ({ page }) => {
  // The evidence must not depend on the model.
  await page.route("**/api/explain", (route) => route.fulfill({ json: { mode: "basic", summary: [] } }));
  await page.goto("/progress");
  const routes = page.getByRole("group", { name: "이수 모델 선택" });
  await expect(routes.getByRole("button")).toHaveCount(1);
  await expect(routes.getByText("필수: AI 스프린트 PBL, 컴퓨터알고리즘")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "컴퓨터알고리즘" }).getByText("필수", { exact: true }).last()).toBeVisible();
  await page.getByRole("group", { name: "NVIDIA 딥러닝 PBL 상태" }).getByRole("radio", { name: "완료" }).check();
  await expect(page.getByRole("heading", { name: "이수 요건 충족" })).toBeVisible();
  await expect(routes.getByRole("button", { name: /중급형 2 · 충족/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "AI로 결과 설명" }).click();
  await expect(page.getByText("AI 설명을 받지 못했습니다.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "다시 시도" })).toBeVisible();
  await expect(page.getByRole("link", { name: /부트캠프 트랙 이수 가이드/ }).first()).toBeVisible();
});

test("생성형 AI 고급형의 이수 모델을 비교하고 고른 모델로 로드맵을 만든다", async ({ page }) => {
  await page.goto("/progress?track=generative-ai&stage=advanced");
  const routes = page.getByRole("group", { name: "이수 모델 선택" });
  await expect(routes.getByRole("button")).toHaveCount(3);
  await expect(page.getByText(/고급형 1·고급형 4에 필요한 딥러닝 PBL은 2026년 운영이 종료되었습니다. 이수한 경우 인정됩니다./)).toBeVisible();
  await page.getByRole("link", { name: "로드맵 만들기" }).click();
  await page.getByRole("button", { name: "로드맵 만들기", exact: true }).click();
  const options = page.getByRole("group", { name: "수강 계획 선택" });
  await expect(page.getByRole("heading", { name: /겨울계절학기에 이수 예상/ })).toBeVisible();
  await expect(options.getByRole("button", { name: /고급형 2/ })).toBeVisible();
  await expect(options.getByRole("button", { name: /고급형 3/ }).first()).toBeVisible();

  await page.getByRole("link", { name: "이수 진단", exact: true }).click();
  await routes.getByRole("button", { name: /고급형 5/ }).click();
  await expect(page.getByRole("heading", { name: "이수까지 7과목" })).toBeVisible();
  await page.getByRole("link", { name: "로드맵 만들기" }).click();
  await page.getByLabel("학기당 추가 학점 한도").fill("12");
  await page.getByRole("button", { name: "로드맵 만들기", exact: true }).click();
  await expect(page.getByText(/추가 21학점/)).toBeVisible();
  await expect(page.getByRole("button", { name: "고급형 5", exact: true })).toBeVisible();
  await expect(page.getByRole("list", { name: "학기별 과목 배치" }).getByText("생성형 AI PBL")).toHaveCount(0);
});

test("로드맵에서 트랙을 바꾸면 이전 가정을 버리고 새 트랙의 과목으로 계획한다", async ({ page }) => {
  await page.goto("/roadmap?mode=demo");
  await page.getByRole("button", { name: /^폐강되면/ }).click();
  await page.getByRole("button", { name: "이 노선으로 변경" }).click();
  await expect(page.getByRole("button", { name: "과목 제외 1건 해제" })).toBeVisible();
  await page.getByLabel("트랙", { exact: true }).selectOption("industrial-ai");
  await expect(page.getByText(/조건이 변경되었습니다/)).toBeVisible();
  await page.getByRole("button", { name: "로드맵 만들기", exact: true }).click();
  const board = page.getByRole("list", { name: "학기별 과목 배치" });
  await expect(board.getByText("머신러닝")).toHaveCount(0);
  await expect(board.getByText(/제조공학|데이터마이닝|생산운영관리|인공지능개론|품질경영/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "과목 제외 1건 해제" })).toHaveCount(0);
});
