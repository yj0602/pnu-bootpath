import { describeReferenceModel, referenceModels } from "./completion-models";
import { courses, sources, tracks } from "./curriculum";
import type { Diagnosis } from "./diagnosis";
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

export type DiagnosisEvidence = ReturnType<typeof explainDiagnosis>;
