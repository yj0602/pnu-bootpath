import { z } from "zod";
import { describeReferenceModel, referenceModels } from "./completion-models";
import { courses, sources, tracks } from "./curriculum";
import { completionRule, type Diagnosis } from "./diagnosis";
import { generateJson, geminiModels } from "./gemini";
import { requiredCourseIds } from "./goal";

type EvidenceId = "required" | "pbl" | "coursework" | "recent" | "application";

export function explainDiagnosis({ goal, current, projected }: Diagnosis) {
  const { best } = projected;
  const model = referenceModels.find(({ id }) => id === best.modelId) ?? referenceModels[0];
  const required = requiredCourseIds(goal.track, model);
  const evidence = {
    required: {
      title: "필수 과목",
      detail: `${tracks[goal.track].name} ${model.name} 필수 과목: ${required.map((id) => courses[id].name).join(", ")}`,
      source: tracks[goal.track].required?.[model.id] ? sources.guide : sources.application,
    },
    pbl: {
      title: "교과형 PBL",
      detail: "선택한 고급 교과형 3과목에 교과형 PBL이 1과목 이상 포함되어야 합니다. AI 스프린트 PBL은 해당하지 않습니다.",
      source: sources.guide,
    },
    coursework: {
      title: "인정 과목 수",
      detail: `${tracks[goal.track].name} ${model.name} 모델은 ${describeReferenceModel(model).coursework}을 요구합니다.`,
      source: model.counts.intermediateIntensive && tracks[goal.track].finishedIntensiveOnly ? sources.guide : sources.curriculum,
    },
    recent: {
      title: "수강 학년도",
      detail: "2026학년도 이수 신청 기준에 따라, 이수에 쓰는 과목의 절반 이상을 2026학년도 이후에 수강해야 합니다. 몰입형 1과목은 3과목으로 계산합니다.",
      source: sources.application,
    },
    application: {
      title: "이수 신청",
      detail: "이수 요건을 충족한 뒤 학교 공지에서 이수 신청 절차를 확인하세요.",
      source: sources.application,
    },
  };
  const focus: EvidenceId = current.satisfied ? "application"
    : !best.feasible ? "recent"
      : best.missingIds.length ? "required" : best.needsPbl ? "pbl"
        : best.remaining > 0 ? "coursework" : "application";
  const ids: EvidenceId[] = [focus, ...(required.length ? ["required" as const] : []), ...(model.pbl === "advancedCourse" ? ["pbl" as const] : []), "coursework", "recent"];
  const facts = [...new Set(ids)].map((id) => ({ id, ...evidence[id] }));
  return { modelId: model.id, focus, facts };
}

export type DiagnosisExplanation = ReturnType<typeof explainDiagnosis> & { mode: "gemini" | "basic" };

// The facts are already complete, so the user should not wait long for their order.
const rankingTimeouts = [1500, 2000];
const rankedEvidence = z.object({ supportingIds: z.array(z.string()).max(3) }).strict();
const requests = new Map<string, { expires: number; response: Promise<DiagnosisExplanation> }>();

export async function getDiagnosisExplanation(result: Diagnosis): Promise<DiagnosisExplanation> {
  const explanation = explainDiagnosis(result);
  if (!geminiModels().length) return { ...explanation, mode: "basic" };

  const cacheKey = [result.goal.track, explanation.modelId, explanation.focus].join("/");
  const cached = requests.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.response;
  const response = rankEvidence(explanation);
  requests.set(cacheKey, { expires: Date.now() + 60_000, response });
  return response;
}

async function rankEvidence(explanation: ReturnType<typeof explainDiagnosis>): Promise<DiagnosisExplanation> {
  const { modelId, focus, facts } = explanation;
  const supporting = facts.filter(({ id }) => id !== focus);
  try {
    const { supportingIds } = rankedEvidence.parse(await generateJson(JSON.stringify({
      instruction: "Order all supporting fact IDs by usefulness for explaining the focus. Reply with only the IDs under supportingIds.",
      academicYear: completionRule.academicYear,
      model: modelId,
      focus: facts[0].detail,
      supportingFacts: supporting.map(({ id, detail }) => ({ id, detail })),
    }), {
      type: "OBJECT",
      required: ["supportingIds"],
      properties: { supportingIds: { type: "ARRAY", items: { type: "STRING", enum: supporting.map(({ id }) => id) } } },
    }, rankingTimeouts));
    if (new Set(supportingIds).size !== supporting.length || supportingIds.length !== supporting.length ||
      supporting.some(({ id }) => !supportingIds.includes(id))) throw new Error("Invalid evidence selection");
    const ordered = [...supporting].sort((left, right) => supportingIds.indexOf(left.id) - supportingIds.indexOf(right.id));
    return { modelId, focus, facts: [facts[0], ...ordered], mode: "gemini" };
  } catch {
    return { ...explanation, mode: "basic" };
  }
}
