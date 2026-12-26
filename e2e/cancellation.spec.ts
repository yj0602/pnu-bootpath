import { expect, test } from "@playwright/test";

test("미개설 대안을 비교하고 적용하거나 해제할 수 있다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/roadmap?mode=demo");
  const active = page.locator(".roadmap-result > div").filter({ has: page.locator(".result-transition") }).locator(".result-transition");
  await expect(active.getByText("컴퓨터네트워크")).toBeVisible();
  await page.getByText("미개설 시뮬레이션", { exact: true }).click();
  await page.getByRole("button", { name: "대체 계획 보기" }).click();
  await expect(page.getByRole("heading", { name: "미개설 가정 비교" })).toBeVisible();
  await expect(page.locator(".cancellation-preview").getByText("머신러닝", { exact: true }).last()).toBeVisible();
  await expect(active.getByText("컴퓨터네트워크")).toBeVisible();
  await page.getByRole("button", { name: "미리보기 닫기" }).click();
  await expect(active.getByText("컴퓨터네트워크")).toBeVisible();
  await page.getByRole("button", { name: "대체 계획 보기" }).click();
  await page.getByRole("button", { name: "이 대안 적용" }).click();
  await expect(active.getByText("머신러닝")).toBeVisible();
  await expect(page.getByText("미개설 가정 1건 적용 중")).toBeVisible();
  await page.getByRole("button", { name: "미개설 가정 해제" }).click();
  await expect(active.getByText("컴퓨터네트워크")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
