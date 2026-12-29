import { expect, test } from "@playwright/test";

const row = (no: number, name: string, number: string) => `${no}\t${name}\t${number}\t001\t3\t전공선택\t월 09:00(75) 000-001\t`;

test("수강확인 표를 붙여넣어 확인한 뒤 반영하고, 되돌리거나 저장된 기록을 다시 연다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  const requests: string[] = [];
  await page.goto("/progress");
  await page.getByRole("button", { name: "수강 내역 붙여넣기" }).click();
  page.on("request", (request) => { if (request.method() === "POST") requests.push(request.url()); });
  const dialog = page.getByRole("dialog", { name: "수강 내역 붙여넣기" });
  await dialog.getByLabel("수강확인 표").fill("표가 아닌 글");
  await expect(dialog.getByText("과목을 찾지 못했습니다.", { exact: false })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "반영", exact: true })).toBeDisabled();
  await dialog.getByLabel("수강확인 표").fill([row(1, "운영체제", "CB1501021"), row(2, "컴퓨터알고리즘", "CB1501023"), row(3, "컴퓨터네트워크", "CB2001116")].join("\n"));
  await expect(dialog.getByText("인정 과목: 컴퓨터알고리즘, 컴퓨터네트워크")).toBeVisible();
  await expect(dialog.getByText("반영하지 않는 과목: 운영체제")).toBeVisible();
  await dialog.getByLabel("수강 학년도").selectOption("2025");
  expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await dialog.getByRole("button", { name: "2과목 반영" }).click();

  await expect(dialog).toBeHidden();
  const networks = page.getByRole("group", { name: "컴퓨터네트워크 상태" });
  await expect(networks.getByRole("radio", { name: "완료" })).toBeChecked();
  await expect(page.getByLabel("컴퓨터네트워크 수강 학년도")).toHaveValue("2025");
  await expect(page.getByText("2과목을 반영했습니다.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.reload();
  await expect(networks.getByRole("radio", { name: "완료" })).toBeChecked();
  expect(requests).toEqual([]);

  await page.getByRole("button", { name: "수강 내역 붙여넣기" }).click();
  await dialog.getByLabel("수강확인 표").fill(row(1, "컴퓨터네트워크", "CB2001116"));
  await dialog.getByRole("radio", { name: "듣는 중" }).check();
  await dialog.getByRole("button", { name: "1과목 반영" }).click();
  await expect(networks.getByRole("radio", { name: "듣는 중" })).toBeChecked();
  await page.getByRole("button", { name: "되돌리기" }).click();
  await expect(networks.getByRole("radio", { name: "완료" })).toBeChecked();
});
