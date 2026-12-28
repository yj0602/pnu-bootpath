import { expect, test } from "@playwright/test";

test("시간 충돌 대안을 선택하고 원래 계획과 비교한 뒤 적용 또는 해제한다", async ({ page }) => {
  await page.goto("/roadmap?mode=demo");
  const route = page.locator(".route-map");
  await page.getByRole("button", { name: /^시간이 겹치면/ }).click();
  const preview = page.getByRole("region", { name: "우회 노선" });
  await expect(preview.getByRole("heading", { name: "이수 예상이 1학기에서 2학기로 늦어져요" })).toBeVisible();
  await expect(route.getByText("시간 겹침")).toBeVisible();
  await expect(route.getByText("학기 이동")).toBeVisible();
  await preview.getByRole("button", { name: /데이터마이닝/ }).click();
  await expect(preview.getByText(/컴퓨터네트워크 → 데이터마이닝/)).toBeVisible();
  await preview.getByRole("button", { name: "이 노선으로 변경" }).click();
  await expect(route.getByText("데이터마이닝")).toBeVisible();
  await page.getByRole("button", { name: "시간 가정 1건 해제" }).click();
  await expect(route.getByText("컴퓨터네트워크")).toBeVisible();
});

test("모바일에서 과거 모집을 비교하고 클라우드 AI 진단의 근거를 연다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 750 });
  await page.goto("/");
  await page.getByRole("link", { name: "프로그램", exact: true }).click();
  await expect(page.getByText("모집 종료", { exact: true })).toHaveCount(5);
  await page.getByRole("button", { name: "기준·출처" }).click();
  await expect(page.getByText(/선택한 중·고급 교과형 6과목/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: /AI 스프린트 PBL/ }).click();
  await expect(page).toHaveURL(/\/programs\/ai-sprint-pbl$/);
  await expect(page.getByText("개설과 신청 자격 확인 필요")).toBeVisible();
  await page.getByRole("link", { name: "클라우드 AI 중급형 진단하기" }).click();
  await page.getByRole("button", { name: "왜 이런 결과인가요?" }).click();
  await expect(page.getByRole("heading", { name: "판정 근거" })).toBeVisible();
  await expect(page.getByRole("link", { name: /2026학년도 트랙 이수 신청 안내/ }).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
