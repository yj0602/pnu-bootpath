import { z } from "zod";
import { describeReferenceModel, referenceModels } from "./completion-models";
import { courses, sources, tracks } from "./curriculum";
import { completionRule, type Diagnosis } from "./diagnosis";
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

const providerResponse = z.object({
  candidates: z.array(z.object({ finishReason: z.literal("STOP"), content: z.object({
    parts: z.array(z.object({ text: z.string(), thought: z.boolean().optional() })),
  }) })).min(1),
});
const rankedEvidence = z.object({ supportingIds: z.array(z.string()).max(3) }).strict();
const requests = new Map<string, { expires: number; response: Promise<DiagnosisExplanation> }>();

export async function getDiagnosisExplanation(result: Diagnosis): Promise<DiagnosisExplanation> {
  const explanation = explainDiagnosis(result);
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!key || !model || !/^gemini-[\w.-]+$/.test(model)) return { ...explanation, mode: "basic" };

  const cacheKey = [result.goal.track, explanation.modelId, explanation.focus].join("/");
  const cached = requests.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.response;
  const response = rankEvidence(explanation, key, model);
  requests.set(cacheKey, { expires: Date.now() + 60_000, response });
  return response;
}

async function rankEvidence(explanation: ReturnType<typeof explainDiagnosis>, key: string, model: string): Promise<DiagnosisExplanation> {
  const { modelId, focus, facts } = explanation;
  const supporting = facts.filter(({ id }) => id !== focus);
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      signal: AbortSignal.timeout(4500),
      body: JSON.stringify({
        contents: [{ parts: [{ text: JSON.stringify({
          instruction: "Order all supporting fact IDs by usefulness for explaining the focus. Reply with only the IDs under supportingIds.",
          academicYear: completionRule.academicYear,
          model: modelId,
          focus: facts[0].detail,
          supportingFacts: supporting.map(({ id, detail }) => ({ id, detail })),
        }) }] }],
        generationConfig: {
          responseMimeType: "application/json",
          maxOutputTokens: 256,
          responseSchema: {
            type: "OBJECT",
            required: ["supportingIds"],
            properties: { supportingIds: { type: "ARRAY", items: { type: "STRING", enum: supporting.map(({ id }) => id) } } },
          },
        },
      }),
    });
    if (!response.ok) throw new Error("Provider request failed");
    const { candidates } = providerResponse.parse(await response.json());
    const content = candidates[0].content.parts.filter(({ thought }) => !thought).map(({ text }) => text).join("");
    const { supportingIds } = rankedEvidence.parse(JSON.parse(content));
    if (new Set(supportingIds).size !== supporting.length || supportingIds.length !== supporting.length ||
      supporting.some(({ id }) => !supportingIds.includes(id))) throw new Error("Invalid evidence selection");
    const ordered = [...supporting].sort((left, right) => supportingIds.indexOf(left.id) - supportingIds.indexOf(right.id));
    return { modelId, focus, facts: [facts[0], ...ordered], mode: "gemini" };
  } catch {
    return { ...explanation, mode: "basic" };
  }
}
