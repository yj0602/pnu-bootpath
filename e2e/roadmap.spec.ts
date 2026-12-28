import { expect, test } from "@playwright/test";

test("진단 기록으로 한 학기 로드맵을 생성하고 시간 제약으로 결과를 바꾼다", async ({ page }) => {
  await page.goto("/progress?mode=demo");
  await page.getByRole("link", { name: "로드맵 만들기" }).click();
  await page.getByLabel("목표 학기").selectOption("spring");
  await page.getByRole("button", { name: "로드맵 만들기" }).click();
  const result = page.getByRole("region", { name: "추천 수강 계획" });
  const timeline = result.getByRole("list", { name: "학기별 과목 배치" });
  await expect(result.getByText("예시 시간표")).toBeVisible();
  await expect(timeline.getByText("컴퓨터네트워크")).toBeVisible();
  await expect(timeline.getByText("이수 예상", { exact: true })).toBeVisible();
  await expect(timeline.getByRole("heading")).toHaveCount(1);

  await result.getByRole("button", { name: /대안 1/ }).click();
  await expect(timeline.getByText("머신러닝")).toBeVisible();
  await page.getByLabel("못 듣는 요일").selectOption("0");
  await page.getByLabel("못 듣는 종료 시간").fill("11:15");
  await page.getByRole("button", { name: "로드맵 만들기" }).click();
  await expect(result.getByText(/못 듣는 시간과 겹칩니다/)).toBeVisible();
});

test("모바일에서 직접 입력한 기록을 반영하고 공식 자료의 한계를 표시한다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/progress");
  await page.getByRole("group", { name: "AI 스프린트 PBL 상태" }).getByRole("radio", { name: "완료" }).check();
  await page.getByRole("group", { name: "컴퓨터알고리즘 상태" }).getByRole("radio", { name: "완료" }).check();
  await page.getByRole("link", { name: "로드맵 만들기" }).click();
  await page.getByRole("button", { name: "로드맵 만들기" }).click();

  const records = page.getByRole("list", { name: "반영한 기록" });
  await expect(records.getByText("AI 스프린트 PBL")).toBeVisible();
  const result = page.getByRole("region", { name: "추천 수강 계획" });
  const timeline = result.getByRole("list", { name: "학기별 과목 배치" });
  await expect(timeline.getByText("머신러닝")).toBeVisible();
  await expect(timeline.getByText(/시간 미확인/)).toBeVisible();
  await expect(timeline.getByRole("heading")).toHaveCount(3);
  await expect(timeline.getByText("이수 예상", { exact: true })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
