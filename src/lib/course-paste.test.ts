import { describe, expect, it } from "vitest";
import { mergeRecords, parseCourseTable, pastedRecords } from "./course-paste";
import { courseRecordsSchema, type CourseRecord } from "./diagnosis";

// The format of the school's enrolment table with made-up sections, times and rooms.
const row = (no: number, name: string, number: string) => `${no}\t${name}\t${number}\t001\t3\t전공선택\t월 09:00(75) 000-001, 수 09:00(75) 000-001\t`;
const table = [row(1, "운영체제", "CB1501021"), row(2, "데이터마이닝", "CB2001127"), row(3, "컴퓨터네트워크", "CB2001116")].join("\n");

describe("수강 내역 붙여넣기", () => {
  it("과목명만 읽어 인정 과목과 나머지를 나눈다", () => {
    expect(parseCourseTable(table, "cloud-ai")).toEqual({ found: ["data-mining", "computer-networks"], ambiguous: [], others: ["운영체제"] });
  });

  it("제목 행, 앞에 붙은 글자, 줄바꿈 방식, 띄어쓰기가 달라도 읽는다", () => {
    const header = "NO\t교과목명\t교과목번호\t분반\t학점";
    expect(parseCourseTable(`${header}\r\n${table.replaceAll("\n", "\r\n")}`, "cloud-ai").found).toEqual(["data-mining", "computer-networks"]);
    expect(parseCourseTable(`수강신청확인${row(1, "컴퓨터 알고리즘", "CB1501023")}`, "cloud-ai").found).toEqual(["computer-algorithms"]);
    expect(parseCourseTable("1 머신러닝 CB2001120 059 3 전공선택", "cloud-ai").found).toEqual(["machine-learning"]);
    expect(parseCourseTable("1\n머신러닝\nCB2001120\n059\n3", "cloud-ai").found).toEqual(["machine-learning"]);
  });

  it("학과마다 다른 같은 이름의 과목은 목표 트랙으로 구분하고, 알 수 없으면 고르게 한다", () => {
    expect(parseCourseTable(table, "industrial-ai").found).toContain("ie-data-mining");
    expect(parseCourseTable(row(1, "강화학습개론", "CB2001130"), "cloud-ai").found).toEqual(["reinforcement-learning"]);
    expect(parseCourseTable(table, "convergence-ai")).toMatchObject({ found: ["computer-networks"], ambiguous: ["데이터마이닝"] });
  });

  it("표가 아닌 글에서는 아무 과목도 찾지 않는다", () => {
    for (const text of ["", "컴퓨터네트워크 들었어요", "CB2001116", "\n\t\n"]) {
      expect(parseCourseTable(text, "cloud-ai")).toEqual({ found: [], ambiguous: [], others: [] });
    }
  });

  it("고른 학년도와 상태로 기록을 만들고 이미 있는 과목은 바꾼다", () => {
    const records: CourseRecord[] = [{ courseId: "computer-networks", state: "planned", academicYear: 2027 }, { courseId: "computer-algorithms", state: "completed", academicYear: 2025 }];
    const next = mergeRecords(records, pastedRecords(["data-mining", "computer-networks"], "completed", 2025));
    expect(next).toEqual([records[1], { courseId: "data-mining", state: "completed", academicYear: 2025 }, { courseId: "computer-networks", state: "completed", academicYear: 2025 }]);
    expect(courseRecordsSchema.safeParse(next).success).toBe(true);
    expect(pastedRecords(["data-mining"], "in_progress", 2024)).toEqual([{ courseId: "data-mining", state: "in_progress", academicYear: 2026 }]);
    expect(pastedRecords(["ai-sprint-pbl"], "completed", 2025)).toEqual([]);
  });
});
