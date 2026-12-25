import { expect, test } from "@playwright/test";

test("예시 기록에서 현재와 예상 결과를 보고 필수 과목을 변경한다", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "예시로 시작" }).click();
  await expect(page.getByRole("heading", { name: "클라우드 AI 이수 진단" })).toBeVisible();
  const result = page.getByRole("region", { name: "진단 결과" });
  await expect(result.getByText("요건 미충족", { exact: true })).toBeVisible();
  await expect(result.getByText("충족 예상", { exact: true })).toBeVisible();

  await page.getByLabel("AI 스프린트 PBL 상태").selectOption("");
  await page.getByRole("button", { name: "이수 요건 확인" }).click();
  await expect(result.getByText("미충족 예상", { exact: true })).toBeVisible();
  await expect(result.getByText("AI 스프린트 PBL의 다음 모집 일정을 확인하세요.")).toBeVisible();

  await page.getByText("적용 기준과 출처").click();
  await expect(page.getByRole("link", { name: "2026학년도 트랙 이수 신청 안내" })).toBeVisible();
});

test("직접 입력한 기록이 같은 브라우저에서 복원되고 예시와 분리된다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/progress");
  await page.getByLabel("머신러닝 상태").selectOption("completed");
  await page.getByLabel("머신러닝 수강 학년도").selectOption("2025");
  await page.getByRole("button", { name: "이수 요건 확인" }).click();
  await expect(page.getByText("이 브라우저에 입력 기록을 저장했습니다.")).toBeVisible();

  await page.getByRole("link", { name: "예시 기록" }).click();
  await expect(page.getByLabel("머신러닝 상태")).toHaveValue("");
  await page.getByRole("link", { name: "내 기록", exact: true }).click();
  await expect(page.getByLabel("머신러닝 상태")).toHaveValue("completed");
  await expect(page.getByLabel("머신러닝 수강 학년도")).toHaveValue("2025");
  await expect(page.getByLabel("AI 스프린트 PBL 상태")).toHaveValue("");

  await page.reload();
  await expect(page.getByLabel("머신러닝 수강 학년도")).toHaveValue("2025");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
