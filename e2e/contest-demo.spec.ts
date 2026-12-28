import { expect, test } from "@playwright/test";

test("심사자 예시 진단에서 신청 잠금과 일정 충돌 대안을 거쳐 새 계획을 선택한다", async ({ page }) => {
  await page.route("**/api/explain", (route) => route.fulfill({ json: {
    mode: "gemini", summary: [{ text: "예정한 과목까지 마치면 요건을 충족할 것으로 예상합니다.", factIds: ["coursework"] }],
  } }));
  await page.goto("/");
  await page.getByRole("link", { name: "예시로 시작" }).click();
  await expect(page.getByRole("heading", { name: "이수까지 1과목" })).toBeVisible();
  await expect(page.getByText(/충족 예상/)).toBeVisible();
  await page.getByRole("button", { name: "AI로 결과 설명" }).click();
  const evidence = page.getByRole("region", { name: "판정 근거" });
  await expect(evidence.getByRole("heading", { name: "AI 설명" })).toBeFocused();
  await expect(evidence.getByText("예정한 과목까지 마치면 요건을 충족할 것으로 예상합니다.")).toBeVisible();
  await evidence.getByRole("link", { name: /^근거 \d 인정 과목 수$/ }).click();
  await expect(evidence.getByRole("listitem").filter({ hasText: "인정 과목 수" })).toBeInViewport();
  await expect(evidence.getByRole("link", { name: /2026학년도 트랙 이수 신청 안내/ }).first()).toBeVisible();

  await page.getByRole("link", { name: "로드맵 만들기" }).click();
  await page.getByRole("button", { name: "로드맵 만들기", exact: true }).click();
  const roadmap = page.getByRole("region", { name: "추천 수강 계획" });
  const activePlan = roadmap.locator(".route-map");
  await activePlan.getByRole("button", { name: /^컴퓨터네트워크/ }).click();
  const course = page.getByRole("dialog", { name: "컴퓨터네트워크" });
  await course.getByRole("radio", { name: "신청", exact: true }).check();
  await expect(course.getByRole("status")).toHaveText("신청 기본 잠금");
  await course.getByRole("button", { name: "과목 상세 닫기" }).click();

  await page.getByRole("button", { name: /^시간이 겹치면/ }).click();
  const preview = page.getByRole("region", { name: "우회 노선" });
  await expect(preview.getByText("신청 기본 잠금", { exact: true })).toBeVisible();
  await expect(preview.getByRole("button", { name: "이 노선으로 변경" })).toHaveCount(0);
  await preview.getByRole("button", { name: "잠금 해제" }).click();
  await page.getByRole("button", { name: /^시간이 겹치면/ }).click();
  await expect(preview.getByRole("heading", { name: "이수 예상 1학기 → 2학기" })).toBeVisible();
  await expect(activePlan.getByText("학기 이동")).toBeVisible();
  await expect(preview.getByText(/컴퓨터네트워크 1학기 → 2학기/)).toBeVisible();
  await expect(roadmap.getByRole("heading", { name: "2027년 1학기에 이수 예상" })).toBeVisible();
  await preview.getByRole("button", { name: "이 노선으로 변경" }).click();
  await expect(roadmap.getByRole("heading", { name: "2027년 2학기에 이수 예상" })).toBeVisible();
  await expect(page.getByRole("button", { name: "시간 가정 1건 해제" })).toBeVisible();
});
