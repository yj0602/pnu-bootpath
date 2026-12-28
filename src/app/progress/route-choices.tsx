import { referenceModels, summarizeModel } from "../../lib/completion-models";
import { evaluateGoal, type CourseRecord } from "../../lib/diagnosis";
import { tracks } from "../../lib/curriculum";
import type { Goal } from "../../lib/goal";
import { Button } from "../../components/workspace-ui";

// Every way to complete the stage. Picking one limits the diagnosis and the roadmap to it.
export function RouteChoices({ goal, records, onChange }: {
  goal: Goal;
  records: readonly CourseRecord[];
  onChange: (goal: Goal) => void;
}) {
  const completed = records.filter(({ state }) => state === "completed");
  const { best, routes } = evaluateGoal({ track: goal.track, stage: goal.stage }, completed, records);
  const selected = goal.model ?? best.modelId;
  const shown = routes.filter(({ closed, modelId }) => !closed || modelId === goal.model);
  const closed = routes.filter((route) => route.closed)
    .flatMap(({ modelId }) => referenceModels.find(({ id }) => id === modelId)?.name ?? []);

  if (routes.length === 1) return null;
  return (
    <section className="routes-section" aria-labelledby="routes-title">
      <h2 id="routes-title" className="section-title">이수 모델</h2>
      <div className="route-options" role="group" aria-label="이수 모델 선택">
        {shown.map((route) => {
          const model = referenceModels.find(({ id }) => id === route.modelId) ?? referenceModels[0];
          return (
            <button type="button" key={model.id} aria-pressed={selected === model.id} onClick={() => onChange({ ...goal, model: goal.model === model.id ? undefined : model.id })}>
              <small>{model.name} · {route.closed ? "신규 개설 없음" : !route.feasible ? "현재 기록으로 불가" : route.remaining ? `${route.remaining}과목 남음` : "충족"}</small>
              <strong>{summarizeModel(model)}</strong>
              {model.pbl && <small>{model.pbl === "aiSprint" ? "AI 스프린트 PBL 포함" : "교과형 PBL 1과목 포함"}</small>}
            </button>
          );
        })}
      </div>
      {closed.length > 0 && (
        <p className="routes-note">
          {closed.join("·")}에 필요한 중급 몰입형은 {tracks[goal.track].intensive === "unopened" ? "이 트랙에 개설되지 않음" : "이 트랙의 개설 여부 확인 필요"}. 딥러닝 PBL을 이수했다면 인정.
          {goal.stage === "intermediate" && <Button variant="ghost" onClick={() => onChange({ track: "convergence-ai", stage: "intermediate" })}>융합 AI로 보기</Button>}
        </p>
      )}
    </section>
  );
}
