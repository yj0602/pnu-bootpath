// Group counts are normalized from the shared model tables in both reference PDFs
// and the model chart attached to the 2026 completion notice.
export const groups = {
  introductoryCourse: "초급 교과형",
  intermediateCourse: "중급 교과형",
  intermediateIntensive: "중급 몰입형",
  advancedCourse: "고급 교과형",
  advancedIntensive: "고급 몰입형",
} as const;
export type Group = keyof typeof groups;
export const groupIds = Object.keys(groups) as Group[];

export const stages = { introductory: "초급형", intermediate: "중급형", advanced: "고급형" } as const;
export type Stage = keyof typeof stages;
export const stageIds = Object.keys(stages) as [Stage, ...Stage[]];

export const modelIds = [
  "introductory-1", "intermediate-1", "intermediate-2",
  "advanced-1", "advanced-2", "advanced-3", "advanced-4", "advanced-5",
] as const;
export type ModelId = (typeof modelIds)[number];

export type Model = {
  id: ModelId;
  stage: Stage;
  name: string;
  counts: Partial<Record<Group, number>>;
  // aiSprint: AI Sprint PBL itself. selectedCourse: any course-type PBL among the chosen courses.
  pbl?: "aiSprint" | "selectedCourse";
  recommended?: true;
};
type MappedCourse = { id: string; group: Group; pbl?: "aiSprint" | "other" };

export const referenceModels: readonly Model[] = [
  { id: "introductory-1", stage: "introductory", name: "초급형", counts: { introductoryCourse: 1 } },
  { id: "intermediate-1", stage: "intermediate", name: "중급형 1", counts: { intermediateCourse: 3 }, pbl: "aiSprint" },
  { id: "intermediate-2", stage: "intermediate", name: "중급형 2", counts: { intermediateIntensive: 1 } },
  { id: "advanced-1", stage: "advanced", name: "고급형 1", counts: { introductoryCourse: 1, intermediateIntensive: 1, advancedIntensive: 1 }, recommended: true },
  { id: "advanced-2", stage: "advanced", name: "고급형 2", counts: { introductoryCourse: 1, advancedCourse: 3, advancedIntensive: 1 }, recommended: true },
  { id: "advanced-3", stage: "advanced", name: "고급형 3", counts: { introductoryCourse: 1, intermediateCourse: 3, advancedIntensive: 1 }, recommended: true },
  { id: "advanced-4", stage: "advanced", name: "고급형 4", counts: { introductoryCourse: 1, intermediateIntensive: 1, advancedCourse: 3 } },
  { id: "advanced-5", stage: "advanced", name: "고급형 5", counts: { introductoryCourse: 1, intermediateCourse: 3, advancedCourse: 3 }, pbl: "selectedCourse" },
];

// Check one combination of mapped courses. The caller verifies track and academic year.
export function evaluateModelCombination(model: Model, courses: readonly MappedCourse[]) {
  const unique = new Set(courses.map(({ id }) => id)).size === courses.length;
  const countsMet = unique && groupIds.every((group) =>
    courses.filter((course) => course.group === group).length === (model.counts[group] ?? 0),
  );
  const pblMet = model.pbl === undefined || courses.some((course) => satisfiesPbl(model, course));
  return { countsMet, pblMet };
}

export function satisfiesPbl({ pbl: rule }: Model, { group, pbl }: Pick<MappedCourse, "group" | "pbl">) {
  if (rule === "aiSprint") return group === "intermediateCourse" && pbl === "aiSprint";
  return rule === "selectedCourse" && (group === "intermediateCourse" || group === "advancedCourse") && Boolean(pbl);
}

const shortGroups: Record<Group, string> = {
  introductoryCourse: "초급", intermediateCourse: "중급", intermediateIntensive: "중급 몰입형", advancedCourse: "고급", advancedIntensive: "고급 몰입형",
};

export function summarizeModel({ counts }: Model) {
  const parts = groupIds.flatMap((group) => counts[group] ? [`${shortGroups[group]} ${counts[group]}`] : []);
  return parts.length === 1 ? `${parts[0]}과목` : parts.join(" + ");
}

export function describeReferenceModel({ counts, pbl }: Model) {
  const coursework = groupIds.flatMap((group) => counts[group] ? [`${groups[group]} ${counts[group]}과목`] : []);
  const condition = pbl === "aiSprint" ? "3과목에 AI 스프린트 PBL 포함"
    : pbl === "selectedCourse" ? "선택한 중·고급 교과형 6과목에 교과형 PBL 포함" : "";
  return { coursework: coursework.join(" + "), condition };
}
