import type { CSSProperties } from "react";
import { courses } from "../lib/curriculum";
import type { CourseRecord } from "../lib/diagnosis";
import type { CourseRisk } from "../lib/plan-risk";
import { lockReasons, participationLabels, type PlanCommitment } from "../lib/plan-commitments";
import type { RoadmapResult } from "../lib/roadmap";
import { roadmapTerms, termIds, weekdayNames, type TermId } from "../lib/roadmap-catalog";
import { Badge, Icon } from "./workspace-ui";

export type RoadmapCandidate = Extract<RoadmapResult, { status: "found" }>["candidates"][number];
export type TimelineTerm = RoadmapCandidate["terms"][number];
export type TimelineCourse = TimelineTerm["courses"][number];

// A request may change the plan without a single course being the cause.
export type Detour = { plan: RoadmapCandidate; affected?: TimelineCourse; cause: "cancelled" | "schedule" | "request" };
export type WhatIf = { disabled: boolean; onTry: (course: TimelineCourse, cause: "cancelled" | "schedule") => void };

export function courseTitle(id: TimelineCourse["courseId"]) {
  return courses[id].name;
}

export function courseTime(course: TimelineCourse) {
  if (!course.meeting) return course.timing === "unknown" ? "개설 시기 미확인" : "시간 미확인";
  const { weekday, start, end } = course.meeting;
  return `${weekdayNames[weekday]} ${start}–${end}`;
}

// The plan as a transit line. A detour is drawn over the current plan, so the original stays visible.
export function TermBoard({ plan, records, detour, commitments = [], risks, onSelect, whatIf }: {
  plan: RoadmapCandidate;
  records?: readonly CourseRecord[];
  detour?: Detour | null;
  commitments?: PlanCommitment[];
  risks?: readonly CourseRisk[] | null;
  onSelect?: (course: TimelineCourse) => void;
  whatIf?: WhatIf;
}) {
  // The changed plan may cover other terms than the current one.
  const shownTerms = termIds.filter((id) => plan.terms.some((term) => term.id === id) || detour?.plan.terms.some((term) => term.id === id));
  const position = (id: TermId) => shownTerms.indexOf(id);
  const before = plan.terms.flatMap(({ courses }) => courses);
  const after = detour ? detour.plan.terms.flatMap(({ courses }) => courses) : before;
  const incoming = after.filter(({ id }) => !before.some((course) => course.id === id));
  const goal = position(detour ? detour.plan.completionTerm : plan.completionTerm);
  const from = detour?.affected ? position(detour.affected.termId) : -1;
  const to = from < 0 ? from : incoming.reduce((farthest, { termId }) =>
    Math.abs(position(termId) - from) > Math.abs(farthest - from) ? position(termId) : farthest, from);
  const [bypassStart, bypassEnd] = [Math.min(from, to), Math.max(from, to)];
  const taken = records?.filter(({ state }) => state !== "planned");

  return (
    <ol className="route" data-detour={Boolean(detour)} style={{ "--columns": shownTerms.length + (taken ? 1 : 0) } as CSSProperties} aria-label="학기별 과목 배치">
      {taken && (
        <li className="route-term route-term--now" data-segment="line">
          <span className="route-station" aria-hidden="true" />
          <p className="route-name">지금까지</p>
          <ul className="route-taken" aria-label="반영한 기록">
            {taken.length ? taken.map(({ courseId, state }) => (
              <li key={courseId}><Icon name="check" />{courseTitle(courseId)}{state === "in_progress" && <Badge>듣는 중</Badge>}</li>
            )) : <li className="muted">기록 없음</li>}
          </ul>
        </li>
      )}
      {shownTerms.map((id, index) => {
        const kept = after.filter((course) => course.termId === id && before.some((prior) => prior.id === course.id));
        const removed = before.filter((course) => course.termId === id && !after.some((next) => next.id === course.id));
        const added = incoming.filter(({ termId }) => termId === id);
        const bypassed = index >= bypassStart && index < bypassEnd;
        return (
          <li
            key={id}
            className="route-term"
            data-stop={kept.length + removed.length + added.length > 0}
            data-goal={index === goal}
            data-segment={bypassed ? "detour" : index < goal ? "line" : "off"}
          >
            {detour && index === bypassStart && bypassEnd > bypassStart && (
              <span className="route-bypass" aria-hidden="true" style={{ "--span": bypassEnd - bypassStart } as CSSProperties} />
            )}
            <span className="route-station" aria-hidden="true" />
            <h3 className="route-name">{roadmapTerms[id]}{index === goal && <Badge tone="ink">이수 예상</Badge>}</h3>
            <ul className="route-courses">
              {removed.map((course) => (
                <li key={course.id} className="course-card course-card--removed">
                  <div className="course-main">
                    <span className="course-tags"><Badge>{course.id === detour?.affected?.id && detour.cause !== "request" ? detour.cause === "schedule" ? "시간 겹침" : "폐강" : "제외"}</Badge></span>
                    <strong>{courseTitle(course.courseId)}</strong>
                    <span>{courseTime(course)}</span>
                  </div>
                </li>
              ))}
              {[...kept, ...added].map((course) => {
                const commitment = commitments.find(({ offeringId }) => offeringId === course.id);
                const locks = lockReasons(commitment);
                const isNew = added.includes(course);
                const risk = detour ? undefined : risks?.find(({ offeringId }) => offeringId === course.id);
                const atRisk = risk && risk.level !== "replaceable";
                const origin = before.find(({ courseId }) => courseId === course.courseId) ?? detour?.affected;
                const content = (
                  <>
                    <strong>{courseTitle(course.courseId)}</strong>
                    <span className="numbers">{courseTime(course)} · {course.credits}학점</span>
                    {/* Read after the name, shown above it. */}
                    {(isNew || atRisk || locks.length > 0 || (commitment && commitment.status !== "none")) && (
                      <span className="course-tags">
                        {isNew && <Badge tone="detour">{origin?.courseId === course.courseId ? "학기 이동" : "대체 과목"}</Badge>}
                        {atRisk && <Badge tone="caution">{risk.completionTerm ? `대체하면 ${roadmapTerms[risk.completionTerm]} 이수` : "대체 불가"}</Badge>}
                        {commitment && commitment.status !== "none" && <Badge tone="line">{participationLabels[commitment.status]}</Badge>}
                        {locks.length > 0 && <Badge><Icon name="lock" />잠금</Badge>}
                      </span>
                    )}
                  </>
                );
                return (
                  <li
                    key={course.id}
                    className={isNew ? "course-card course-card--detour" : "course-card"}
                    style={isNew && origin ? { "--shift": position(origin.termId) - index } as CSSProperties : undefined}
                  >
                    {onSelect && !detour
                      ? <button type="button" className="course-main" onClick={() => onSelect(course)}>{content}</button>
                      : <div className="course-main">{content}</div>}
                    {whatIf && !detour && (
                      <div className="course-actions">
                        <button type="button" id={`try-${course.id}`} aria-label={`폐강되면? ${courseTitle(course.courseId)}`} disabled={whatIf.disabled} onClick={() => whatIf.onTry(course, "cancelled")}>
                          폐강되면?
                        </button>
                        {course.meeting && (
                          <button type="button" aria-label={`시간이 겹치면? ${courseTitle(course.courseId)}`} disabled={whatIf.disabled} onClick={() => whatIf.onTry(course, "schedule")}>
                            시간이 겹치면?
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

export function TermBoardSkeleton({ count = termIds.length }: { count?: number }) {
  return (
    <div className="route route--skeleton" style={{ "--columns": count + 1 } as CSSProperties} aria-hidden="true">
      {Array.from({ length: count + 1 }, (_, index) => (
        <div className="route-term" data-segment="off" key={index}>
          <span className="route-station" />
          <span className="skeleton-line" /><span className="skeleton-line skeleton-line--short" />
        </div>
      ))}
    </div>
  );
}
