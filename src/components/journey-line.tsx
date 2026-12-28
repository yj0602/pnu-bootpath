import { diagnosisCourses, type CourseRecord } from "../lib/diagnosis";
import { journeyStops, remainingCourses, type JourneyStop } from "../lib/journey";
import { roadmapTerms } from "../lib/roadmap-catalog";
import type { RoadmapCandidate } from "./term-board";
import { Icon } from "./workspace-ui";

function stopLabel(stop: JourneyStop) {
  if (stop.kind === "done") return "완료";
  if (stop.kind === "current") return "듣는 중";
  if (stop.kind === "planned") return stop.termId ? `${roadmapTerms[stop.termId]} 예정` : "예정";
  return stop.courseId ? "필수" : "선택";
}

export function JourneyLine({ records, plan }: { records: readonly CourseRecord[]; plan?: RoadmapCandidate | null }) {
  const stops = journeyStops(records, plan?.terms.flatMap(({ courses }) => courses));
  const nextIndex = stops.findIndex(({ kind }) => kind !== "done");
  const complete = remainingCourses(records.filter(({ state }) => state === "completed"))?.length === 0;
  return (
    <ol className="journey" aria-label="이수까지의 노선">
      {stops.map((stop, index) => (
        <li
          key={stop.key}
          className="journey-stop"
          data-kind={stop.kind}
          data-next={index === nextIndex}
          data-reached={index + 1 < stops.length ? stops[index + 1].kind === "done" : complete}
        >
          <span className="journey-dot" aria-hidden="true">{stop.kind === "done" && <Icon name="check" />}</span>
          <strong>{stop.courseId ? diagnosisCourses.find(({ id }) => id === stop.courseId)?.name : "인정 과목"}</strong>
          <small>{stopLabel(stop)}</small>
        </li>
      ))}
      <li className="journey-stop journey-stop--goal" data-reached={complete}><span className="journey-goal">이수</span></li>
    </ol>
  );
}

export function CompletionTitle({ records }: { records: readonly CourseRecord[] }) {
  const remaining = remainingCourses(records.filter(({ state }) => state === "completed"));
  if (!remaining) return <>이 기록만으로는 이수가 어려워요</>;
  if (!remaining.length) return <>이수 요건을 모두 채웠어요</>;
  return <>이수까지 <em>{remaining.length}과목</em> 남았어요</>;
}

export function completionHint(records: readonly CourseRecord[]) {
  const completed = remainingCourses(records.filter(({ state }) => state === "completed"));
  if (!completed) return "2026학년도 이후 수강한 인정 과목이 더 필요해요.";
  if (!completed.length) return "학교 공지에서 이수 신청 기간을 확인하세요.";
  const projected = remainingCourses(records);
  if (projected?.length === 0) return "예정 과목까지 마치면 충족 예상이에요.";
  if (!projected) return "2026학년도 이후 수강한 인정 과목이 더 필요해요.";
  return projected.includes("ai-sprint-pbl") ? "AI 스프린트 PBL은 꼭 들어야 해요." : "인정 과목 중에서 골라 들으면 돼요.";
}
