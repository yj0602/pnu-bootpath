import { expect, test } from "@playwright/test";

test("첫 방문 홈은 과목 기록 없이 트랙 선택부터 시작한다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 750 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "부트캠프 이수 진단과 학기 계획" })).toBeVisible();
  await expect(page.getByRole("list", { name: "이수까지의 노선" })).toHaveCount(0);
  await expect(page.getByText("컴퓨터알고리즘")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "저장된 기록" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("link", { name: "생성형 AI 진단하기" }).click();
  await expect(page.getByLabel("트랙", { exact: true })).toHaveValue("generative-ai");
  await expect(page.getByRole("radio", { name: "완료" }).first()).toBeVisible();
  await expect(page.getByRole("radio", { name: "완료", checked: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "기록 지우기" })).toHaveCount(0);
});

test("저장된 기록이 있어도 홈은 시작 화면이고 이어서 볼 수 있다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 750 });
  await page.goto("/progress?track=generative-ai&stage=advanced");
  await page.getByRole("group", { name: "컴퓨터알고리즘 상태" }).getByRole("radio", { name: "완료" }).check();
  await expect(page.getByText("이 브라우저에 저장됨")).toBeVisible();
  await page.goto("/");
  const saved = page.getByRole("region", { name: "저장된 기록" });
  await expect(saved.getByText("생성형 AI 고급형")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("부트캠프 이수 진단과 학기 계획");
  await expect(page.getByRole("heading", { name: "트랙 선택" })).toBeVisible();
  await expect(page.getByRole("list", { name: "이수까지의 노선" })).toHaveCount(0);
  await expect(saved.getByRole("link", { name: "로드맵 열기" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await saved.getByRole("link", { name: "이어서 보기" }).click();
  await expect(page.getByLabel("트랙", { exact: true })).toHaveValue("generative-ai");
  await expect(page.getByRole("group", { name: "컴퓨터알고리즘 상태" }).getByRole("radio", { name: "완료" })).toBeChecked();
});

test("기록을 지우고 되돌릴 수 있으며 지우면 홈의 저장된 기록도 사라진다", async ({ page }) => {
  await page.goto("/progress");
  const completed = page.getByRole("group", { name: "컴퓨터알고리즘 상태" }).getByRole("radio", { name: "완료" });
  await completed.check();
  await page.getByRole("button", { name: "기록 지우기" }).click();
  await expect(page.getByText("모든 트랙의 기록을 지웠습니다.")).toBeVisible();
  await expect(completed).not.toBeChecked();
  const undo = page.getByRole("button", { name: "되돌리기" });
  await expect(undo).toBeFocused();
  await undo.click();
  await expect(completed).toBeChecked();
  await expect(page.getByText("이 브라우저에 저장됨")).toBeVisible();
  await page.reload();
  await expect(completed).toBeChecked();

  await page.getByRole("button", { name: "기록 지우기" }).click();
  await expect(page.getByText("모든 트랙의 기록을 지웠습니다.")).toBeVisible();
  await page.reload();
  await expect(completed).not.toBeChecked();
  await page.getByRole("link", { name: "홈", exact: true }).click();
  await expect(page.getByRole("heading", { name: "트랙 선택" })).toBeVisible();
  await expect(page.getByRole("region", { name: "저장된 기록" })).toHaveCount(0);
});
