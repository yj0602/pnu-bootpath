"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { courseTitle, TermBoard, TermBoardSkeleton, type RoadmapCandidate } from "../../components/term-board";
import { Button, Icon, Notice } from "../../components/workspace-ui";
import type { CancellationSimulation } from "../../lib/offering-simulation";
import { roadmapTerms, weekdayNames } from "../../lib/roadmap-catalog";
import type { RoadmapInput } from "../../lib/roadmap";
import { lockReasons } from "../../lib/plan-commitments";

const nextChecks = {
  missing_pbl: "필수 AI 스프린트 PBL의 다른 모집 회차를 확인해 주세요.",
  insufficient_candidates: "계획 기간을 넓히거나 다른 인정 과목의 개설을 확인해 주세요.",
  credit_limit: "학기당 추가 학점 한도 때문에 대체 과목을 배치할 수 없습니다.",
  time_conflict: "대체 과목의 시간 또는 수강 불가 시간과 충돌합니다.",
  locked_conflict: "아래 잠금 항목을 현재 제약조건에서 유지할 수 없습니다.",
};

export function CancellationPanel({ input, candidate, onApply, onReleaseLock }: {
  input: RoadmapInput;
  candidate: RoadmapCandidate;
  onApply: (simulation: CancellationSimulation, candidateId: string) => void;
  onReleaseLock: (offeringId: string) => void;
}) {
  const courses = candidate.terms.flatMap(({ courses }) => courses);
  const [offeringId, setOfferingId] = useState(courses[0].id);
  const meeting = courses.find(({ id }) => id === offeringId)?.meeting;
  const [draft, setPreview] = useState<{ source: RoadmapInput; data: CancellationSimulation } | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const preview = draft?.source === input ? draft.data : null;
  const alternatives = preview?.result.status === "found" ? preview.result.candidates : [];
  const alternative = alternatives.find(({ id }) => id === selectedId) ?? alternatives[0];
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function simulate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const unavailable = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "schedule" ? meeting : undefined;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setPreview(null);
    setSelectedId("");
    setError("");
    try {
      const response = await fetch("/api/plan/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input, candidateId: candidate.id, offeringId, unavailable }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("미개설 시뮬레이션 실패");
      const data: CancellationSimulation = await response.json();
      if (!controller.signal.aborted) setPreview({ source: input, data });
    } catch {
      if (!controller.signal.aborted) setError("대안을 계산하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <details className="cancellation-panel">
      <summary className="disclosure-heading"><Icon name="chevron" /><span>미개설 시뮬레이션</span>{courses.some(({ meeting }) => meeting) && <span className="small muted">· 일정 충돌</span>}</summary>
      <p className="small muted">과목이 열리지 않거나 예시 시간에 참여할 수 없을 때의 대안을 먼저 확인하세요.</p>
      <form className="cancellation-controls" onSubmit={simulate}>
        <label className="field">
          <span>변경을 시험할 과목</span>
          <select className="control" disabled={pending} value={offeringId} onChange={(event) => {
            setOfferingId(event.currentTarget.value);
            setPreview(null);
            setError("");
          }}>
            {courses.map(({ id, termId, courseId }) => (
              <option key={id} value={id}>{roadmapTerms[termId]} · {courseTitle(courseId)}</option>
            ))}
          </select>
        </label>
        <Button ref={submitButton} type="submit" title="미개설로 가정" disabled={pending}>{pending ? "계산 중…" : "대체 계획 보기"}</Button>
        {meeting && <Button type="submit" value="schedule" disabled={pending || (input.simulatedBlocks?.length ?? 0) >= 12}>이 시간 참여 불가</Button>}
      </form>
      {!meeting && <p className="small muted">참여 불가 시뮬레이션은 수업시간이 있는 회차에서 사용할 수 있습니다.</p>}
      {(input.simulatedBlocks?.length ?? 0) >= 12 && <p className="small muted">일정 가정 12건을 적용했습니다. 추가로 시험하려면 일정 가정을 해제하세요.</p>}
      {error && <Notice tone="danger" alert>{error}</Notice>}
      {pending && <><p role="status" className="async-caption">대체 경로를 계산하는 중</p><TermBoardSkeleton route count={candidate.terms.length} /></>}
      {preview && <div className="cancellation-preview" aria-live="polite">
        {alternatives.length > 1 && <label className="field simulation-candidate">
          <span>비교할 대안</span>
          <select className="control" value={alternative.id} onChange={(event) => setSelectedId(event.currentTarget.value)}>
            {alternatives.map(({ id, completionTerm, terms }, index) => (
              <option key={id} value={id}>{index === 0 ? "추천 대안" : `대안 ${index + 1}`} · {roadmapTerms[completionTerm]} · {terms.flatMap(({ courses }) => courses.map(({ courseId }) => courseTitle(courseId))).join(", ")}</option>
            ))}
          </select>
        </label>}
        {alternative ? <Comparison preview={preview} alternative={alternative} /> : (
          <Notice tone="warning">
            {courseTitle(preview.cancelled.courseId)} {preview.unavailable ? "시간에 참여할 수 없다면" : "미개설을 가정하면"} 현재 조건에서 이수 가능한 대안이 없습니다.{" "}
            {preview.result.status === "no_plan" && nextChecks[preview.result.reason]}
          </Notice>
        )}
        {preview.result.status === "no_plan" && preview.result.reason === "locked_conflict" && (
          <ul className="record-list">
            {preview.result.conflicts.map((lock) => {
              const course = courses.find(({ id }) => id === lock.offeringId);
              return <li key={lock.offeringId}>
                <span><strong>{course ? courseTitle(course.courseId) : lock.offeringId}</strong><small>{lockReasons(lock).join(" · ")}</small></span>
                <Button onClick={() => {
                  onReleaseLock(lock.offeringId);
                  submitButton.current?.focus();
                }}>잠금 해제</Button>
              </li>;
            })}
          </ul>
        )}
        <div className="form-actions cancellation-actions">
          <Button onClick={() => setPreview(null)}>미리보기 닫기</Button>
          {alternative && <Button variant="primary" onClick={() => onApply(preview, alternative.id)}>이 대안 적용</Button>}
        </div>
      </div>}
    </details>
  );
}

function Comparison({ preview, alternative }: { preview: CancellationSimulation; alternative: RoadmapCandidate }) {
  const before = preview.baseline.terms.flatMap(({ courses }) => courses);
  const after = alternative.terms.flatMap(({ courses }) => courses);
  const kept = before.filter(({ id }) => after.some((course) => course.id === id));
  const removed = before.filter(({ courseId }) => !after.some((course) => course.courseId === courseId));
  const added = after.filter(({ courseId }) => !before.some((course) => course.courseId === courseId));
  const replacement = removed.length === 1 && added.length === 1 ? { from: removed[0], to: added[0] } : null;
  const moved = after.flatMap((course) => {
    const prior = before.find(({ courseId }) => courseId === course.courseId);
    return prior && prior.id !== course.id ? [{ prior, course }] : [];
  });
  const changedIds = new Set([...added.map(({ id }) => id), ...moved.map(({ course }) => course.id)]);
  return (
    <>
      <h3>{preview.unavailable ? "일정 충돌 가정 비교" : "미개설 가정 비교"}</h3>
      <p className="small muted">{courseTitle(preview.cancelled.courseId)} · {roadmapTerms[preview.cancelled.termId]} {preview.unavailable
        ? `${weekdayNames[preview.unavailable.weekday]} ${preview.unavailable.start}–${preview.unavailable.end} 참여 불가`
        : "개설 제외"}</p>
      <dl className="reference-rows">
        <div><dt>예상 이수 학기</dt><dd>{roadmapTerms[preview.baseline.completionTerm]} → {roadmapTerms[alternative.completionTerm]}</dd></div>
        <div><dt>추가 학점</dt><dd>{preview.baseline.additionalCredits}학점 → {alternative.additionalCredits}학점</dd></div>
        {kept.length > 0 && <div><dt>유지</dt><dd>{kept.map(({ courseId }) => courseTitle(courseId)).join(", ")}</dd></div>}
        {replacement && <div><dt>교체</dt><dd>{courseTitle(replacement.from.courseId)} → {courseTitle(replacement.to.courseId)}</dd></div>}
        {!replacement && removed.length > 0 && <div><dt>제외</dt><dd>{removed.map(({ courseId }) => courseTitle(courseId)).join(", ")}</dd></div>}
        {!replacement && added.length > 0 && <div><dt>추가</dt><dd>{added.map(({ courseId }) => courseTitle(courseId)).join(", ")}</dd></div>}
        {moved.map(({ prior, course }) => <div key={course.id}><dt>학기 이동</dt><dd>{courseTitle(course.courseId)} · {roadmapTerms[prior.termId]} → {roadmapTerms[course.termId]}</dd></div>)}
      </dl>
      <p className="small muted cancellation-map-label">변경 후 조건부 로드맵</p>
      <TermBoard terms={alternative.terms} completionTerm={alternative.completionTerm} changedIds={changedIds} commitments={preview.input.commitments} />
    </>
  );
}
