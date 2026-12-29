import { expect, test } from "@playwright/test";

test("빠른 이동을 키보드로 열고 닫거나 검색 결과를 실행할 수 있다", async ({ page }) => {
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "빠른 이동", exact: true });
  await trigger.focus();
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: "빠른 이동" });
  const field = palette.getByRole("combobox");
  await expect(field).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(palette).not.toBeVisible();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await field.fill("로드맵");
  await field.press("ArrowDown");
  await expect(palette.getByRole("option", { name: /예시 로드맵/ })).toHaveAttribute("aria-selected", "true");
  await field.press("Enter");
  await expect(page).toHaveURL(/\/roadmap\?mode=demo/);
  await expect(page.getByRole("list", { name: "학기별 과목 배치" })).toBeVisible();
});

test("로드맵 상세를 닫으면 과목 행에 포커스가 돌아오고 갱신 오류 시 이전 결과를 보존한다", async ({ page }) => {
  await page.goto("/roadmap?mode=demo");
  const board = page.getByRole("list", { name: "학기별 과목 배치" });
  const course = board.getByRole("button", { name: /^머신러닝/ });
  await course.click();
  const detail = page.getByRole("dialog", { name: "머신러닝" });
  await expect(detail.getByText("예시 시간")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(detail).not.toBeVisible();
  await expect(course).toBeFocused();

  const gate = Promise.withResolvers<void>();
  let failFirst = true;
  await page.route("**/api/plan", async (route) => {
    if (!failFirst) return route.continue();
    failFirst = false;
    await gate.promise;
    await route.fulfill({ status: 503, json: { error: "temporary test error" } });
  });

  await page.getByLabel("목표 학기").selectOption("spring");
  await expect(page.getByText(/조건이 변경되었습니다/)).toBeVisible();
  await page.getByRole("button", { name: "로드맵 만들기", exact: true }).click();
  try {
    await expect(page.getByRole("status").getByText(/새 노선을 계산/)).toBeVisible();
    await expect(board.getByText("머신러닝")).toBeVisible();
  } finally {
    gate.resolve();
  }
  await expect(page.getByRole("alert").filter({ hasText: "로드맵을 만들지 못했습니다" })).toBeVisible();
  await expect(board.getByRole("heading")).toHaveCount(3);
  await page.getByRole("button", { name: "로드맵 만들기", exact: true }).click();
  await expect(board.getByRole("heading")).toHaveCount(1);
});

test("홈에서 최근 내 로드맵을 다시 열 수 있다", async ({ page }) => {
  await page.goto("/progress");
  await page.getByRole("group", { name: "AI 스프린트 PBL 상태" }).getByRole("radio", { name: "완료" }).check();
  await page.getByRole("group", { name: "컴퓨터알고리즘 상태" }).getByRole("radio", { name: "완료" }).check();
  await expect(page.getByText("이 브라우저에 저장됨")).toBeVisible();
  await page.getByRole("link", { name: "로드맵 만들기" }).click();
  await page.getByLabel("목표 학기").selectOption("spring");
  await page.getByRole("button", { name: "로드맵 만들기" }).click();
  await expect(page.getByRole("list", { name: "학기별 과목 배치" }).getByText("머신러닝")).toBeVisible();

  await page.getByRole("link", { name: "홈", exact: true }).click();
  await page.getByRole("region", { name: "저장된 기록" }).getByRole("link", { name: "로드맵 열기" }).click();
  await expect(page.getByLabel("목표 학기")).toHaveValue("spring");
  await expect(page.getByRole("list", { name: "학기별 과목 배치" }).getByText("머신러닝")).toBeVisible();
});

test("첫 계획 요청 동안에만 스켈레톤을 표시하고 움직임 줄이기를 적용한다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/roadmap");
  const result = page.getByRole("region", { name: "추천 수강 계획" });
  const skeleton = result.locator(".route--skeleton");
  await expect(skeleton).toHaveCount(0);

  const gate = Promise.withResolvers<void>();
  await page.route("**/api/plan", async (route) => {
    await gate.promise;
    await route.continue();
  });
  await page.getByRole("button", { name: "로드맵 만들기", exact: true }).click();
  try {
    await expect(skeleton).toBeVisible();
    await expect(skeleton).toHaveAttribute("aria-hidden", "true");
    await expect(skeleton.locator(".skeleton-line").first()).toHaveCSS("animation-name", "none");
  } finally {
    gate.resolve();
  }
  await expect(result.getByRole("list", { name: "학기별 과목 배치" })).toBeVisible();
  await expect(skeleton).toHaveCount(0);
});
