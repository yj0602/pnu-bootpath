import { expect, test } from "@playwright/test";

test("트랙을 비교해 고르면 목표가 바뀌고 다시 열어도 유지된다", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/progress");
  await page.getByRole("group", { name: "AI 스프린트 PBL 상태" }).getByRole("radio", { name: "완료" }).check();
  await page.getByRole("button", { name: "트랙 비교" }).click();
  const dialog = page.getByRole("dialog", { name: "트랙별 남은 과목" });
  await expect(dialog.getByRole("row")).toHaveCount(8);
  await expect(dialog.getByRole("button", { name: "클라우드 AI 중급형 2과목 남음" })).toHaveAttribute("aria-pressed", "true");
  expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await dialog.getByRole("button", { name: /^생성형 AI 고급형/ }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("트랙", { exact: true })).toHaveValue("generative-ai");
  await expect(page.getByRole("radio", { name: "고급형" })).toBeChecked();
  await expect(page.getByText("이 브라우저에 저장됨")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("트랙", { exact: true })).toHaveValue("generative-ai");
});

test("용어를 누르면 설명이 열리고 Escape로 닫힌다", async ({ page }) => {
  await page.goto("/progress?mode=demo");
  const term = page.getByRole("button", { name: "중급 교과형" });
  await term.click();
  const note = page.getByRole("note").filter({ hasText: "정규학기 전공 수업" });
  await expect(note).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(note).toBeHidden();
  await expect(term).toBeFocused();
});

test("화면에 보이는 계획을 상담용 한 장으로 인쇄한다", async ({ page }) => {
  await page.addInitScript(() => { window.print = () => { document.title = "printed"; }; });
  await page.goto("/roadmap?mode=demo");
  await page.getByRole("button", { name: /^대안 1/ }).click();
  await page.getByRole("button", { name: "상담용 요약" }).click();
  const report = page.getByRole("dialog", { name: "클라우드 AI 중급형 1" });
  await expect(report.getByRole("heading", { name: "학기 계획 · 2027년 2학기 이수 예상" })).toBeVisible();
  await expect(report.getByText("데이터마이닝 (3학점)")).toBeVisible();
  await expect(report.getByText("공식 이수 승인이 아닙니다.", { exact: false })).toBeVisible();
  await report.getByRole("button", { name: "인쇄·PDF 저장" }).click();
  await expect(page).toHaveTitle("printed");
  await page.emulateMedia({ media: "print" });
  await expect(report.getByRole("heading", { name: "이수 요건" })).toBeVisible();
  await expect(report.getByRole("button", { name: "인쇄·PDF 저장" })).toBeHidden();
  await expect(page.getByRole("navigation", { name: "주 메뉴" })).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await report.getByRole("button", { name: "상담용 요약 닫기" }).click();
  await expect(page.getByRole("button", { name: "상담용 요약" })).toBeFocused();
});
