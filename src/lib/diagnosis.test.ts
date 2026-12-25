import { describe, expect, it } from "vitest";
import { diagnose, diagnosisInputSchema, exampleRecords, type CourseRecord } from "./diagnosis";
import { POST } from "../app/api/diagnose/route";

function completed(courseId: CourseRecord["courseId"], academicYear = 2026): CourseRecord {
  return { courseId, academicYear, state: "completed" };
}

describe("클라우드 AI 중급형 이수 조건 1", () => {
  it("기이수와 예정 과목의 결과를 구분한다", () => {
    const result = diagnose({ mode: "demo", records: [...exampleRecords] });

    expect(result.current).toMatchObject({ satisfied: false, courseCount: 2, mandatoryCourseMet: true });
    expect(result.projected).toMatchObject({ satisfied: true, courseCount: 3 });
    expect(result.includesUncompletedRecords).toBe(true);
  });

  it("다른 인정 과목을 세 과목 이수해도 필수 PBL이 부족하다고 표시한다", () => {
    const records = [completed("computer-algorithms"), completed("computer-networks"), completed("machine-learning")];

    expect(diagnose({ mode: "manual", records }).current).toMatchObject({
      satisfied: false,
      courseCountMet: true,
      mandatoryCourseMet: false,
    });
  });

  it("세 과목 중 2026학년도 수강분이 정확히 두 과목이면 충족한다", () => {
    const records = [
      completed("ai-sprint-pbl"), completed("computer-algorithms", 2025), completed("computer-networks"),
    ];
    expect(diagnose({ mode: "manual", records }).current.satisfied).toBe(true);
  });

  it("2026학년도 수강분이 한 과목이면 부족하다고 표시한다", () => {
    const records = [
      completed("ai-sprint-pbl"), completed("computer-algorithms", 2025), completed("computer-networks", 2025),
    ];
    expect(diagnose({ mode: "manual", records }).current).toMatchObject({
      satisfied: false, courseCountMet: true, recentCourseCountMet: false, recentCount: 1,
    });
  });

  it("후보가 세 과목보다 많으면 필수 과목과 유효한 조합을 선택한다", () => {
    const records = [
      completed("computer-algorithms", 2025), completed("computer-networks", 2025),
      completed("machine-learning"), completed("ai-sprint-pbl"), completed("data-mining"),
    ];
    const input = { mode: "manual", records } as const;
    expect(diagnose(input).current).toMatchObject({
      satisfied: true, selectedIds: ["ai-sprint-pbl", "data-mining", "machine-learning"],
    });
    expect(diagnose({ ...input, records: [...records].reverse() })).toEqual(diagnose(input));
  });

  it("동일 과목의 중복, 잘못된 ID와 적용 학년도 밖의 입력을 거부한다", () => {
    const duplicates = [completed("ai-sprint-pbl"), { ...completed("ai-sprint-pbl"), state: "planned" }];
    for (const records of [
      duplicates,
      [{ courseId: "unknown", state: "completed", academicYear: 2026 }],
      [completed("computer-algorithms", 2027)],
      [completed("ai-sprint-pbl", 2025)],
    ]) {
      expect(diagnosisInputSchema.safeParse({ mode: "manual", records }).success).toBe(false);
    }
  });

  it("API 응답을 캐시하지 않고 정상 결과와 잘못된 요청을 구분한다", async () => {
    const apiRequest = (body: string) => new Request("http://localhost/api/diagnose", { method: "POST", body });

    const valid = await POST(apiRequest(JSON.stringify({ mode: "demo", records: exampleRecords })));
    expect(valid.status).toBe(200);
    expect(valid.headers.get("Cache-Control")).toBe("no-store");
    await expect(valid.json()).resolves.toMatchObject({ projected: { satisfied: true } });

    const invalid = await POST(apiRequest("{"));
    expect(invalid.status).toBe(400);
  });
});
