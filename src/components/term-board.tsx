import { diagnosisCourses } from "../lib/diagnosis";
import { roadmapTerms, weekdayNames } from "../lib/roadmap-catalog";
import type { RoadmapResult } from "../lib/roadmap";
import { Badge, Icon } from "./workspace-ui";
import { lockReasons, participationLabels, type PlanCommitment } from "../lib/plan-commitments";

export type RoadmapCandidate = Extract<RoadmapResult, { status: "found" }>["candidates"][number];
export type TimelineTerm = RoadmapCandidate["terms"][number];
export type TimelineCourse = TimelineTerm["courses"][number];

export function courseTitle(id: TimelineCourse["courseId"]) {
  return diagnosisCourses.find(({ id: courseId }) => courseId === id)?.name ?? id;
}

export function courseTime(course: TimelineCourse) {
  if (!course.meeting) return "개설·시간표 확인 필요";
  const { weekday, start, end } = course.meeting;
  return `${weekdayNames[weekday]} ${start}–${end}`;
}

export function TermBoard({ terms, onSelect, emptyLabel = "추가 과목 없음", completionTerm, changedIds, commitments = [] }: {
  terms: TimelineTerm[];
  onSelect?: (course: TimelineCourse) => void;
  emptyLabel?: string;
  completionTerm?: TimelineTerm["id"];
  changedIds?: ReadonlySet<string>;
  commitments?: PlanCommitment[];
}) {
  return (
    <ol className={completionTerm ? "term-board term-board--route" : "term-board"} data-columns={terms.length} aria-label="학기별 과목 배치">
      {terms.map(({ id, credits, courses }) => (
        <li key={id} className="term-column" data-has-courses={courses.length > 0} data-destination={id === completionTerm}>
          <div className="term-heading">
            <h3>{completionTerm ? <span className="term-station" aria-hidden="true" /> : <Icon name="calendar" />}{roadmapTerms[id]}</h3>
            <span className="numbers">추가 {credits}학점</span>
          </div>
          {id === completionTerm && <p className="term-destination"><Badge tone="primary">이수 예상</Badge></p>}
          {courses.length ? (
            <ul className="term-courses">
              {courses.map((course) => {
                const commitment = commitments.find(({ offeringId }) => offeringId === course.id);
                const reasons = lockReasons(commitment);
                const content = (
                  <>
                    <span className="term-course-info">
                      <strong>{courseTitle(course.courseId)}</strong>
                      <span className="term-course-meta">{courseTime(course)}</span>
                      {course.timing === "example" && <Badge tone="info">예시 시간</Badge>}
                      {changedIds?.has(course.id) && <Badge tone="primary">변경</Badge>}
                      {commitment && commitment.status !== "none" && <Badge tone="info">{participationLabels[commitment.status]}</Badge>}
                      {reasons.length > 0 && <Badge tone="warning">잠금</Badge>}
                    </span>
                    <span className="term-course-end"><span className="numbers">{course.credits}학점</span>{onSelect && <Icon name="chevron" />}</span>
                  </>
                );
                return (
                  <li key={course.id}>
                    {onSelect ? (
                      <button type="button" className="term-course term-course--interactive" onClick={() => onSelect(course)}>
                        {content}
                      </button>
                    ) : <div className="term-course">{content}</div>}
                  </li>
                );
              })}
            </ul>
          ) : <p className="term-empty">{emptyLabel}</p>}
        </li>
      ))}
    </ol>
  );
}

export function TermBoardSkeleton({ count = 3, route = false }: { count?: number; route?: boolean }) {
  return (
    <div className={route ? "term-board term-board--skeleton term-board--route" : "term-board term-board--skeleton"} data-columns={count} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="term-column" key={index}>
          <div className="term-heading"><span className="skeleton-line" /><span className="skeleton-line skeleton-line--short" /></div>
          <div className="term-skeleton-body"><span className="skeleton-line" /><span className="skeleton-line skeleton-line--short" /></div>
        </div>
      ))}
    </div>
  );
}
