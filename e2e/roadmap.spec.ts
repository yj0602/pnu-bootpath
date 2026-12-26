import { expect, test } from "@playwright/test";

test("진단 기록으로 한 학기 로드맵을 생성하고 시간 제약으로 결과를 바꾼다", async ({ page }) => {
  await page.goto("/progress?mode=demo");
  await page.getByRole("link", { name: "로드맵 만들기" }).click();
  await page.getByLabel("목표 학기").selectOption("spring");
  await page.getByRole("button", { name: "로드맵 생성" }).click();
  const result = page.getByRole("region", { name: "추천 수강 계획" });
  const timeline = result.getByRole("list", { name: "학기별 과목 배치" });
  await expect(result.getByText("조건부 계획")).toBeVisible();
  await expect(timeline.getByText("컴퓨터네트워크")).toBeVisible();
  await expect(timeline.getByText("이수 예상", { exact: true })).toBeVisible();
  await expect(timeline.getByRole("heading")).toHaveCount(1);

  await result.getByRole("button", { name: /대안 1/ }).click();
  await expect(timeline.getByText("머신러닝")).toBeVisible();
  await page.getByText("수강 불가 시간 설정").click();
  await page.getByLabel("요일").selectOption("0");
  await page.getByLabel("종료 시간").fill("11:15");
  await page.getByRole("button", { name: "로드맵 생성" }).click();
  await expect(result.getByText(/수강 불가 시간과 충돌/)).toBeVisible();
});

test("모바일에서 직접 입력한 기록을 반영하고 공식 자료의 한계를 표시한다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/progress");
  await page.getByLabel("AI 스프린트 PBL 상태").selectOption("completed");
  await page.getByLabel("컴퓨터알고리즘 상태").selectOption("completed");
  await page.getByRole("button", { name: "이수 요건 확인" }).click();
  await page.getByRole("link", { name: "로드맵 만들기" }).click();
  await page.getByRole("button", { name: "로드맵 생성" }).click();

  const records = page.getByRole("region", { name: "반영한 기록" });
  await expect(records.getByText("AI 스프린트 PBL")).toBeVisible();
  const result = page.getByRole("region", { name: "추천 수강 계획" });
  const timeline = result.getByRole("list", { name: "학기별 과목 배치" });
  await expect(timeline.getByText("머신러닝")).toBeVisible();
  await expect(timeline.getByText("개설·시간표 확인 필요")).toBeVisible();
  await expect(timeline.getByRole("heading")).toHaveCount(3);
  await expect(timeline.getByText("이수 예상", { exact: true })).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
