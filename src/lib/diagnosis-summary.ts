import { z } from "zod";
import { groups, referenceModels } from "./completion-models";
import { courseIds, courses, isClosedGroup, trackCourseIds, tracks } from "./curriculum";
import { completionRule, type CourseRecord, type Diagnosis } from "./diagnosis";
import { explainDiagnosis, type DiagnosisEvidence } from "./diagnosis-evidence";
import { generateJson, geminiModels } from "./gemini";

const summarySchema = z.object({
  sentences: z.array(z.object({ text: z.string().trim().min(5).max(160), factIds: z.array(z.string()).min(1).max(3) })).min(1).max(4),
});

type Sentence = z.infer<typeof summarySchema>["sentences"][number];
export type DiagnosisExplanation = DiagnosisEvidence & { mode: "gemini" | "basic"; summary: Sentence[] };

// Only the calculated result is described: requirement states and the courses still possible, without years or states of records.
function describeResult(diagnosis: Diagnosis, { modelId, facts }: DiagnosisEvidence, records: readonly CourseRecord[]) {
  const { goal, current, projected, includesUncompletedRecords } = diagnosis;
  const model = referenceModels.find(({ id }) => id === modelId);
  const progress = current.routes.find((route) => route.modelId === modelId) ?? current.best;
  const { best } = projected;
  // Recognised courses that no longer count because too few of the courses are recent.
  const olderCoursesNotCounted = progress.satisfied ? 0 : records.filter(({ courseId, state, academicYear }) =>
    state === "completed" && academicYear < completionRule.academicYear && !progress.selectedIds.includes(courseId) &&
    progress.open.some(({ group }) => trackCourseIds(goal.track, group).includes(courseId))).length;
  const openGroups = [...new Set(best.open.map(({ group }) => group))];
  return {
    goal: `${tracks[goal.track].name} ${model?.name}`,
    allRequirementsMetNow: current.satisfied,
    allRequirementsMetAfterPlannedCourses: includesUncompletedRecords && projected.satisfied,
    coursesLeftNow: progress.remaining,
    coursesLeftAfterPlannedCourses: best.remaining,
    olderCoursesNotCounted,
    // New courses are always recent, so the year rule only matters when older courses are left out.
    requirementsNow: progress.checks.filter(({ id, met }) => id !== "recent" || met || !progress.feasible || olderCoursesNotCounted > 0).map(({ label, met, value }) => ({ label, met, value })),
    coursesToTake: openGroups.map((group) => {
      const open = best.open.filter((item) => item.group === group);
      const named = open.flatMap(({ courseId }) => courseId ? [courseId] : []);
      const others = trackCourseIds(goal.track, group).filter((id) => !named.includes(id) && !records.some(({ courseId }) => courseId === id));
      return {
        group: groups[group],
        count: open.length,
        mustInclude: named.map((id) => courses[id].name),
        // Closed groups never list courses that can no longer be taken.
        chooseFrom: open.length > named.length && !isClosedGroup(goal.track, group) ? others.map((id) => courses[id].name) : [],
      };
    }),
    facts: facts.map(({ id, detail }) => ({ id, detail })),
  };
}

type Result = ReturnType<typeof describeResult>;

// The engine decides. A sentence that adds a number, a course, or a verdict of its own is refused.
export function isGrounded(sentences: readonly Sentence[], result: Result) {
  const given = JSON.stringify(result);
  const numbers = new Set(given.match(/\d+/g));
  const factIds = new Set<string>(result.facts.map(({ id }) => id));
  return sentences.every(({ text, factIds: cited }) =>
    cited.every((id) => factIds.has(id)) &&
    (text.match(/\d+/g) ?? []).every((number) => numbers.has(number)) &&
    courseIds.every((id) => !text.includes(courses[id].name) || given.includes(courses[id].name)) &&
    /(니다|하세요)\.?$/.test(text) && !/승인|졸업|수료/.test(text) &&
    // Naming a next course must not promise completion while more than one course is left.
    (result.allRequirementsMetNow || result.allRequirementsMetAfterPlannedCourses || result.coursesLeftAfterPlannedCourses === 1 || !/충족(할|될|됩|합)|채(울|웁)/.test(text)) &&
    (result.allRequirementsMetNow ? !/부족/.test(text) : !/(요건|조건)을 모두 [^.]*(했|웠)습니다/.test(text)));
}

const requests = new Map<string, { expires: number; response: Promise<DiagnosisExplanation> }>();

export async function getDiagnosisExplanation(diagnosis: Diagnosis, records: readonly CourseRecord[]): Promise<DiagnosisExplanation> {
  const evidence = explainDiagnosis(diagnosis);
  if (!geminiModels().length) return { ...evidence, mode: "basic", summary: [] };

  const result = describeResult(diagnosis, evidence, records);
  const cacheKey = JSON.stringify(result);
  for (const [key, { expires }] of requests) if (expires <= Date.now()) requests.delete(key);
  const cached = requests.get(cacheKey);
  if (cached) return cached.response;
  const response = summarize(evidence, result);
  requests.set(cacheKey, { expires: Date.now() + 60_000, response });
  // A failed answer is not kept, so that the user can try again.
  if ((await response).mode === "basic") requests.delete(cacheKey);
  return response;
}

async function summarize(evidence: DiagnosisEvidence, result: Result): Promise<DiagnosisExplanation> {
  const prompt = [
    "Explain a course completion check to a Korean university student in Korean. The result below was calculated by rules and is final.",
    "Write 2 or 3 short, plain sentences in this order: what is already met (skip it when nothing is met), how many courses are missing, what to take next.",
    "Be concrete. For each item of coursesToTake give the group and its count. Name every course in mustInclude, then at most 3 from chooseFrom followed by 등.",
    "Only when coursesLeftAfterPlannedCourses is 1, you may say that this course is expected to meet the requirements. Otherwise never say what a course completes.",
    "Refer to old courses as 2026년 전에 수강한 과목.",
    "When olderCoursesNotCounted is above 0, explain that this many courses taken before 2026 cannot be counted, because at least half of the courses must be from 2026 or later.",
    "Style with 1 course left: 필수 과목은 모두 이수했습니다. 중급 교과형이 1과목 부족합니다. 데이터마이닝, 머신러닝 등에서 1과목을 이수하면 요건을 충족할 것으로 예상합니다.",
    "Style with more left: 중급 교과형 2과목과 고급 몰입형 1과목이 부족합니다. 중급 교과형은 필수인 데이터마이닝을 포함해 2과목을 이수해야 합니다.",
    "When allRequirementsMetAfterPlannedCourses is true, say that finishing the courses in progress or planned is expected to meet the requirements, and do not list other courses.",
    "When allRequirementsMetNow is true, say so and give the next step from the facts.",
    "Use only the result. Do not add numbers, courses, dates, or advice of your own. Do not call the result approved. Do not mention field names.",
    "End every sentence with ~합니다, ~입니다, or ~하세요, without greetings or praise. factIds lists the facts that support the sentence.",
    `Result: ${JSON.stringify(result)}`,
  ].join("\n");
  const schema = {
    type: "OBJECT",
    required: ["sentences"],
    properties: { sentences: { type: "ARRAY", minItems: 1, maxItems: 3, items: {
      type: "OBJECT", required: ["text", "factIds"],
      properties: {
        text: { type: "STRING" },
        factIds: { type: "ARRAY", minItems: 1, items: { type: "STRING", enum: result.facts.map(({ id }) => id) } },
      },
    } } },
  };
  try {
    // One more attempt when the answer is refused.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const answer = summarySchema.safeParse(await generateJson(prompt, schema));
      if (answer.success && isGrounded(answer.data.sentences, result)) return { ...evidence, mode: "gemini", summary: answer.data.sentences };
    }
  } catch {
    // The evidence stays complete without the summary.
  }
  return { ...evidence, mode: "basic", summary: [] };
}
