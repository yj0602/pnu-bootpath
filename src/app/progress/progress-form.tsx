"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Badge, Button, ButtonLink, EmptyState, Icon, Notice, SkeletonRows, SourceDisclosure } from "../../components/workspace-ui";
import {
  courseRecordsSchema,
  diagnosisCourses,
  diagnosisModel,
  diagnosisSources,
  type CourseRecord,
  type Diagnosis,
  type DiagnosisInput,
} from "../../lib/diagnosis";
import { readManualRecords, saveManualRecords, saveRoadmapDraft } from "../../lib/diagnosis-storage";
import { EvidencePanel } from "./evidence-panel";

const yearOptions = Array.from({ length: diagnosisModel.academicYear - 1999 }, (_, index) => diagnosisModel.academicYear - index);

export function ProgressForm({ mode, initialRecords, initialDiagnosis }: {
  mode: DiagnosisInput["mode"];
  initialRecords: CourseRecord[];
  initialDiagnosis: Diagnosis | null;
}) {
  const request = useRef<AbortController | null>(null);
  const [records, setRecords] = useState(initialRecords);
  const [result, setResult] = useState(initialDiagnosis);
  const [loadingRecords, setLoadingRecords] = useState(mode === "manual");
  const [pending, setPending] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [storageNotice, setStorageNotice] = useState("");
  const [saveAvailable, setSaveAvailable] = useState(true);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (mode !== "manual") return;
    let active = true;
    readManualRecords().then((saved) => {
      if (active) setRecords(saved);
    }).catch(() => {
      if (!active) return;
      setSaveAvailable(false);
      setStorageNotice("저장된 기록을 불러올 수 없습니다. 이 화면에서 새 기록을 진단할 수 있습니다.");
    }).finally(() => {
      if (active) setLoadingRecords(false);
    });
    return () => { active = false; };
  }, [mode]);

  function updateRecord(courseId: CourseRecord["courseId"], update: Partial<Pick<CourseRecord, "state" | "academicYear">> | null) {
    setRecords((previous) => {
      const existing = previous.find((record) => record.courseId === courseId);
      const remaining = previous.filter((record) => record.courseId !== courseId);
      if (!update) return remaining;
      const state = update.state ?? existing?.state ?? "completed";
      const academicYear = state === "completed"
        ? update.academicYear ?? existing?.academicYear ?? diagnosisModel.academicYear
        : diagnosisModel.academicYear;
      return [...remaining, { courseId, state, academicYear }];
    });
    setDirty(true);
    setError("");
    if (mode === "manual" && saveAvailable) setStorageNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!courseRecordsSchema.safeParse(records).success) {
      setError("과목 상태와 수강 학년도를 확인해 주세요.");
      return;
    }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, records }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("진단 요청 실패");
      const diagnosis: Diagnosis = await response.json();
      if (controller.signal.aborted) return;
      setResult(diagnosis);
      setDirty(false);
      if (mode === "manual" && saveAvailable) {
        try {
          await saveManualRecords(records);
          if (!controller.signal.aborted) setStorageNotice("이 브라우저에 입력 기록을 저장했습니다.");
        } catch {
          if (!controller.signal.aborted) setStorageNotice("진단은 완료했지만 기록을 이 브라우저에 저장하지 못했습니다.");
        }
      }
    } catch {
      if (!controller.signal.aborted) setError("진단을 불러오지 못했습니다. ‘이수 요건 확인’을 눌러 다시 시도해 주세요.");
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <>
      <div className="workspace-grid progress-grid">
        <section aria-labelledby="records-title" aria-busy={loadingRecords}>
          <div className="section-heading">
            <div><h2 id="records-title">과목 기록</h2><p>{mode === "demo" ? "예시 기록의 상태를 바꿔 결과를 비교해 보세요." : "이수했거나 수강할 과목의 상태를 선택하세요."}</p></div>
            {mode === "demo" && <Badge tone="info">예시 기록</Badge>}
          </div>
          {loadingRecords ? (
            <><span className="sr-only" role="status">저장된 과목 기록을 불러오는 중</span><SkeletonRows count={5} /></>
          ) : (
            <form onSubmit={submit}>
              <fieldset disabled={pending} className="record-fields">
                <legend className="sr-only">인정 교과목별 수강 기록</legend>
                <div className="record-table-labels" aria-hidden="true"><span>과목</span><span>수강 상태</span><span>학년도</span></div>
                {diagnosisCourses.map(({ id, name, detail }) => {
                  const record = records.find((item) => item.courseId === id);
                  const required = id === diagnosisModel.requiredCourseId;
                  const yearAvailable = record?.state === "completed" && !required;
                  return (
                    <div className="record-row" key={id}>
                      <div className="record-name">
                        <strong>{name}</strong> {required && <Badge tone="primary">필수</Badge>}
                        <small>{detail}</small>
                      </div>
                      <label>
                        <span className="sr-only">{name} 상태</span>
                        <select className="control" value={record?.state ?? ""} onChange={(event) => {
                          const state = event.currentTarget.value as CourseRecord["state"] | "";
                          updateRecord(id, state ? { state } : null);
                        }}>
                          <option value="">기록 없음</option>
                          <option value="completed">이수 완료</option>
                          <option value="in_progress">진행 중</option>
                          <option value="planned">이수 예정</option>
                        </select>
                      </label>
                      <label>
                        <span className="sr-only">{name} 수강 학년도</span>
                        <select className="control" disabled={!yearAvailable} value={record?.academicYear ?? ""} onChange={(event) => updateRecord(id, { academicYear: Number(event.currentTarget.value) })}>
                          {!record && <option value="">학년도</option>}
                          {yearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
                        </select>
                      </label>
                    </div>
                  );
                })}
                <div className="form-actions">
                  <Button variant="primary" type="submit">{pending ? "진단 중…" : "이수 요건 확인"}</Button>
                </div>
              </fieldset>
            </form>
          )}
          {error && <Notice tone="danger" alert>{error}</Notice>}
          {storageNotice && <p className="inline-feedback" role="status">{storageNotice}</p>}
        </section>
        <section className="inspector progress-result" aria-labelledby="result-title" aria-busy={pending || loadingRecords}>
          <h2 id="result-title">진단 결과</h2>
          {pending && <p className="inline-feedback" role="status">이수 요건을 확인하는 중입니다.</p>}
          {result && dirty && !pending && <Notice tone="warning">이전 진단 결과입니다. 수정한 기록으로 다시 확인할 수 있습니다.</Notice>}
          {result ? (
            <div className="progress-result-body" aria-live="polite">
              <div className="home-progress-meter">
                <div className="metric numbers"><strong>{result.current.courseCount}<small> / {diagnosisModel.requiredCourseCount}과목</small></strong><span>현재 인정 과목</span></div>
                <progress aria-label="현재 인정 과목 수" value={result.current.courseCount} max={diagnosisModel.requiredCourseCount} />
              </div>
              <dl className="reference-rows">
                <div><dt>현재 이수 기록</dt><dd><Badge tone={result.current.satisfied ? "success" : "warning"}>{result.current.satisfied ? "요건 충족" : "요건 미충족"}</Badge></dd></div>
                <div><dt>예정 과목 이수 시</dt><dd><Badge tone={!result.includesUncompletedRecords ? "neutral" : result.projected.satisfied ? "info" : "warning"}>{result.includesUncompletedRecords ? result.projected.satisfied ? "충족 예상" : "미충족 예상" : "예정 기록 없음"}</Badge></dd></div>
                <div><dt>중급 교과형 3과목</dt><dd>{result.current.courseCountMet ? "충족" : "미충족"}</dd></div>
                <div><dt>AI 스프린트 PBL 이수</dt><dd>{result.current.mandatoryCourseMet ? "충족" : "미충족"}</dd></div>
                <div><dt>2026학년도 수강분 2과목 이상</dt><dd>{result.current.recentCount}과목</dd></div>
              </dl>
              {result.projected.selectedIds.length > 0 && (
                <details className="calculation-records">
                  <summary className="disclosure-heading"><Icon name="chevron" />산정에 사용한 과목</summary>
                  <p><strong>현재</strong> {courseNames(result.current.selectedIds)}</p>
                  {result.includesUncompletedRecords && <p><strong>예정 포함</strong> {courseNames(result.projected.selectedIds)}</p>}
                </details>
              )}
              <div className="next-action">
                <strong>다음 행동</strong><p>{nextAction(result)}</p>
                {!dirty && !pending && <ButtonLink
                  href={mode === "demo" ? "/roadmap?mode=demo&source=diagnosis" : "/roadmap?source=diagnosis"}
                  onClick={() => saveRoadmapDraft(mode, records)}
                >로드맵 만들기 <Icon name="arrow" /></ButtonLink>}
              </div>
              {!dirty && !pending && <EvidencePanel input={{ mode, records }} />}
            </div>
          ) : pending || loadingRecords ? <SkeletonRows count={5} /> : (
            <EmptyState>과목 기록을 제출하면 현재 이수와 예정 과목을 포함한 결과를 비교할 수 있습니다.</EmptyState>
          )}
          <p className="result-note">학생 입력 기준 · 학교 이수 승인 여부 미확인</p>
        </section>
      </div>
      <SourceDisclosure title="적용 기준과 출처">
        <p>2026학년도 이수 신청 기준 · 확인일 {diagnosisModel.sourceCheckedOn}</p>
        <ul>{diagnosisSources.map(({ title, detail, url }) => (
          <li key={url}><a href={url} target="_blank" rel="noreferrer">{title} ↗</a><span>{detail}</span></li>
        ))}</ul>
      </SourceDisclosure>
    </>
  );
}

function nextAction(result: Diagnosis) {
  if (result.current.satisfied) return "학교 공지에서 이수 신청 절차와 구비 자료를 확인하세요.";
  if (result.projected.satisfied) return "예정 과목을 완료한 뒤 이수 기록을 갱신하세요.";
  if (!result.projected.mandatoryCourseMet) return "AI 스프린트 PBL의 다음 모집 일정을 확인하세요.";
  if (!result.projected.courseCountMet) return "인정 교과목과 해당 학기의 개설 여부를 확인하세요.";
  return "2026학년도 수강분 가운데 인정받을 수 있는 과목을 더 확인하세요.";
}

function courseNames(ids: Diagnosis["current"]["selectedIds"]) {
  return diagnosisCourses.filter(({ id }) => ids.includes(id)).map(({ name }) => name).join(", ") || "입력된 과목 없음";
}
