import { expect, test } from "@playwright/test";

test("심사자 예시 진단에서 신청 잠금과 일정 충돌 대안을 거쳐 새 계획을 선택한다", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "예시로 시작" }).click();
  await expect(page.getByRole("progressbar", { name: "현재 인정 과목 수" })).toHaveAttribute("value", "2");
  await expect(page.getByText("충족 예상", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "진단 근거 설명 보기" }).click();
  const evidence = page.getByRole("region", { name: "공식 근거로 보는 진단" });
  await expect(evidence.getByRole("link", { name: /2026학년도 트랙 이수 신청 안내/ }).first()).toBeVisible();

  await page.getByRole("link", { name: "로드맵 만들기" }).click();
  await page.getByRole("button", { name: "로드맵 생성", exact: true }).click();
  const roadmap = page.getByRole("region", { name: "추천 수강 계획" });
  const activePlan = roadmap.locator(".result-transition");
  await activePlan.getByRole("button", { name: /컴퓨터네트워크/ }).click();
  const course = page.getByRole("dialog", { name: "컴퓨터네트워크" });
  await course.getByLabel("내가 기록한 참여 상태").selectOption("applied");
  await expect(course.getByRole("status")).toHaveText("신청 기본 잠금");
  await course.getByRole("button", { name: "과목 상세 닫기" }).click();

  await page.getByText("미개설 시뮬레이션", { exact: true }).click();
  await page.getByRole("button", { name: "이 시간 참여 불가" }).click();
  const preview = roadmap.locator(".cancellation-preview");
  await expect(preview.getByText("신청 기본 잠금", { exact: true })).toBeVisible();
  await expect(preview.getByRole("button", { name: "이 대안 적용" })).toHaveCount(0);
  await preview.getByRole("button", { name: "잠금 해제" }).click();
  await page.getByRole("button", { name: "이 시간 참여 불가" }).click();
  await expect(preview.getByRole("heading", { name: "일정 충돌 가정 비교" })).toBeVisible();
  await expect(preview.getByText("학기 이동")).toBeVisible();
  await expect(preview.getByText("1학기 → 2학기", { exact: true })).toBeVisible();
  await expect(roadmap.getByText(/예상 완료 · 2027학년도 1학기/)).toBeVisible();
  await preview.getByRole("button", { name: "이 대안 적용" }).click();
  await expect(roadmap.getByText(/예상 완료 · 2027학년도 2학기/)).toBeVisible();
  await expect(page.getByText("일정 가정 1건 적용 중")).toBeVisible();
});
