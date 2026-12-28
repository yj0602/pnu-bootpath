import { z } from "zod";
import { diagnosisModel, diagnosisSources, type Diagnosis } from "./diagnosis";

const evidence = {
  pbl: { title: "필수 PBL", detail: "선택한 3과목에 AI 스프린트 PBL이 포함되어야 합니다.", source: diagnosisSources[1] },
  coursework: { title: "인정 과목 수", detail: "이 모델은 인정되는 중급 교과형 3과목을 요구합니다.", source: diagnosisSources[1] },
  recent: { title: "수강 학년도", detail: "2026학년도 이수 신청 기준에 따라, 이 모델의 3과목 중 최소 2과목을 2026학년도에 수강해야 합니다.", source: diagnosisSources[0] },
  application: { title: "이수 신청", detail: "이수 요건을 충족한 뒤 학교 공지에서 이수 신청 절차를 확인하세요.", source: diagnosisSources[0] },
} as const;

type EvidenceId = keyof typeof evidence;

export function explainDiagnosis(result: Diagnosis) {
  const focus: EvidenceId = result.current.satisfied ? "application"
    : !result.projected.mandatoryCourseMet ? "pbl"
      : !result.projected.courseCountMet ? "coursework"
        : !result.projected.recentCourseCountMet ? "recent" : "application";
  const facts = [...new Set<EvidenceId>([focus, "pbl", "coursework", "recent"])].map((id) => ({ id, ...evidence[id] }));
  return { focus, facts };
}

export type DiagnosisExplanation = ReturnType<typeof explainDiagnosis> & { mode: "gemini" | "basic" };

const providerResponse = z.object({
  candidates: z.array(z.object({ finishReason: z.literal("STOP"), content: z.object({
    parts: z.array(z.object({ text: z.string(), thought: z.boolean().optional() })),
  }) })).min(1),
});
const rankedEvidence = z.object({ supportingIds: z.array(z.string()).max(3) }).strict();
const requests = new Map<EvidenceId, { expires: number; response: Promise<DiagnosisExplanation> }>();

export async function getDiagnosisExplanation(result: Diagnosis): Promise<DiagnosisExplanation> {
  const explanation = explainDiagnosis(result);
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!key || !model || !/^gemini-[\w.-]+$/.test(model)) return { ...explanation, mode: "basic" };

  const cached = requests.get(explanation.focus);
  if (cached && cached.expires > Date.now()) return cached.response;
  const response = rankEvidence(explanation, key, model);
  requests.set(explanation.focus, { expires: Date.now() + 60_000, response });
  return response;
}

async function rankEvidence(explanation: ReturnType<typeof explainDiagnosis>, key: string, model: string): Promise<DiagnosisExplanation> {
  const { focus, facts } = explanation;
  const supporting = facts.filter(({ id }) => id !== focus);
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      signal: AbortSignal.timeout(4500),
      body: JSON.stringify({
        contents: [{ parts: [{ text: JSON.stringify({
          instruction: "Order all supporting fact IDs by usefulness for explaining the focus. Reply with only the IDs under supportingIds.",
          academicYear: diagnosisModel.academicYear,
          model: diagnosisModel.name,
          focus: evidence[focus].detail,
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
    return { focus, facts: [facts[0], ...ordered], mode: "gemini" };
  } catch {
    return { ...explanation, mode: "basic" };
  }
}
