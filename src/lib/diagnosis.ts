import { z } from "zod";
import { evaluateModelCombination, referenceModels } from "./completion-models";

export const diagnosisSources = [
  {
    title: "2026학년도 트랙 이수 신청 안내",
    detail: "이수 대상 및 수강연도 기준",
    url: "https://ie.pusan.ac.kr/bbs/ie/182/1490596/artclView.do",
  },
  {
    title: "AI융합교육원 부트캠프 교육과정",
    detail: "클라우드 AI 중급형 인정 교과목",
    url: "https://swedu.pusan.ac.kr/swedu/16181/subview.do",
  },
  {
    title: "컴퓨터공학전공 2026학년도 교육과정표",
    detail: "일반 교과목 코드",
    url: "https://ace.pusan.ac.kr/cse/14274/subview.do",
  },
  {
    title: "2026학년도 여름계절학기 PBL 모집 안내",
    detail: "AI 스프린트 PBL 운영 회차",
    url: "https://swedu.pusan.ac.kr/bbs/swedu/2265/1441931/artclView.do",
  },
] as const;

const courseIds = [
  "ai-sprint-pbl",
  "computer-algorithms",
  "computer-networks",
  "machine-learning",
  "data-mining",
] as const;

type CourseId = (typeof courseIds)[number];

export const diagnosisCourses = [
  { id: "ai-sprint-pbl", name: "AI 스프린트 PBL", detail: "2026 여름계절학기 · NAVER CONNECT" },
  { id: "computer-algorithms", name: "컴퓨터알고리즘", detail: "CB1501023" },
  { id: "computer-networks", name: "컴퓨터네트워크", detail: "CB2001116" },
  { id: "machine-learning", name: "머신러닝", detail: "CB2001118" },
  { id: "data-mining", name: "데이터마이닝", detail: "CB2001127" },
] as const satisfies readonly { id: CourseId; name: string; detail: string }[];

const courseYearSchema = z.number().int().min(2000).max(2026);
const courseRecordSchema = z.object({
  courseId: z.enum(courseIds),
  state: z.enum(["completed", "in_progress", "planned"]),
  academicYear: courseYearSchema,
}).strict().refine(
  ({ state, academicYear }) => state === "completed" || academicYear === 2026,
  { message: "진행 중이거나 예정인 과목은 진단 대상 학년도로 입력해야 합니다." },
).refine(
  ({ courseId, academicYear }) => courseId !== "ai-sprint-pbl" || academicYear === 2026,
  { message: "이 진단에서 확인한 AI 스프린트 PBL은 2026학년도 회차입니다." },
);

export const courseRecordsSchema = z.array(courseRecordSchema).max(courseIds.length).refine(
  (records) => new Set(records.map((record) => record.courseId)).size === records.length,
  "한 과목에는 기록을 한 번만 입력할 수 있습니다.",
);

export const diagnosisInputSchema = z.object({
  mode: z.enum(["manual", "demo"]),
  records: courseRecordsSchema,
}).strict();

export type CourseRecord = z.infer<typeof courseRecordSchema>;
export type DiagnosisInput = z.infer<typeof diagnosisInputSchema>;

export const diagnosisModel = {
  track: "클라우드 AI",
  name: "중급형 이수 조건 1",
  scope: "정보컴퓨터공학부 컴퓨터공학전공",
  academicYear: 2026,
  sourceCheckedOn: "2026-12-25",
  version: "cloud-ai-intermediate-1-2026-v1",
  requiredCourseId: "ai-sprint-pbl",
  requiredCourseCount: referenceModels[1].counts.intermediateCourse,
  minimumRecentCourses: 2,
} as const;

export const exampleRecords = [
  { courseId: "ai-sprint-pbl", state: "completed", academicYear: 2026 },
  { courseId: "computer-algorithms", state: "completed", academicYear: 2026 },
  { courseId: "computer-networks", state: "planned", academicYear: 2026 },
] as const satisfies readonly CourseRecord[];

export function evaluateCoursework(records: readonly Pick<CourseRecord, "courseId" | "academicYear">[]) {
  const { requiredCourseId, requiredCourseCount, minimumRecentCourses, academicYear } = diagnosisModel;
  const requiredCourse = records.find(({ courseId }) => courseId === requiredCourseId);

  // Keep the mandatory course in the witness, then prefer newer records for the remaining slots.
  const otherCourses = records.filter(({ courseId }) => courseId !== requiredCourseId).sort(
    (left, right) => right.academicYear - left.academicYear || left.courseId.localeCompare(right.courseId),
  );
  const selected = requiredCourse
    ? [requiredCourse, ...otherCourses.slice(0, requiredCourseCount - 1)]
    : otherCourses.slice(0, requiredCourseCount);
  const recentCount = selected.filter((record) => record.academicYear >= academicYear).length;
  const { countsMet: courseCountMet, pblMet: mandatoryCourseMet } = evaluateModelCombination(referenceModels[1], selected.map(({ courseId }) => ({
    id: courseId, group: "intermediateCourse", pbl: courseId === requiredCourseId ? "aiSprint" : undefined,
  })));
  const recentCourseCountMet = recentCount >= minimumRecentCourses;

  return {
    satisfied: courseCountMet && mandatoryCourseMet && recentCourseCountMet,
    courseCount: selected.length,
    recentCount,
    courseCountMet,
    mandatoryCourseMet,
    recentCourseCountMet,
    selectedIds: selected.map(({ courseId }) => courseId),
  };
}

export function diagnose(input: DiagnosisInput) {
  const { records, mode } = diagnosisInputSchema.parse(input);
  return {
    mode,
    ruleVersion: diagnosisModel.version,
    current: evaluateCoursework(records.filter((record) => record.state === "completed")),
    projected: evaluateCoursework(records),
    includesUncompletedRecords: records.some((record) => record.state !== "completed"),
  };
}

export type Diagnosis = ReturnType<typeof diagnose>;
