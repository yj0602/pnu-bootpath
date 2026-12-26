import { expect, test } from "@playwright/test";

test("내 기록 로드맵의 노선도와 시뮬레이션은 서로 다른 React 키를 사용한다", async ({ page }) => {
  const duplicateKeyErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && message.text().includes("Encountered two children with the same key")) {
      duplicateKeyErrors.push(message.text());
    }
  });
  await page.goto("/roadmap");
  await page.getByRole("button", { name: "로드맵 생성", exact: true }).click();
  await expect(page.locator(".result-transition")).toContainText("컴퓨터알고리즘");
  await expect(page.getByText("미개설 시뮬레이션", { exact: true })).toBeVisible();
  expect(duplicateKeyErrors).toEqual([]);
});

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

test("신청 잠금이 미개설 대안을 차단하고 명시적으로 해제할 수 있다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/roadmap?mode=demo");
  const route = page.locator(".result-transition");
  await route.getByRole("button", { name: /컴퓨터네트워크/ }).click();
  const details = page.getByRole("dialog", { name: "컴퓨터네트워크" });
  await details.getByRole("button", { name: "직접 잠금" }).click();
  await expect(details.getByRole("status")).toHaveText("직접 잠금");
  await details.getByRole("button", { name: "잠금 해제" }).click();
  await details.getByLabel("내가 기록한 참여 상태").selectOption("applied");
  await expect(details.getByRole("status")).toHaveText("신청 기본 잠금");
  await details.getByRole("button", { name: "과목 상세 닫기" }).click();

  await page.getByText("미개설 시뮬레이션", { exact: true }).click();
  await page.getByRole("button", { name: "대체 계획 보기" }).click();
  const preview = page.locator(".cancellation-preview");
  await expect(preview.getByText("신청 기본 잠금", { exact: true })).toBeVisible();
  await expect(preview.getByRole("button", { name: "이 대안 적용" })).toHaveCount(0);
  await expect(route.getByText("컴퓨터네트워크")).toBeVisible();
  await preview.getByRole("button", { name: "잠금 해제" }).click();
  await expect(route.getByText("신청", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "대체 계획 보기" }).click();
  await expect(preview.getByRole("list", { name: "학기별 과목 배치" }).getByText("머신러닝")).toBeVisible();
  await expect(preview.getByText("컴퓨터네트워크 → 머신러닝", { exact: true })).toBeVisible();
  await preview.getByRole("button", { name: "이 대안 적용" }).click();
  await expect(route.getByText("머신러닝")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("내 기록 로드맵을 다시 열어도 참여 확정과 기본 잠금을 복원한다", async ({ page }) => {
  await page.goto("/roadmap");
  await page.getByRole("button", { name: "로드맵 생성", exact: true }).click();
  const course = page.locator(".result-transition").getByRole("button", { name: /컴퓨터알고리즘/ });
  await course.click();
  const details = page.getByRole("dialog", { name: "컴퓨터알고리즘" });
  await details.getByLabel("내가 기록한 참여 상태").selectOption("confirmed");
  await expect(details.getByRole("status")).toHaveText("참여 확정 기본 잠금");
  await details.getByRole("button", { name: "과목 상세 닫기" }).click();
  await page.reload();
  await course.click();
  await expect(details.getByLabel("내가 기록한 참여 상태")).toHaveValue("confirmed");
  await expect(details.getByRole("status")).toHaveText("참여 확정 기본 잠금");
  await page.goto("/progress");
  await page.getByRole("button", { name: "이수 요건 확인" }).click();
  await page.getByRole("link", { name: "로드맵 만들기" }).click();
  await course.click();
  await expect(details.getByRole("status")).toHaveText("참여 확정 기본 잠금");
});
