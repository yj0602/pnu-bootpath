// Group counts are normalized from the shared model tables in both reference PDFs.
// Applying a model to a track additionally requires approved course mappings and year rules.
const groups = {
  introductoryCourse: "초급 교과형",
  intermediateCourse: "중급 교과형",
  intermediateIntensive: "중급 몰입형",
  advancedCourse: "고급 교과형",
  advancedIntensive: "고급 몰입형",
} as const;
type Group = keyof typeof groups;
type Model = { name: string; counts: Partial<Record<Group, number>>; pbl?: "aiSprint" | "selectedCourse" };
type MappedCourse = { id: string; group: Group; pbl?: "aiSprint" | "other" };

export const referenceModels = [
  { name: "초급형", counts: { introductoryCourse: 1 } },
  { name: "중급형 1", counts: { intermediateCourse: 3 }, pbl: "aiSprint" },
  { name: "중급형 2", counts: { intermediateIntensive: 1 } },
  { name: "고급형 1", counts: { introductoryCourse: 1, intermediateIntensive: 1, advancedIntensive: 1 } },
  { name: "고급형 2", counts: { introductoryCourse: 1, advancedCourse: 3, advancedIntensive: 1 } },
  { name: "고급형 3", counts: { introductoryCourse: 1, intermediateCourse: 3, advancedIntensive: 1 } },
  { name: "고급형 4", counts: { introductoryCourse: 1, intermediateIntensive: 1, advancedCourse: 3 } },
  { name: "고급형 5", counts: { introductoryCourse: 1, intermediateCourse: 3, advancedCourse: 3 }, pbl: "selectedCourse" },
] as const satisfies readonly Model[];

// Check one combination of mapped courses. The caller verifies track and academic year.
export function evaluateModelCombination(model: Model, courses: readonly MappedCourse[]) {
  const unique = new Set(courses.map(({ id }) => id)).size === courses.length;
  const countsMet = unique && (Object.keys(groups) as Group[]).every((group) =>
    courses.filter((course) => course.group === group).length === (model.counts[group] ?? 0),
  );
  const pblMet = model.pbl === undefined || courses.some(({ group, pbl }) => model.pbl === "aiSprint"
    ? group === "intermediateCourse" && pbl === "aiSprint"
    : (group === "intermediateCourse" || group === "advancedCourse") && Boolean(pbl),
  );
  return { countsMet, pblMet };
}

export function describeReferenceModel({ counts, pbl }: Model) {
  const coursework = (Object.keys(groups) as Group[]).flatMap((group) => counts[group] ? [`${groups[group]} ${counts[group]}과목`] : []);
  const condition = pbl === "aiSprint" ? "3과목에 AI 스프린트 PBL 포함"
    : pbl === "selectedCourse" ? "선택한 중·고급 교과형 6과목에 교과형 PBL 포함" : "";
  return { coursework: coursework.join(" + "), condition };
}
