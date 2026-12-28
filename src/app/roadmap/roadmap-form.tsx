"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { RecordList } from "../../components/record-list";
import { courseTime, courseTitle, TermBoard, TermBoardSkeleton, type TimelineCourse } from "../../components/term-board";
import { Badge, Button, ButtonLink, EmptyState, Icon, Notice, SkeletonRows, SourceDisclosure } from "../../components/workspace-ui";
import { diagnosisSources, exampleRecords, type CourseRecord } from "../../lib/diagnosis";
import { readManualRecords, readRoadmapDraft } from "../../lib/diagnosis-storage";
import { generateRoadmap, roadmapInputSchema, type RoadmapInput, type RoadmapResult } from "../../lib/roadmap";
import { lockReasons, participationLabels, type PlanCommitment } from "../../lib/plan-commitments";
import { exampleOfferings, manualOfferings, roadmapTerms, termIds, weekdayNames, type TermId } from "../../lib/roadmap-catalog";
import { initialPlanningWindow, readRecentRoadmap, rememberRoadmap } from "../../lib/roadmap-view";
import type { CancellationSimulation } from "../../lib/offering-simulation";
import { CancellationPanel } from "./cancellation-panel";

const noPlanMessages = {
  missing_pbl: "선택한 학기 범위에 필수 AI 스프린트 PBL 후보가 없습니다. 여름계절학기를 포함하거나 공식 모집 공고를 확인하세요.",
  insufficient_candidates: "선택한 기간에 부족한 이수 요건을 채울 후보가 없습니다. 계획 학기를 넓히거나 인정 과목의 개설 여부를 확인하세요.",
  credit_limit: "남은 과목을 배치하면 학기당 추가 학점 한도를 넘습니다. 한도를 높이거나 계획 기간을 넓혀 보세요.",
  time_conflict: "후보 과목의 시간표가 서로 겹치거나 수강 불가 시간과 충돌합니다. 다른 학기나 시간 조건을 검토해 보세요.",
  locked_conflict: "현재 조건에서 잠긴 항목을 유지할 수 없습니다. 잠금을 확인해 주세요.",
};

type Settings = {
  startTerm: TermId;
  targetTerm: TermId;
  credits: string;
  weekday: string;
  start: string;
  end: string;
};

const defaultSettings: Settings = {
  startTerm: initialPlanningWindow.startTerm,
  targetTerm: initialPlanningWindow.targetTerm,
  credits: String(initialPlanningWindow.creditsPerTerm),
  weekday: "",
  start: "09:00",
  end: "11:00",
};

async function requestPlan(input: RoadmapInput, signal: AbortSignal, candidateId?: string): Promise<RoadmapResult> {
  const response = await fetch(candidateId ? `/api/plan?candidate=${encodeURIComponent(candidateId)}` : "/api/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  });
  if (!response.ok) throw new Error("계획 요청 실패");
  return response.json();
}

export function RoadmapForm({ mode, fromDiagnosis, initialResult }: {
  mode: RoadmapInput["mode"];
  fromDiagnosis: boolean;
  initialResult: RoadmapResult | null;
}) {
  const request = useRef<AbortController | null>(null);
  const [records, setRecords] = useState<CourseRecord[] | null>(mode === "demo" && !fromDiagnosis ? [...exampleRecords] : null);
  const [loading, setLoading] = useState(mode === "manual" || fromDiagnosis);
  const [settings, setSettings] = useState(defaultSettings);
  const [pending, setPending] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(initialResult);
  const [inputUsed, setInputUsed] = useState<RoadmapInput | null>(
    initialResult ? { mode, records: [...exampleRecords], ...initialPlanningWindow } : null,
  );
  const [selectedId, setSelectedId] = useState(initialResult?.status === "found" ? initialResult.candidates[0].id : "");
  const [detail, setDetail] = useState<TimelineCourse | null>(null);
  const detailDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (!detail || detailDialog.current?.open) return;
    detailDialog.current?.showModal();
  }, [detail]);

  useEffect(() => {
    if (mode === "demo" && !fromDiagnosis) return;
    const controller = new AbortController();
    async function restore() {
      let saved: CourseRecord[] | undefined;
      try {
        const draft = fromDiagnosis ? readRoadmapDraft(mode) : undefined;
        saved = draft ?? (mode === "demo" ? [...exampleRecords] : await readManualRecords());
        if (controller.signal.aborted) return;
        setRecords(saved);
        const recent = mode === "manual" ? readRecentRoadmap(saved) : null;
        if (!recent) return;
        const roadmap = await requestPlan(recent.input, controller.signal, recent.candidateId);
        if (controller.signal.aborted) return;
        setResult(roadmap);
        setInputUsed(recent.input);
        setSelectedId(recent.candidateId);
        const { startTerm, targetTerm, creditsPerTerm, blockedSlot } = recent.input;
        setSettings({
          startTerm, targetTerm, credits: String(creditsPerTerm),
          weekday: blockedSlot ? String(blockedSlot.weekday) : "",
          start: blockedSlot?.start ?? defaultSettings.start,
          end: blockedSlot?.end ?? defaultSettings.end,
        });
      } catch {
        if (!controller.signal.aborted) setError(saved
          ? "최근 로드맵을 불러오지 못했습니다. 현재 기록으로 다시 생성할 수 있습니다."
          : "기록을 불러올 수 없습니다. 이수 진단에서 기록을 다시 확인해 주세요.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void restore();
    return () => controller.abort();
  }, [mode, fromDiagnosis]);

  function update(changes: Partial<Settings>) {
    setSettings((previous) => {
      const next = { ...previous, ...changes };
      if (termIds.indexOf(next.startTerm) > termIds.indexOf(next.targetTerm)) next.targetTerm = next.startTerm;
      return next;
    });
    setDirty(true);
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!records) return;
    const { startTerm, targetTerm, credits, weekday, start, end } = settings;
    const blockedSlot = weekday === "" ? undefined : { weekday: Number(weekday), start, end };
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
    const input = roadmapInputSchema.safeParse({
      mode, records, startTerm, targetTerm, creditsPerTerm: Number(credits), blockedSlot,
      excludedOfferingIds: action === "reset-cancellations" ? undefined : inputUsed?.excludedOfferingIds,
      simulatedBlocks: action === "reset-schedule" ? undefined : inputUsed?.simulatedBlocks,
      preserveOfferingIds: action?.startsWith("reset-") ? undefined : inputUsed?.preserveOfferingIds,
      commitments: inputUsed?.commitments,
    });
    if (!input.success) {
      setError(blockedSlot && start >= end
        ? "수강 불가 시간의 종료는 시작보다 뒤여야 합니다."
        : "학기 범위, 추가 학점 한도와 수강 불가 시간을 확인해 주세요.");
      return;
    }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError("");
    try {
      const roadmap = await requestPlan(input.data, controller.signal);
      if (controller.signal.aborted) return;
      const firstId = roadmap.status === "found" ? roadmap.candidates[0].id : null;
      setSelectedId(firstId ?? "");
      setResult(roadmap);
      setInputUsed(input.data);
      setDirty(false);
      if (roadmap.status !== "no_plan" || roadmap.reason !== "locked_conflict") rememberRoadmap(input.data, firstId);
    } catch {
      if (!controller.signal.aborted) setError("로드맵 생성에 실패했습니다. ‘로드맵 생성’을 눌러 다시 시도해 주세요.");
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  function selectCandidate(id: string) {
    setSelectedId(id);
    if (inputUsed) rememberRoadmap(inputUsed, id);
  }

  function applySimulation(simulation: CancellationSimulation, candidateId: string) {
    if (simulation.result.status !== "found" || dirty || pending) return;
    const validated = generateRoadmap(simulation.input, candidateId);
    if (validated.status !== "found" || !validated.candidates.some(({ id }) => id === candidateId)) {
      setError("현재 조건에서 대안을 적용할 수 없습니다. 다시 계산해 주세요.");
      return;
    }
    setResult(validated);
    setInputUsed(simulation.input);
    setSelectedId(candidateId);
    rememberRoadmap(simulation.input, candidateId);
    document.getElementById("roadmap-result-title")?.focus();
  }

  function changeCommitment(offeringId: string, change: (record: PlanCommitment) => PlanCommitment) {
    if (!inputUsed || pending || dirty) return;
    const current = inputUsed.commitments ?? [];
    const next = change(current.find((record) => record.offeringId === offeringId) ??
      { offeringId, status: "none", manualLock: false, releasedDefaultLock: false });
    const commitments = current.filter((record) => record.offeringId !== offeringId);
    if (next.status !== "none" || next.manualLock) commitments.push(next);
    const input = { ...inputUsed, commitments };
    const roadmap = generateRoadmap(input, selectedId);
    const nextId = roadmap.status === "found"
      ? roadmap.candidates.find(({ id }) => id === selectedId)?.id ?? roadmap.candidates[0].id
      : null;
    setInputUsed(input);
    setResult(roadmap);
    setSelectedId(nextId ?? "");
    if (nextId) rememberRoadmap(input, nextId);
  }

  function releaseLock(offeringId: string) {
    changeCommitment(offeringId, (record) => ({ ...record, manualLock: false, releasedDefaultLock: true }));
  }

  const diagnosisHref = mode === "demo" ? "/progress?mode=demo" : "/progress";
  const catalog = mode === "demo" ? exampleOfferings : manualOfferings;
  const detailCommitment = inputUsed?.commitments?.find(({ offeringId }) => offeringId === detail?.id);
  const detailLockReasons = lockReasons(detailCommitment);
  const candidate = result?.status === "found"
    ? result.candidates.find(({ id }) => id === selectedId) ?? result.candidates[0]
    : null;

  return (
    <>
      <div className="workspace-grid roadmap-grid">
        <div className="workspace-primary">
          <form onSubmit={submit} className="plan-toolbar">
            <fieldset disabled={pending || loading || !records}>
              <legend className="sr-only">로드맵 계획 설정</legend>
              <div className="plan-fields">
                <label className="field">
                  <span>시작 학기</span>
                  <select className="control" value={settings.startTerm} onChange={(event) => update({ startTerm: event.currentTarget.value as TermId })}>
                    {termIds.map((id) => <option key={id} value={id}>{roadmapTerms[id]}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span>목표 학기</span>
                  <select className="control" value={settings.targetTerm} onChange={(event) => update({ targetTerm: event.currentTarget.value as TermId })}>
                    {termIds.slice(termIds.indexOf(settings.startTerm)).map((id) => <option key={id} value={id}>{roadmapTerms[id]}</option>)}
                  </select>
                </label>
                <label className="field plan-credit-field">
                  <span>추가 학점 한도</span>
                  <input className="control numbers" aria-label="학기당 추가 학점 한도" required type="number" min="0" max="24" step="1" value={settings.credits} onChange={(event) => update({ credits: event.currentTarget.value })} />
                </label>
                <Button variant="primary" type="submit"><Icon name="calendar" />{pending ? "로드맵 생성 중…" : "로드맵 생성"}</Button>
              </div>
              <details className="plan-hours">
                <summary className="disclosure-heading"><Icon name="chevron" />수강 불가 시간 설정{settings.weekday && <Badge tone="primary">{weekdayNames[Number(settings.weekday)]}요일</Badge>}</summary>
                <p className="muted small">같은 요일과 시간을 매 학기에 적용합니다. 시간이 있는 후보의 충돌을 확인합니다.</p>
                <div className="time-fields">
                  <label className="field">
                    <span>요일</span>
                    <select className="control" value={settings.weekday} onChange={(event) => update({ weekday: event.currentTarget.value })}>
                      <option value="">제한 없음</option>
                      {weekdayNames.map((weekday, index) => <option key={weekday} value={index}>{weekday}요일</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>시작 시간</span><input className="control" required type="time" disabled={!settings.weekday} value={settings.start} onChange={(event) => update({ start: event.currentTarget.value })} />
                  </label>
                  <label className="field">
                    <span>종료 시간</span><input className="control" required type="time" disabled={!settings.weekday} value={settings.end} onChange={(event) => update({ end: event.currentTarget.value })} />
                  </label>
                </div>
              </details>
              {inputUsed?.excludedOfferingIds?.length ? (
                <div className="cancellation-applied">
                  <span className="small muted">미개설 가정 {inputUsed.excludedOfferingIds.length}건 적용 중</span>
                  <Button variant="ghost" type="submit" value="reset-cancellations">미개설 가정 해제</Button>
                </div>
              ) : null}
              {inputUsed?.simulatedBlocks?.length ? (
                <div className="cancellation-applied">
                  <span className="small muted">일정 가정 {inputUsed.simulatedBlocks.length}건 적용 중</span>
                  <Button variant="ghost" type="submit" value="reset-schedule">일정 가정 해제</Button>
                </div>
              ) : null}
            </fieldset>
          </form>
          {error && <Notice tone="danger" alert>{error}</Notice>}
          <section className="roadmap-result" aria-labelledby="roadmap-result-title" aria-busy={pending || loading}>
            <div className="section-heading">
              <div>
                <h2 id="roadmap-result-title" tabIndex={-1}>추천 수강 계획</h2>
                {candidate && result?.status === "found" && <p>예상 완료 · {result.planningYear}학년도 {roadmapTerms[candidate.completionTerm]} <span className="summary-divider">·</span> 추가 {candidate.additionalCredits}학점</p>}
              </div>
              {candidate && <Badge tone="warning">조건부 계획</Badge>}
            </div>
            {pending || loading ? <p className="async-caption" role="status">{pending ? "추천 과목과 학기 배치를 계산하는 중" : "수강 기록을 불러오는 중"}</p> : dirty && result && <Notice tone="warning">이전 조건으로 만든 계획입니다. 변경한 조건으로 다시 생성할 수 있습니다.</Notice>}
            {candidate && result?.status === "found" ? (
              <div>
                {result.candidates.length > 1 && (
                  <div className="candidate-switcher" role="group" aria-label="수강 계획 선택">
                    {result.candidates.map(({ id, completionTerm, terms }, index) => (
                      <Button key={id} variant="ghost" aria-pressed={candidate.id === id} onClick={() => selectCandidate(id)}>
                        <strong>{index === 0 ? "추천안" : `대안 ${index}`} · {roadmapTerms[completionTerm]}</strong>
                        <small>{terms.flatMap(({ courses }) => courses.map(({ courseId }) => courseTitle(courseId))).join(", ")}</small>
                      </Button>
                    ))}
                  </div>
                )}
                <div key={`timeline-${candidate.id}`} className="result-transition"><TermBoard terms={candidate.terms} completionTerm={candidate.completionTerm} onSelect={setDetail} commitments={inputUsed?.commitments} /></div>
                {inputUsed && !dirty && !pending && !loading && (
                  <CancellationPanel key={`simulation-${candidate.id}`} input={inputUsed} candidate={candidate} onApply={applySimulation} onReleaseLock={releaseLock} />
                )}
              </div>
            ) : result ? (
              <>
              <EmptyState>
                {result.status === "already_satisfied" && "현재 입력 기록이 2026학년도 기준의 요건을 충족합니다. 추가 과목을 배치할 필요가 없습니다."}
                {result.status === "covered_by_in_progress" && "진행 중인 과목을 수료하면 2026학년도 기준의 요건을 충족할 것으로 예상됩니다."}
                {result.status === "no_plan" && noPlanMessages[result.reason]}
              </EmptyState>
              {result.status === "no_plan" && result.reason === "locked_conflict" && (
                <ul className="record-list">
                  {result.conflicts.map((lock) => {
                    const course = catalog.find(({ id }) => id === lock.offeringId);
                    return <li key={lock.offeringId}>
                      <span><strong>{course ? courseTitle(course.courseId) : lock.offeringId}</strong><small>{lockReasons(lock).join(" · ")}</small></span>
                      <Button disabled={dirty || pending} onClick={() => releaseLock(lock.offeringId)}>잠금 해제</Button>
                    </li>;
                  })}
                </ul>
              )}
              </>
            ) : pending || loading ? <TermBoardSkeleton route count={termIds.indexOf(settings.targetTerm) - termIds.indexOf(settings.startTerm) + 1} /> : (
              <EmptyState>시작 학기와 목표 학기를 선택하고 로드맵을 생성하세요. 한 학기만 보려면 두 값을 같게 선택하면 됩니다.</EmptyState>
            )}
          </section>
          <SourceDisclosure title="로드맵의 적용 기준과 출처">
            <p>정규학기는 2026학년도 교육과정표의 권장 학기, 계절학기는 지난 모집 회차를 참고했습니다.</p>
            <ul>
              {[diagnosisSources[0], diagnosisSources[2], diagnosisSources[3]].map(({ title, detail, url }) => (
                <li key={url}><a href={url} target="_blank" rel="noreferrer">{title} ↗</a><span>{detail}</span></li>
              ))}
              <li><a href="https://onestop.pusan.ac.kr/page?menuCD=000000000000335" target="_blank" rel="noreferrer">부산대 수강편람 ↗</a><span>실제 개설과 분반 시간표 확인</span></li>
            </ul>
          </SourceDisclosure>
        </div>
        <aside className="inspector roadmap-inspector">
          <section aria-labelledby="roadmap-records-title" aria-busy={loading}>
            <h2 id="roadmap-records-title">반영한 기록</h2>
            {loading && !records ? <SkeletonRows /> : records?.length ? <RecordList records={records} /> : (
              <EmptyState>{records ? "반영할 수강 기록이 없습니다." : "이수 기록을 불러올 수 없습니다."}</EmptyState>
            )}
            <ButtonLink variant="ghost" href={diagnosisHref}>이수 기록 확인 <Icon name="arrow" /></ButtonLink>
          </section>
          <section aria-labelledby="roadmap-checks">
            <h2 id="roadmap-checks">계획에 적용한 가정</h2>
            <ul className="assumption-list">
              <li><Icon name="info" /><span>{mode === "demo" ? "개설 회차와 수업시간은 시연용 예시입니다." : "실제 개설·시간표는 수강편람에서 확인해야 합니다."}</span></li>
              <li><Icon name="file" /><span>계획에는 2026학년도 이수 기준을 적용했습니다.</span></li>
              {records?.some(({ state }) => state === "in_progress") && <li><Icon name="clock" /><span>진행 중인 과목은 계획 시작 전 완료를 가정합니다.</span></li>}
            </ul>
          </section>
        </aside>
      </div>
      <dialog
        ref={detailDialog}
        className="detail-dialog"
        aria-labelledby="course-detail-title"
        onClose={() => setDetail(null)}
        onClick={(event) => { if (event.target === event.currentTarget) detailDialog.current?.close(); }}
      >
        {detail && <div className="detail-content">
          <div className="section-heading">
            <h2 id="course-detail-title">{courseTitle(detail.courseId)}</h2>
            <Button variant="icon" className="detail-close" aria-label="과목 상세 닫기" onClick={() => detailDialog.current?.close()}><Icon name="close" /></Button>
          </div>
          <dl className="reference-rows">
            <div><dt>배치 학기</dt><dd>{roadmapTerms[detail.termId]}</dd></div>
            <div><dt>학점</dt><dd>{detail.credits}학점</dd></div>
            <div><dt>{detail.timing === "example" ? "예시 시간" : "개설 정보"}</dt><dd>{courseTime(detail)}</dd></div>
          </dl>
          {inputUsed && !dirty && !pending && <section className="commitment-editor" aria-label="참여 상태 및 잠금">
            <label className="field">
              <span>내가 기록한 참여 상태</span>
              <select className="control" value={detailCommitment?.status ?? "none"} onChange={(event) => {
                const status = event.currentTarget.value as PlanCommitment["status"];
                changeCommitment(detail.id, (record) => ({ ...record, status, releasedDefaultLock: false }));
              }}>
                {Object.entries(participationLabels).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
              </select>
            </label>
            <p role="status" className="small muted">{detailLockReasons.join(" · ") || "잠금 없음"}</p>
            {detailLockReasons.length ? <Button onClick={() => releaseLock(detail.id)}>잠금 해제</Button> : (
              <Button onClick={() => changeCommitment(detail.id, (record) => ({ ...record, manualLock: true }))}>직접 잠금</Button>
            )}
          </section>}
          {detail.sourceUrl && <a className="text-link home-next-link" href={detail.sourceUrl} target="_blank" rel="noreferrer">참고 자료 ↗</a>}
        </div>}
      </dialog>
    </>
  );
}
