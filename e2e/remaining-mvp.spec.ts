import { expect, test } from "@playwright/test";

test("시간 충돌 대안을 선택하고 원래 계획과 비교한 뒤 적용 또는 해제한다", async ({ page }) => {
  await page.goto("/roadmap?mode=demo");
  const route = page.locator(".result-transition");
  await page.getByText("미개설 시뮬레이션", { exact: true }).click();
  await page.getByRole("button", { name: "이 시간 참여 불가" }).click();
  const preview = page.locator(".cancellation-preview");
  await expect(preview.getByRole("heading", { name: "일정 충돌 가정 비교" })).toBeVisible();
  await expect(preview.getByText("학기 이동")).toBeVisible();
  await expect(route.getByText("컴퓨터네트워크")).toBeVisible();
  await preview.getByLabel("비교할 대안").selectOption("demo-data-mining-fall");
  await expect(preview.getByText("컴퓨터네트워크 → 데이터마이닝")).toBeVisible();
  await preview.getByRole("button", { name: "이 대안 적용" }).click();
  await expect(route.getByText("데이터마이닝")).toBeVisible();
  await expect(page.getByText("일정 가정 1건 적용 중")).toBeVisible();
  await page.getByRole("button", { name: "일정 가정 해제" }).click();
  await expect(route.getByText("컴퓨터네트워크")).toBeVisible();
});

test("모바일에서 과거 모집을 비교하고 클라우드 AI 진단의 근거를 연다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 750 });
  await page.goto("/");
  await page.getByRole("link", { name: "프로그램 탐색", exact: true }).click();
  await expect(page.getByText("모집 종료", { exact: true })).toHaveCount(3);
  await page.getByText("두 참조 자료의 공통 이수 모델 8개").click();
  await expect(page.getByText(/선택한 중·고급 교과형 6과목/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("link", { name: /AI 스프린트 PBL/ }).click();
  await expect(page).toHaveURL(/\/programs\/ai-sprint-pbl$/);
  await expect(page.getByText("개설 및 신청 자격 확인 필요")).toBeVisible();
  await page.getByRole("link", { name: "예시 진단에서 요건 확인" }).click();
  await page.getByRole("button", { name: "진단 근거 설명 보기" }).click();
  await expect(page.getByRole("heading", { name: "공식 근거로 보는 진단" })).toBeVisible();
  await expect(page.getByRole("link", { name: /2026학년도 트랙 이수 신청 안내/ }).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
