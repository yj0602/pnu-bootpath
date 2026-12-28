import { useEffect } from "react";
import { courseTitle, type RoadmapCandidate } from "../../components/term-board";
import { Button, Icon } from "../../components/workspace-ui";
import type { CancellationSimulation } from "../../lib/offering-simulation";
import { lockReasons } from "../../lib/plan-commitments";
import { roadmapTerms, termIds } from "../../lib/roadmap-catalog";

const blockedReasons = {
  missing_pbl: "중급형 1 필수 과목인 AI 스프린트 PBL의 다른 회차가 없습니다.",
  missing_course: "필수 과목이라 대체할 수 없고, 계획 기간에 다른 회차가 없습니다.",
  insufficient_candidates: "대체할 인정 과목이 없습니다. 계획 기간을 넓히세요.",
  credit_limit: "대체 과목을 넣으면 학점 한도를 초과합니다. 한도를 높이세요.",
  time_conflict: "대체 과목도 시간이 겹칩니다. 계획 기간을 넓히세요.",
  locked_conflict: "잠긴 과목이라 옮길 수 없습니다.",
};

export function DetourPanel({ simulation, options, selected, onSelect, onApply, onClose, onReleaseLock }: {
  simulation: CancellationSimulation;
  options: RoadmapCandidate[];
  selected: RoadmapCandidate | null;
  onSelect: (id: string) => void;
  onApply: () => void;
  onClose: () => void;
  onReleaseLock: (offeringId: string) => void;
}) {
  const { baseline, result, unavailable } = simulation;
  useEffect(() => {
    // Keep the rerouted course in view above this sticky panel, mainly on phones.
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelector(".route-map .course-card--detour")?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }, [selected?.id]);
  const courses = baseline.terms.flatMap(({ courses }) => courses);
  return (
    <section className="detour" data-blocked={!selected} aria-label="우회 노선" aria-live="polite">
      <div className="detour-summary">
        {selected ? <>
          <h3>{completionChange(baseline, selected)}</h3>
          <p>{changes(baseline, selected).join(" · ")}</p>
        </> : <>
          <h3>{unavailable ? "시간 충돌" : "폐강"} 시 가능한 우회로 없음</h3>
          {result.status === "no_plan" && <p>{blockedReasons[result.reason]}</p>}
        </>}
      </div>
      {options.length > 1 && (
        <div className="detour-options" role="group" aria-label="우회로 선택">
          {options.map((option) => (
            <button key={option.id} type="button" aria-pressed={option.id === selected?.id} onClick={() => onSelect(option.id)}>
              <strong>{option.terms.flatMap(({ courses }) => courses.map(({ courseId }) => courseTitle(courseId))).join(", ")}</strong>
              <small>{roadmapTerms[option.completionTerm]} 이수</small>
            </button>
          ))}
        </div>
      )}
      {result.status === "no_plan" && result.reason === "locked_conflict" && (
        <ul className="lock-list">
          {result.conflicts.map((lock) => {
            const course = courses.find(({ id }) => id === lock.offeringId);
            return <li key={lock.offeringId}>
              <Icon name="lock" />
              <span><strong>{course ? courseTitle(course.courseId) : lock.offeringId}</strong><small>{lockReasons(lock).join(" · ")}</small></span>
              <Button onClick={() => onReleaseLock(lock.offeringId)}>잠금 해제</Button>
            </li>;
          })}
        </ul>
      )}
      <div className="detour-actions">
        <Button variant="ghost" onClick={onClose}>원래 계획으로</Button>
        {selected && <Button className="button--detour" onClick={onApply}>이 노선으로 변경</Button>}
      </div>
    </section>
  );
}

function completionChange(before: RoadmapCandidate, after: RoadmapCandidate) {
  const delay = termIds.indexOf(after.completionTerm) - termIds.indexOf(before.completionTerm);
  if (delay === 0) return `${roadmapTerms[before.completionTerm]} 이수 유지`;
  return `이수 예상 ${roadmapTerms[before.completionTerm]} → ${roadmapTerms[after.completionTerm]}`;
}

function changes(beforePlan: RoadmapCandidate, afterPlan: RoadmapCandidate) {
  const before = beforePlan.terms.flatMap(({ courses }) => courses);
  const after = afterPlan.terms.flatMap(({ courses }) => courses);
  const removed = before.filter(({ courseId }) => !after.some((course) => course.courseId === courseId));
  const added = after.filter(({ courseId }) => !before.some((course) => course.courseId === courseId));
  const credits = afterPlan.additionalCredits - beforePlan.additionalCredits;
  return [
    ...after.flatMap((course) => {
      const prior = before.find(({ courseId }) => courseId === course.courseId);
      return prior && prior.id !== course.id
        ? [`${courseTitle(course.courseId)} ${roadmapTerms[prior.termId]} → ${roadmapTerms[course.termId]}`] : [];
    }),
    ...(removed.length === 1 && added.length === 1
      ? [`${courseTitle(removed[0].courseId)} → ${courseTitle(added[0].courseId)}`]
      : [
        ...removed.map(({ courseId }) => `${courseTitle(courseId)} 제외`),
        ...added.map(({ courseId }) => `${courseTitle(courseId)} 추가`),
      ]),
    credits === 0 ? "학점 변화 없음" : `${Math.abs(credits)}학점 ${credits > 0 ? "증가" : "감소"}`,
  ];
}
