import { expect, test } from "@playwright/test";

test("로드맵을 만들면 대체할 수 없는 과목을 미리 알리고 상담용 요약에 넣는다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 750 });
  await page.goto("/progress");
  await page.getByRole("link", { name: "로드맵 만들기" }).click();
  await page.getByRole("button", { name: "로드맵 만들기", exact: true }).click();
  await expect(page.getByText("못 들으면 2학기까지 이수할 수 없는 과목: 컴퓨터알고리즘, AI 스프린트 PBL")).toBeVisible();
  const board = page.getByRole("list", { name: "학기별 과목 배치" });
  await expect(board.getByText("대체 불가")).toHaveCount(2);
  await expect(page.getByRole("button", { name: /^추천/ })).toContainText("대체 불가 2과목");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await page.getByRole("button", { name: "상담용 요약" }).click();
  await expect(page.getByText("대체할 수 없는 과목의 2027년 개설 여부: 컴퓨터알고리즘, AI 스프린트 PBL")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "폐강되면? AI 스프린트 PBL" }).click();
  await expect(page.getByRole("heading", { name: "폐강 시 가능한 우회로 없음" })).toBeVisible();
});

test("위험 계산이 실패해도 계획을 쓸 수 있고 다시 시도할 수 있다", async ({ page }) => {
  let fail = true;
  await page.route("**/api/plan/risk", (route) => fail ? route.fulfill({ status: 503, json: {} }) : route.continue());
  await page.goto("/roadmap?mode=demo");
  await expect(page.getByText("과목별 대체 계획을 계산하지 못했습니다.")).toBeVisible();
  await expect(page.getByRole("list", { name: "학기별 과목 배치" }).getByText("머신러닝")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "다시 시도" }).click();
  await expect(page.getByText("못 들으면 이수가 늦어지는 과목: 머신러닝 → 데이터마이닝 (2학기 이수)")).toBeVisible();
});
