"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { courseTime, courseTitle, TermBoard, TermBoardSkeleton, type TimelineCourse } from "../../components/term-board";
import { Badge, Button, Icon, Notice, Segmented } from "../../components/workspace-ui";
import { GoalPicker } from "../../components/goal-picker";
import { ReportButton } from "../../components/report";
import { Term } from "../../components/term";
import { referenceModels, type ModelId } from "../../lib/completion-models";
import { trackStyle } from "../../lib/curriculum";
import { exampleRecords, type CourseRecord } from "../../lib/diagnosis";
import { readManualWorkspace, readRoadmapDraft, saveManualGoal, type Workspace } from "../../lib/diagnosis-storage";
import { defaultGoal, goalModels, sameGoal, type Goal } from "../../lib/goal";
import { generateRoadmap, roadmapInputSchema, type RoadmapInput, type RoadmapResult } from "../../lib/roadmap";
import { lockReasons, participationLabels, type PlanCommitment } from "../../lib/plan-commitments";
import { exampleOfferings, manualOfferings, roadmapTerms, termIds, weekdayNames, type TermId } from "../../lib/roadmap-catalog";
import { initialPlanningWindow, planningWindow, readRecentRoadmap, rememberRoadmap } from "../../lib/roadmap-view";
import { DetourPanel } from "./detour-panel";
import { RequestForm } from "./request-form";
import { useDetour, type PlanPreview } from "./use-detour";
import { usePlanRisks } from "./use-plan-risks";

const noPlanMessages = {
  missing_pbl: "중급형 1 필수 과목인 AI 스프린트 PBL은 여름계절학기 후보입니다. 기간에 여름을 포함하세요.",
  missing_course: "필수 과목을 수강할 학기가 기간에 없습니다. 시작 학기나 목표 학기를 넓히세요.",
  insufficient_candidates: "기간 안에 수강할 인정 과목이 부족합니다. 시작 학기나 목표 학기를 넓히세요.",
  credit_limit: "학점 한도를 초과합니다. 한도를 높이거나 목표 학기를 늦추세요.",
  time_conflict: "과목끼리 겹치거나 못 듣는 시간과 겹칩니다. 학기나 시간을 바꾸세요.",
  locked_conflict: "현재 조건에서는 잠긴 과목을 유지할 수 없습니다. 잠금을 풀거나 조건을 바꾸세요.",
};

const commitmentOptions = (Object.keys(participationLabels) as PlanCommitment["status"][])
  .map((value) => ({ value, label: participationLabels[value] }));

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

function settingsFrom({ startTerm, targetTerm, creditsPerTerm, blockedSlot }: RoadmapInput): Settings {
  return {
    startTerm, targetTerm, credits: String(creditsPerTerm),
    weekday: blockedSlot ? String(blockedSlot.weekday) : "",
    start: blockedSlot?.start ?? defaultSettings.start,
    end: blockedSlot?.end ?? defaultSettings.end,
  };
}

function modelName(id: ModelId) {
  return referenceModels.find((model) => model.id === id)?.name;
}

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
  const [goal, setGoal] = useState<Goal>(defaultGoal);
  const [loading, setLoading] = useState(mode === "manual" || fromDiagnosis);
  const [settings, setSettings] = useState(defaultSettings);
  const [pending, setPending] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(initialResult);
  const [inputUsed, setInputUsed] = useState<RoadmapInput | null>(
    initialResult ? { mode, goal: defaultGoal, records: [...exampleRecords], ...initialPlanningWindow } : null,
  );
  const [selectedId, setSelectedId] = useState(initialResult?.status === "found" ? initialResult.candidates[0].id : "");
  // Whether the current preview comes from a sentence rather than from a course card.
  const [asking, setAsking] = useState(false);
  const [detail, setDetail] = useState<TimelineCourse | null>(null);
  const detailDialog = useRef<HTMLDialogElement>(null);
  const candidate = result?.status === "found"
    ? result.candidates.find(({ id }) => id === selectedId) ?? result.candidates[0]
    : null;
  const detour = useDetour(inputUsed, candidate);
  const planRisks = usePlanRisks(inputUsed, result?.status === "found" ? result.candidates : []);
  const risks = candidate && planRisks.risksOf(candidate.id);
  const blocked = risks?.filter(({ level }) => level === "blocked") ?? [];
  const delayed = risks?.filter(({ level }) => level === "delayed") ?? [];

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (!detail || detailDialog.current?.open) return;
    detailDialog.current?.showModal();
  }, [detail]);

  useEffect(() => {
    if (mode === "demo" && !fromDiagnosis) return;
    const controller = new AbortController();
    async function restore() {
      let saved: Workspace | undefined;
      try {
        const draft = fromDiagnosis ? readRoadmapDraft(mode) : undefined;
        saved = draft ?? (mode === "demo" ? { goal: defaultGoal, records: [...exampleRecords] } : await readManualWorkspace());
        if (controller.signal.aborted) return;
        setRecords(saved.records);
        setGoal(saved.goal);
        setSettings({ ...defaultSettings, targetTerm: planningWindow(saved.goal).targetTerm });
        const recent = mode === "manual" ? readRecentRoadmap(saved.records, saved.goal) : null;
        if (!recent) return;
        const roadmap = await requestPlan(recent.input, controller.signal, recent.candidateId);
        if (controller.signal.aborted) return;
        setResult(roadmap);
        setInputUsed(recent.input);
        setSelectedId(recent.candidateId);
        setSettings(settingsFrom(recent.input));
      } catch {
        if (!controller.signal.aborted) setError(saved
          ? "최근 로드맵을 불러오지 못했습니다. 다시 만드세요."
          : "기록을 불러오지 못했습니다. 이수 진단에서 기록을 확인하세요.");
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

  function changeGoal(next: Goal) {
    setGoal(next);
    update({ targetTerm: planningWindow(next).targetTerm });
    // The saved goal is only a convenience here. The roadmap itself uses the one on screen.
    if (mode === "manual") void saveManualGoal(next).catch(() => undefined);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!records) return;
    const { startTerm, targetTerm, credits, weekday, start, end } = settings;
    const blockedSlot = weekday === "" ? undefined : { weekday: Number(weekday), start, end };
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
    // Changes and locks refer to courses of the previous goal.
    const previous = inputUsed && sameGoal(inputUsed.goal, goal) ? inputUsed : null;
    const input = roadmapInputSchema.safeParse({
      mode, goal, records, startTerm, targetTerm, creditsPerTerm: Number(credits), blockedSlot,
      excludedOfferingIds: action === "reset-cancellations" ? undefined : previous?.excludedOfferingIds,
      simulatedBlocks: action === "reset-schedule" ? undefined : previous?.simulatedBlocks,
      skippedTerms: action === "reset-terms" ? undefined : previous?.skippedTerms,
      preserveOfferingIds: action?.startsWith("reset-") ? undefined : previous?.preserveOfferingIds,
      commitments: previous?.commitments,
    });
    if (!input.success) {
      setError(blockedSlot && start >= end
        ? "못 듣는 시간의 종료는 시작보다 늦어야 합니다."
        : "학점 한도와 못 듣는 시간을 확인하세요.");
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
      if (!controller.signal.aborted) setError("로드맵을 만들지 못했습니다. 다시 시도하세요.");
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  function selectCandidate(id: string) {
    setSelectedId(id);
    if (inputUsed) rememberRoadmap(inputUsed, id);
  }

  function applySimulation(simulation: PlanPreview, candidateId: string) {
    if (simulation.result.status !== "found" || dirty || pending) return;
    const validated = generateRoadmap(simulation.input, candidateId);
    if (validated.status !== "found" || !validated.candidates.some(({ id }) => id === candidateId)) {
      setError("이 노선을 적용할 수 없습니다. 로드맵을 다시 만드세요.");
      return;
    }
    setResult(validated);
    setInputUsed(simulation.input);
    setSettings(settingsFrom(simulation.input));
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

  const catalog = mode === "demo" ? exampleOfferings : manualOfferings;
  const detailCommitment = inputUsed?.commitments?.find(({ offeringId }) => offeringId === detail?.id);
  const detailLockReasons = lockReasons(detailCommitment);
  const showModels = new Set(result?.status === "found" ? result.candidates.map(({ modelId }) => modelId) : []).size > 1;
  const settled = !dirty && !pending && !loading;

  return (
    <div className="line-color" style={trackStyle(goal.track)}>
      <fieldset disabled={pending || loading || !records}>
        <legend className="sr-only">목표</legend>
        <GoalPicker goal={goal} records={records ?? []} onChange={changeGoal} />
      </fieldset>
      <section aria-label="추천 수강 계획" aria-busy={pending || loading}>
        <div className="plan-headline">
          <h2 id="roadmap-result-title" className="headline" tabIndex={-1}>
            {candidate && result?.status === "found" ? <>{result.planningYear}년 <em>{roadmapTerms[candidate.completionTerm]}</em>에 이수 예상</>
              : result?.status === "already_satisfied" ? "이수 요건 충족"
                : result?.status === "covered_by_in_progress" ? "수강 중인 과목으로 충족 예상"
                  : result?.status === "no_plan" ? "조건에 맞는 계획 없음"
                    : loading ? "기록을 불러오는 중" : "학기와 학점 조건"}
          </h2>
          {candidate && <p><span><Term id="model">{modelName(candidate.modelId)}</Term> · 추가 {candidate.additionalCredits}학점</span> <Badge>{mode === "demo" ? "예시 시간표" : "개설 확인 전"}</Badge>
            {inputUsed && <ReportButton disabled={!settled} example={mode === "demo"} goal={inputUsed.goal} records={inputUsed.records} plan={candidate} irreplaceable={blocked.map(({ courseId }) => courseId)} />}</p>}
        </div>

        <form onSubmit={submit} className="plan-form">
          <fieldset disabled={pending || loading || !records}>
            <legend className="sr-only">로드맵 조건</legend>
            <div className="plan-fields">
              <label>
                <span className="sr-only">시작 학기</span>
                <select className="control" value={settings.startTerm} onChange={(event) => update({ startTerm: event.currentTarget.value as TermId })}>
                  {termIds.map((id) => <option key={id} value={id}>{roadmapTerms[id]}</option>)}
                </select>
                <span aria-hidden="true">부터</span>
              </label>
              <label>
                <span className="sr-only">목표 학기</span>
                <select className="control" value={settings.targetTerm} onChange={(event) => update({ targetTerm: event.currentTarget.value as TermId })}>
                  {termIds.slice(termIds.indexOf(settings.startTerm)).map((id) => <option key={id} value={id}>{roadmapTerms[id]}</option>)}
                </select>
                <span aria-hidden="true">까지</span>
              </label>
              <label>
                <span aria-hidden="true">학기당</span>
                <input className="control numbers" aria-label="학기당 추가 학점 한도" required type="number" min="0" max="24" step="1" value={settings.credits} onChange={(event) => update({ credits: event.currentTarget.value })} />
                <span aria-hidden="true">학점 이하</span>
              </label>
              <label>
                <span className="sr-only">못 듣는 요일</span>
                <select className="control" value={settings.weekday} onChange={(event) => update({ weekday: event.currentTarget.value })}>
                  <option value="">못 듣는 시간 없음</option>
                  {weekdayNames.map((weekday, index) => <option key={weekday} value={index}>{weekday}요일에 못 들음</option>)}
                </select>
              </label>
              {settings.weekday && <span className="plan-hours">
                <input className="control numbers" aria-label="못 듣는 시작 시간" required type="time" value={settings.start} onChange={(event) => update({ start: event.currentTarget.value })} />
                <span aria-hidden="true">–</span>
                <input className="control numbers" aria-label="못 듣는 종료 시간" required type="time" value={settings.end} onChange={(event) => update({ end: event.currentTarget.value })} />
              </span>}
              <Button variant={dirty || !result ? "primary" : "secondary"} type="submit">로드맵 만들기</Button>
            </div>
            {goal.model && goalModels({ track: goal.track, stage: goal.stage }).length > 1 && (
              <div className="plan-assumptions">
                <Button onClick={() => changeGoal({ track: goal.track, stage: goal.stage })}>{modelName(goal.model)}만 보기 해제<Icon name="close" /></Button>
              </div>
            )}
            {(inputUsed?.excludedOfferingIds?.length || inputUsed?.simulatedBlocks?.length || inputUsed?.skippedTerms?.length) ? (
              <div className="plan-assumptions">
                {inputUsed.excludedOfferingIds?.length ? (
                  <Button type="submit" value="reset-cancellations">과목 제외 {inputUsed.excludedOfferingIds.length}건 해제<Icon name="close" /></Button>
                ) : null}
                {inputUsed.skippedTerms?.length ? (
                  <Button type="submit" value="reset-terms">{inputUsed.skippedTerms.map((id) => roadmapTerms[id]).join("·")} 수강 안 함 해제<Icon name="close" /></Button>
                ) : null}
                {inputUsed.simulatedBlocks?.length ? (
                  <Button type="submit" value="reset-schedule">시간 가정 {inputUsed.simulatedBlocks.length}건 해제<Icon name="close" /></Button>
                ) : null}
              </div>
            ) : null}
          </fieldset>
        </form>

        {error && <Notice tone="danger" alert>{error}</Notice>}
        {pending ? <p className="route-status" role="status">새 노선을 계산하는 중</p>
          : loading ? <p className="sr-only" role="status">수강 기록을 불러오는 중</p>
            : dirty && result && <Notice>조건이 변경되었습니다. 로드맵을 다시 만들면 반영됩니다.</Notice>}

        {inputUsed && result && (candidate || result.status === "no_plan") && (
          <RequestForm disabled={!settled || detour.pending} pending={asking && detour.pending} error={asking ? detour.error : ""} onAsk={(text) => { setAsking(true); void detour.ask(text); }} />
        )}

        {candidate && result?.status === "found" ? <>
          {result.candidates.length > 1 && (
            <div className="route-options" role="group" aria-label="수강 계획 선택">
              {result.candidates.map(({ id, modelId, completionTerm, terms }, index) => {
                const count = planRisks.risksOf(id)?.filter(({ level }) => level === "blocked").length;
                return <button type="button" key={id} aria-pressed={candidate.id === id} onClick={() => selectCandidate(id)}>
                  <small>{index === 0 ? "추천" : `대안 ${index}`}{showModels && ` · ${modelName(modelId)}`} · {roadmapTerms[completionTerm]} 이수{count !== undefined && ` · 대체 불가 ${count ? `${count}과목` : "없음"}`}</small>
                  <strong>{terms.flatMap(({ courses }) => courses.map(({ courseId }) => courseTitle(courseId))).join(", ")}</strong>
                </button>;
              })}
            </div>
          )}
          <div className="plan-risk" role="status">
            {planRisks.failed ? <p>과목별 대체 계획을 계산하지 못했습니다. <Button variant="ghost" onClick={planRisks.retry}>다시 시도</Button></p>
              : !risks ? <p>과목별 대체 계획을 계산하는 중</p>
                : <>
                  {blocked.length > 0 && inputUsed && <p>못 들으면 {roadmapTerms[inputUsed.targetTerm]}까지 이수할 수 없는 과목: <strong>{blocked.map(({ courseId }) => courseTitle(courseId)).join(", ")}</strong></p>}
                  {delayed.length > 0 && <p>못 들으면 이수가 늦어지는 과목: <strong>{delayed.map(({ courseId, completionTerm, replacements }) =>
                    `${courseTitle(courseId)} → ${replacements.map(courseTitle).join("·")} (${completionTerm && roadmapTerms[completionTerm]} 이수)`).join(", ")}</strong></p>}
                  {!blocked.length && !delayed.length && <p>한 과목을 못 들어도 {roadmapTerms[candidate.completionTerm]}까지 이수할 것으로 예상합니다.</p>}
                </>}
          </div>
          <div key={candidate.id} className="route-map">
            <TermBoard
              plan={candidate}
              records={inputUsed?.records}
              detour={settled ? detour.detour : null}
              commitments={inputUsed?.commitments}
              risks={risks}
              onSelect={setDetail}
              whatIf={{
                disabled: !settled || detour.pending,
                onTry: (course, cause) => {
                  if (cause === "schedule" && (inputUsed?.simulatedBlocks?.length ?? 0) >= 12) {
                    setError("시간 가정은 최대 12건입니다. 기존 가정을 먼저 해제하세요.");
                    return;
                  }
                  setError("");
                  setAsking(false);
                  void detour.run(course, cause);
                },
              }}
            />
          </div>
        </> : result ? <>
          <p className="plan-reason">
            {result.status === "already_satisfied" && "추가로 수강할 과목이 없습니다. 이수 신청은 학교 공지에서 확인하세요."}
            {result.status === "covered_by_in_progress" && "수강 중인 과목을 마치면 추가 과목 없이 요건을 충족합니다."}
            {result.status === "no_plan" && noPlanMessages[result.reason]}
          </p>
          {result.status === "no_plan" && result.reason === "locked_conflict" && (
            <ul className="lock-list">
              {result.conflicts.map((lock) => {
                const course = catalog.find(({ id }) => id === lock.offeringId);
                return <li key={lock.offeringId}>
                  <Icon name="lock" />
                  <span><strong>{course ? courseTitle(course.courseId) : lock.offeringId}</strong><small>{lockReasons(lock).join(" · ")}</small></span>
                  <Button disabled={dirty || pending} onClick={() => releaseLock(lock.offeringId)}>잠금 해제</Button>
                </li>;
              })}
            </ul>
          )}
        </> : (pending || loading) && <TermBoardSkeleton count={termIds.indexOf(settings.targetTerm) - termIds.indexOf(settings.startTerm) + 1} />}
        {detour.pending && <p className="route-status" role="status">{asking ? "문장을 해석하는 중" : "우회로를 찾는 중"}</p>}
        {detour.error && !asking && <Notice tone="danger" alert>{detour.error}</Notice>}
        {settled && detour.simulation && (
          <DetourPanel
            simulation={detour.simulation}
            options={detour.options}
            selected={detour.selected}
            onSelect={detour.select}
            onApply={() => { if (detour.simulation && detour.selected) applySimulation(detour.simulation, detour.selected.id); }}
            onClose={() => {
              const tried = detour.simulation && "cancelled" in detour.simulation ? `try-${detour.simulation.cancelled.id}` : "plan-request";
              flushSync(detour.close);
              document.getElementById(tried)?.focus();
            }}
            onReleaseLock={(offeringId) => {
              flushSync(() => releaseLock(offeringId));
              document.getElementById(`try-${offeringId}`)?.focus();
            }}
          />
        )}
      </section>
      <dialog
        ref={detailDialog}
        className="sheet"
        aria-labelledby="course-detail-title"
        onClose={() => setDetail(null)}
        onClick={(event) => { if (event.target === event.currentTarget) detailDialog.current?.close(); }}
      >
        {detail && <div className="sheet-body">
          <div className="sheet-head">
            <h2 id="course-detail-title">{courseTitle(detail.courseId)}</h2>
            <Button variant="icon" aria-label="과목 상세 닫기" onClick={() => detailDialog.current?.close()}><Icon name="close" /></Button>
          </div>
          <dl className="facts">
            <div><dt>학기</dt><dd>{roadmapTerms[detail.termId]}</dd></div>
            <div><dt>{detail.timing === "example" ? "예시 시간" : "시간"}</dt><dd>{courseTime(detail)}</dd></div>
            <div><dt>학점</dt><dd>{detail.credits}학점</dd></div>
          </dl>
          {inputUsed && settled && <div className="commitment">
            <Segmented
              legend="신청 상태"
              name="commitment"
              value={detailCommitment?.status ?? "none"}
              options={commitmentOptions}
              onChange={(status) => changeCommitment(detail.id, (record) => ({ ...record, status, releasedDefaultLock: false }))}
            />
            <div>
              <p role="status">{detailLockReasons.join(" · ") || "재설계 시 변경 가능"}</p>
              {detailLockReasons.length ? <Button onClick={() => releaseLock(detail.id)}>잠금 해제</Button> : (
                <Button onClick={() => changeCommitment(detail.id, (record) => ({ ...record, manualLock: true }))}><Icon name="lock" />잠금</Button>
              )}
            </div>
          </div>}
          {detail.sourceUrl && <a className="text-link" href={detail.sourceUrl} target="_blank" rel="noreferrer">참고 자료 ↗</a>}
        </div>}
      </dialog>
    </div>
  );
}
