import { expect, test } from "@playwright/test";

test("내 기록 로드맵의 노선도와 시뮬레이션은 서로 다른 React 키를 사용한다", async ({ page }) => {
  const duplicateKeyErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && message.text().includes("Encountered two children with the same key")) {
      duplicateKeyErrors.push(message.text());
    }
  });
  await page.goto("/roadmap");
  await page.getByRole("button", { name: "로드맵 만들기", exact: true }).click();
  await expect(page.locator(".route-map")).toContainText("컴퓨터알고리즘");
  await page.getByRole("button", { name: /^폐강되면/ }).first().click();
  await expect(page.getByRole("region", { name: "우회 노선" })).toBeVisible();
  expect(duplicateKeyErrors).toEqual([]);
});

test("미개설 대안을 비교하고 적용하거나 해제할 수 있다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/roadmap?mode=demo");
  const active = page.locator(".route-map");
  await expect(active.getByText("컴퓨터네트워크")).toBeVisible();
  await page.getByRole("button", { name: /^폐강되면/ }).click();
  await expect(page.getByRole("heading", { name: "1학기 이수는 그대로예요" })).toBeVisible();
  await expect(active.getByText("대체 과목")).toBeVisible();
  await expect(active.getByText("머신러닝")).toBeVisible();
  await expect(active.getByText("컴퓨터네트워크")).toBeVisible();
  await page.getByRole("button", { name: "원래 계획으로" }).click();
  await expect(active.getByText("머신러닝")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^폐강되면/ })).toBeFocused();
  await page.getByRole("button", { name: /^폐강되면/ }).click();
  await page.getByRole("button", { name: "이 노선으로 변경" }).click();
  await expect(active.getByText("머신러닝")).toBeVisible();
  await page.getByRole("button", { name: "폐강 가정 1건 해제" }).click();
  await expect(active.getByText("컴퓨터네트워크")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("신청 잠금이 미개설 대안을 차단하고 명시적으로 해제할 수 있다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/roadmap?mode=demo");
  const route = page.locator(".route-map");
  await route.getByRole("button", { name: /^컴퓨터네트워크/ }).click();
  const details = page.getByRole("dialog", { name: "컴퓨터네트워크" });
  await details.getByRole("button", { name: "잠금", exact: true }).click();
  await expect(details.getByRole("status")).toHaveText("직접 잠금");
  await details.getByRole("button", { name: "잠금 해제" }).click();
  await details.getByRole("radio", { name: "신청", exact: true }).check();
  await expect(details.getByRole("status")).toHaveText("신청 기본 잠금");
  await details.getByRole("button", { name: "과목 상세 닫기" }).click();

  await page.getByRole("button", { name: /^폐강되면/ }).click();
  const preview = page.getByRole("region", { name: "우회 노선" });
  await expect(preview.getByText("신청 기본 잠금", { exact: true })).toBeVisible();
  await expect(preview.getByRole("button", { name: "이 노선으로 변경" })).toHaveCount(0);
  await expect(route.getByText("컴퓨터네트워크")).toBeVisible();
  await preview.getByRole("button", { name: "잠금 해제" }).click();
  await expect(route.getByText("신청", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^폐강되면/ }).click();
  await expect(route.getByText("머신러닝")).toBeVisible();
  await expect(preview.getByText(/컴퓨터네트워크 → 머신러닝/)).toBeVisible();
  await preview.getByRole("button", { name: "이 노선으로 변경" }).click();
  await expect(route.getByText("머신러닝")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("내 기록 로드맵을 다시 열어도 참여 확정과 기본 잠금을 복원한다", async ({ page }) => {
  await page.goto("/roadmap");
  await page.getByRole("button", { name: "로드맵 만들기", exact: true }).click();
  const course = page.locator(".route-map").getByRole("button", { name: /컴퓨터알고리즘 시간/ });
  await course.click();
  const details = page.getByRole("dialog", { name: "컴퓨터알고리즘" });
  await details.getByRole("radio", { name: "참여 확정" }).check();
  await expect(details.getByRole("status")).toHaveText("참여 확정 기본 잠금");
  await details.getByRole("button", { name: "과목 상세 닫기" }).click();
  await page.reload();
  await course.click();
  await expect(details.getByRole("radio", { name: "참여 확정" })).toBeChecked();
  await expect(details.getByRole("status")).toHaveText("참여 확정 기본 잠금");
  await page.goto("/progress");
  await page.getByRole("link", { name: "로드맵 만들기" }).click();
  await course.click();
  await expect(details.getByRole("status")).toHaveText("참여 확정 기본 잠금");
});
