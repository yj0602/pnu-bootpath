"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { diagnosisCourses, diagnosisSources, exampleRecords, type CourseRecord } from "../../lib/diagnosis";
import { readManualRecords, readRoadmapDraft } from "../../lib/diagnosis-storage";
import { roadmapInputSchema, type RoadmapInput, type RoadmapResult } from "../../lib/roadmap";
import { planningYear, roadmapTerms, termIds, weekdayNames, type TermId } from "../../lib/roadmap-catalog";

const recordLabels = { completed: "이수 완료", in_progress: "진행 중", planned: "이수 예정" } as const;

const noPlanMessages = {
  missing_pbl: "선택한 학기 범위에 필수 AI 스프린트 PBL 후보가 없습니다. 여름계절학기를 포함하거나 공식 모집 공고를 확인하세요.",
  insufficient_candidates: "선택한 기간에 부족한 이수 요건을 채울 수 있는 후보가 없습니다. 계획 학기 범위를 넓히거나 인정 과목의 개설을 확인하세요.",
  credit_limit: "남은 과목을 배치하면 학기당 추가 학점 한도를 넘습니다. 한도를 높이거나 계획 기간을 넓혀 보세요.",
  time_conflict: "후보 과목의 시간표가 서로 겹치거나 수강 불가 시간과 충돌합니다. 다른 학기나 시간 조건을 검토해 보세요.",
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
  startTerm: "spring",
  targetTerm: "fall",
  credits: "6",
  weekday: "",
  start: "09:00",
  end: "11:00",
};

export function RoadmapForm({ mode, fromDiagnosis }: { mode: RoadmapInput["mode"]; fromDiagnosis: boolean }) {
  const [records, setRecords] = useState<CourseRecord[] | null>(
    mode === "demo" && !fromDiagnosis ? [...exampleRecords] : null,
  );
  const [loading, setLoading] = useState(mode === "manual" || fromDiagnosis);
  const [settings, setSettings] = useState(defaultSettings);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<RoadmapResult | null>(null);
  const [selectedId, setSelectedId] = useState("");

  useEffect(() => {
    if (mode === "demo" && !fromDiagnosis) return;
    let active = true;
    async function restore() {
      const draft = fromDiagnosis ? readRoadmapDraft(mode) : undefined;
      if (draft !== undefined) return draft;
      return mode === "demo" ? [...exampleRecords] : readManualRecords();
    }
    restore().then((saved) => {
      if (active) setRecords(saved);
    }).catch(() => {
      if (active) setError("기록을 불러올 수 없습니다. 이수 진단에서 기록을 다시 확인해 주세요.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [mode, fromDiagnosis]);

  function update(update: Partial<Settings>) {
    setSettings((previous) => {
      const next = { ...previous, ...update };
      if (termIds.indexOf(next.startTerm) > termIds.indexOf(next.targetTerm)) next.targetTerm = next.startTerm;
      return next;
    });
    setResult(null);
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!records) return;

    const { startTerm, targetTerm, credits, weekday, start, end } = settings;
    const blockedSlot = weekday === "" ? undefined : { weekday: Number(weekday), start, end };
    const input = roadmapInputSchema.safeParse({ mode, records, startTerm, targetTerm, creditsPerTerm: Number(credits), blockedSlot });
    if (!input.success) {
      setError(blockedSlot && start >= end
        ? "수강 불가 시간의 종료는 시작보다 뒤여야 합니다."
        : "학기 범위, 추가 학점 한도 및 수강 불가 시간을 확인해 주세요.");
      return;
    }

    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input.data),
      });
      if (!response.ok) throw new Error("계획 요청 실패");
      const roadmap: RoadmapResult = await response.json();
      setResult(roadmap);
      setSelectedId(roadmap.status === "found" ? roadmap.candidates[0].id : "");
    } catch {
      setError("로드맵을 생성하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  const diagnosisHref = mode === "demo" ? "/progress?mode=demo" : "/progress";

  return (
    <>
      <aside className="roadmap-notice">
        <strong>{mode === "demo" ? "예시 계획" : "개설 확인이 필요한 계획"}</strong>
        <p>
          2026학년도 이수 기준을 {planningYear}학년도에 적용해 본 결과입니다. {mode === "demo"
            ? "과목 배치와 시간표는 시연용 예시입니다."
            : "개설·시간표와 새 학년도의 인정 규정을 학교 공지에서 확인하세요."}
        </p>
      </aside>
      <div className="workspace-grid">
        <section className="panel" aria-labelledby="settings-title">
          <div className="panel-heading">
            <h2 id="settings-title">계획 설정</h2>
            <p>한 학기만 보려면 시작 학기와 목표 학기를 같게 선택하세요.</p>
          </div>
          <form onSubmit={submit}>
            <fieldset className="roadmap-settings" disabled={pending || loading || !records}>
              <legend className="sr-only">로드맵 탐색 범위 및 제약</legend>
              <div className="roadmap-field-row">
                <label>
                  시작 학기
                  <select value={settings.startTerm} onChange={(event) => update({ startTerm: event.currentTarget.value as TermId })}>
                    {termIds.map((id) => <option key={id} value={id}>{roadmapTerms[id]}</option>)}
                  </select>
                </label>
                <label>
                  목표 학기
                  <select value={settings.targetTerm} onChange={(event) => update({ targetTerm: event.currentTarget.value as TermId })}>
                    {termIds.slice(termIds.indexOf(settings.startTerm)).map((id) => <option key={id} value={id}>{roadmapTerms[id]}</option>)}
                  </select>
                </label>
              </div>
              <label>
                학기당 추가 학점 한도
                <input required type="number" min="0" max="24" step="1" value={settings.credits} onChange={(event) => update({ credits: event.currentTarget.value })} />
              </label>
              <details className="roadmap-hours">
                <summary>수강 불가 시간 설정</summary>
                <p>매 학기에 같은 요일·시간을 적용합니다. 시간이 있는 후보만 충돌을 검사할 수 있습니다.</p>
                <div className="roadmap-field-row time-fields">
                  <label>
                    요일
                    <select value={settings.weekday} onChange={(event) => update({ weekday: event.currentTarget.value })}>
                      <option value="">제한 없음</option>
                      {weekdayNames.map((weekday, index) => <option key={weekday} value={index}>{weekday}요일</option>)}
                    </select>
                  </label>
                  <label>
                    시작 시간
                    <input required type="time" disabled={!settings.weekday} value={settings.start} onChange={(event) => update({ start: event.currentTarget.value })} />
                  </label>
                  <label>
                    종료 시간
                    <input required type="time" disabled={!settings.weekday} value={settings.end} onChange={(event) => update({ end: event.currentTarget.value })} />
                  </label>
                </div>
              </details>
              <button className="button primary" type="submit">
                {pending ? "로드맵 생성 중…" : loading ? "기록 불러오는 중…" : "로드맵 생성"}
              </button>
            </fieldset>
          </form>
          {error && <p className="inline-feedback error" role="alert">{error}</p>}
        </section>
        <section className="panel" aria-labelledby="roadmap-records-title">
          <div className="panel-heading">
            <h2 id="roadmap-records-title">반영한 기록</h2>
            <p>진행 중인 과목은 계획 시작 전에 수료한다고 가정합니다.</p>
          </div>
          <div className="roadmap-records">
            {records && records.length > 0 ? (
              <ul className="check-list">
                {diagnosisCourses.flatMap(({ id, name }) => {
                  const record = records.find(({ courseId }) => courseId === id);
                  return record ? [<li key={id}><span>{name}</span><strong>{recordLabels[record.state]}</strong></li>] : [];
                })}
              </ul>
            ) : (
              <p className="empty-result">
                {loading ? "이수 기록을 불러오는 중입니다." : records ? "반영할 기록이 없습니다." : "이수 기록을 불러올 수 없습니다."}
              </p>
            )}
            <Link href={diagnosisHref} className="button secondary roadmap-record-link">이수 기록 확인</Link>
          </div>
        </section>
      </div>
      <section className="panel roadmap-result" aria-labelledby="roadmap-result-title" aria-busy={pending}>
        <div className="panel-heading">
          <h2 id="roadmap-result-title">추천 수강 계획</h2>
          <p>목표 학기 안에서 완료가 빠르고 추가 학점이 적은 계획을 우선합니다.</p>
        </div>
        <div className="roadmap-results-content" aria-live="polite">
          {result
            ? <RoadmapOutcome result={result} selectedId={selectedId} onSelect={setSelectedId} />
            : <p className="empty-result">로드맵을 생성하면 각 학기의 추천 과목과 추가 학점을 볼 수 있습니다.</p>}
        </div>
      </section>
      <details className="panel sources-panel">
        <summary>로드맵의 적용 기준과 출처</summary>
        <div className="sources-content">
          <p>정규학기는 2026학년도 교육과정표의 권장 학기, 계절학기는 지난 모집 회차를 참고했습니다.</p>
          <ul>
            {[diagnosisSources[0], diagnosisSources[2], diagnosisSources[3]].map(({ title, detail, url }) => (
              <li key={url}><a href={url} target="_blank" rel="noreferrer">{title} ↗</a><span>{detail}</span></li>
            ))}
            <li><a href="https://onestop.pusan.ac.kr/page?menuCD=000000000000335" target="_blank" rel="noreferrer">부산대 수강편람 ↗</a><span>실제 개설과 분반 시간표 확인</span></li>
          </ul>
        </div>
      </details>
    </>
  );
}

function RoadmapOutcome({ result, selectedId, onSelect }: {
  result: RoadmapResult;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  if (result.status === "already_satisfied") {
    return <p className="empty-result">현재 입력 기록이 2026학년도 기준의 요건을 충족합니다. 추가 과목을 배치할 필요가 없습니다.</p>;
  }
  if (result.status === "covered_by_in_progress") {
    return <p className="empty-result">진행 중인 과목을 수료하면 2026학년도 기준의 요건을 충족할 것으로 예상됩니다.</p>;
  }
  if (result.status === "no_plan") {
    return <p className="empty-result">{noPlanMessages[result.reason]}</p>;
  }

  const candidate = result.candidates.find(({ id }) => id === selectedId) ?? result.candidates[0];
  return (
    <>
      <div className="roadmap-summary">
        <span className="required-pill">조건부 계획</span>
        <strong>예상 완료 {result.planningYear}학년도 {roadmapTerms[candidate.completionTerm]}</strong>
        <span>추가 {candidate.additionalCredits}학점</span>
      </div>
      {result.candidates.length > 1 && (
        <div className="roadmap-options" role="group" aria-label="수강 계획 선택">
          {result.candidates.map(({ id, completionTerm, terms: candidateTerms }, index) => {
            const names = candidateTerms.flatMap(({ courses }) => courses).map(
              ({ courseId }) => diagnosisCourses.find(({ id: idToMatch }) => idToMatch === courseId)?.name,
            );
            return (
              <button key={id} type="button" className="button secondary" aria-pressed={candidate.id === id} onClick={() => onSelect(id)}>
                <strong>{index === 0 ? "추천안" : `대안 ${index}`} · {roadmapTerms[completionTerm]}</strong>
                <span>{names.join(", ")}</span>
              </button>
            );
          })}
        </div>
      )}
      <ol className="roadmap-timeline" aria-label="학기별 과목 배치">
        {candidate.terms.map(({ id, credits, courses }) => (
          <li key={id}>
            <div className="semester-heading"><h3>{roadmapTerms[id]}</h3><span>추가 {credits}학점</span></div>
            {courses.length === 0 ? <p className="semester-empty">추가 과목 없음</p> : (
              <ul className="semester-courses">
                {courses.map(({ id: offeringId, courseId, credits, timing, meeting, sourceUrl }) => {
                  const course = diagnosisCourses.find(({ id }) => id === courseId);
                  return (
                    <li key={offeringId}>
                      <div><strong>{course?.name ?? courseId}</strong> <span>{credits}학점</span></div>
                      <span className="semester-evidence">
                        {timing === "example" && meeting
                          ? `예시 시간 · ${weekdayNames[meeting.weekday]} ${meeting.start}~${meeting.end}`
                          : "개설·시간표 확인 필요"}
                        {sourceUrl && <a href={sourceUrl} target="_blank" rel="noreferrer">참고 자료 ↗</a>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </>
  );
}
