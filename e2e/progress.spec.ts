import { expect, test } from "@playwright/test";

test("예시 기록에서 현재와 예상 결과를 보고 필수 과목을 변경한다", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "예시로 시작" }).click();
  await expect(page.getByRole("heading", { name: "이수 진단", exact: true })).toBeVisible();
  const result = page.getByRole("region", { name: "진단 결과" });
  await expect(result.getByRole("heading", { name: "이수까지 1과목 남았어요" })).toBeVisible();
  await expect(result.getByText(/충족 예상/)).toBeVisible();

  await page.getByRole("group", { name: "AI 스프린트 PBL 상태" }).getByRole("radio", { name: "안 들음" }).check();
  await expect(result.getByRole("heading", { name: "이수까지 2과목 남았어요" })).toBeVisible();
  await expect(result.getByText("중급형 1에는 AI 스프린트 PBL이 꼭 들어가요.")).toBeVisible();

  await page.getByRole("button", { name: "기준·출처" }).click();
  await expect(page.getByRole("dialog", { name: "기준과 출처" }).getByRole("link", { name: /2026학년도 트랙 이수 신청 안내/ })).toBeVisible();
});

test("직접 입력한 기록이 같은 브라우저에서 복원되고 예시와 분리된다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/progress");
  await page.getByRole("group", { name: "머신러닝 상태" }).getByRole("radio", { name: "완료" }).check();
  await page.getByLabel("머신러닝 수강 학년도").selectOption("2025");
  await expect(page.getByText("이 브라우저에 저장됨")).toBeVisible();

  await page.getByRole("link", { name: "예시", exact: true }).click();
  await expect(page.getByRole("group", { name: "머신러닝 상태" }).getByRole("radio", { name: "안 들음" })).toBeChecked();
  await page.getByRole("link", { name: "내 기록", exact: true }).click();
  await expect(page.getByRole("group", { name: "머신러닝 상태" }).getByRole("radio", { name: "완료" })).toBeChecked();
  await expect(page.getByLabel("머신러닝 수강 학년도")).toHaveValue("2025");
  await expect(page.getByRole("group", { name: "AI 스프린트 PBL 상태" }).getByRole("radio", { name: "안 들음" })).toBeChecked();

  await page.reload();
  await expect(page.getByLabel("머신러닝 수강 학년도")).toHaveValue("2025");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
