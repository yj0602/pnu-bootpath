import { referenceModels, summarizeModel } from "../../lib/completion-models";
import { evaluateGoal, type CourseRecord } from "../../lib/diagnosis";
import { modelAvailability, type Goal } from "../../lib/goal";
import { Button } from "../../components/workspace-ui";

// Every way to complete the stage. Picking one limits the diagnosis and the roadmap to it.
export function RouteChoices({ goal, records, onChange }: {
  goal: Goal;
  records: readonly CourseRecord[];
  onChange: (goal: Goal) => void;
}) {
  const completed = records.filter(({ state }) => state === "completed");
  const { best, routes } = evaluateGoal({ track: goal.track, stage: goal.stage }, completed);
  const selected = goal.model ?? best.modelId;
  const unlisted = referenceModels.filter((model) => model.stage === goal.stage && modelAvailability(goal.track, model) === "unlisted");

  if (routes.length === 1 && !unlisted.length) return null;
  return (
    <section className="routes-section" aria-labelledby="routes-title">
      <h2 id="routes-title" className="section-title">이수하는 길</h2>
      <div className="route-options" role="group" aria-label="이수 모델 선택">
        {routes.map((route) => {
          const model = referenceModels.find(({ id }) => id === route.modelId) ?? referenceModels[0];
          return (
            <button type="button" key={model.id} aria-pressed={selected === model.id} onClick={() => onChange({ ...goal, model: goal.model === model.id ? undefined : model.id })}>
              <small>{model.name} · {!route.feasible ? "이 기록으로는 어려움" : route.remaining ? `${route.remaining}과목 남음` : "충족"}</small>
              <strong>{summarizeModel(model)}</strong>
              {model.pbl && <small>{model.pbl === "aiSprint" ? "AI 스프린트 PBL 포함" : "교과형 PBL 1과목 포함"}</small>}
            </button>
          );
        })}
      </div>
      {unlisted.length > 0 && (goal.stage === "intermediate" ? (
        <p className="routes-note">
          융합 AI 트랙은 AI 스프린트 PBL 없이, 중급 몰입형 1과목으로 중급형을 채울 수 있어요.
          <Button variant="ghost" onClick={() => onChange({ track: "convergence-ai", stage: "intermediate" })}>융합 AI로 보기</Button>
        </p>
      ) : (
        <p className="routes-note">
          {unlisted.map(({ name }) => name).join("과 ")}에는 중급 몰입형이 필요해요. 이 트랙에서 인정되는지는 자료에 없어 확인이 필요해요.
        </p>
      ))}
    </section>
  );
}
