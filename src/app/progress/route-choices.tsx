import { referenceModels, summarizeModel } from "../../lib/completion-models";
import { evaluateGoal, type CourseRecord } from "../../lib/diagnosis";
import { courses } from "../../lib/curriculum";
import { requiredCourseIds, type Goal } from "../../lib/goal";
import { Term } from "../../components/term";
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
      <h2 id="routes-title" className="section-title"><Term id="model" /></h2>
      <div className="route-options" role="group" aria-label="이수 모델 선택">
        {shown.map((route) => {
          const model = referenceModels.find(({ id }) => id === route.modelId) ?? referenceModels[0];
          const required = requiredCourseIds(goal.track, model);
          return (
            <button type="button" key={model.id} aria-pressed={selected === model.id} onClick={() => onChange({ ...goal, model: goal.model === model.id ? undefined : model.id })}>
              <small>{model.name} · {route.closed ? "2026년 운영 종료" : !route.feasible ? "현재 기록으로 불가" : route.remaining ? `${route.remaining}과목 남음` : "충족"}</small>
              <strong>{summarizeModel(model)}</strong>
              {required.length > 0 && <small>필수: {required.map((id) => courses[id].name).join(", ")}</small>}
              {model.pbl === "advancedCourse" && <small>고급 교과형 PBL 1과목 포함</small>}
            </button>
          );
        })}
      </div>
      {closed.length > 0 && (
        <p className="routes-note">
          {closed.join("·")}에 필요한 딥러닝 PBL은 2026년 운영이 종료되었습니다. 이수한 경우 인정됩니다.
          {goal.stage === "intermediate" && <Button variant="ghost" onClick={() => onChange({ track: "convergence-ai", stage: "intermediate" })}>융합 AI로 보기</Button>}
        </p>
      )}
    </section>
  );
}
