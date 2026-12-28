import { groups } from "../lib/completion-models";
import { courses } from "../lib/curriculum";
import type { CourseRecord } from "../lib/diagnosis";
import type { Goal } from "../lib/goal";
import { journeyStops, remainingCount, type JourneyStop } from "../lib/journey";
import { roadmapTerms } from "../lib/roadmap-catalog";
import type { RoadmapCandidate } from "./term-board";
import { Icon } from "./workspace-ui";

function stopLabel(stop: JourneyStop) {
  if (stop.kind === "done") return "완료";
  if (stop.kind === "current") return "듣는 중";
  if (stop.kind === "planned") return stop.termId ? `${roadmapTerms[stop.termId]} 예정` : "예정";
  return stop.courseId ? "필수" : "선택";
}

export function JourneyLine({ goal, records, plan }: { goal: Goal; records: readonly CourseRecord[]; plan?: RoadmapCandidate | null }) {
  const stops = journeyStops(goal, records, plan && { modelId: plan.modelId, courses: plan.terms.flatMap(({ courses }) => courses) });
  const nextIndex = stops.findIndex(({ kind }) => kind !== "done");
  const complete = remainingCount(goal, records) === 0;
  return (
    <ol className="journey" data-dense={stops.length > 4} aria-label="이수까지의 노선">
      {stops.map((stop, index) => (
        <li
          key={stop.key}
          className="journey-stop"
          data-kind={stop.kind}
          data-next={index === nextIndex}
          data-reached={index + 1 < stops.length ? stops[index + 1].kind === "done" : complete}
        >
          <span className="journey-dot" aria-hidden="true">{stop.kind === "done" && <Icon name="check" />}</span>
          <strong>{stop.courseId ? courses[stop.courseId].name : stop.kind === "open" && groups[stop.group]}</strong>
          <small>{stopLabel(stop)}</small>
        </li>
      ))}
      <li className="journey-stop journey-stop--goal" data-reached={complete}><span className="journey-goal">이수</span></li>
    </ol>
  );
}

export function CompletionTitle({ goal, records }: { goal: Goal; records: readonly CourseRecord[] }) {
  const remaining = remainingCount(goal, records);
  if (remaining === null) return <>이 기록만으로는 이수가 어려워요</>;
  if (!remaining) return <>이수 요건을 모두 채웠어요</>;
  return <>이수까지 <em>{remaining}과목</em> 남았어요</>;
}
