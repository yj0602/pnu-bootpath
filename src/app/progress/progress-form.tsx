"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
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

const yearOptions = Array.from({ length: diagnosisModel.academicYear - 1999 }, (_, index) => diagnosisModel.academicYear - index);

export function ProgressForm({ mode, initialRecords, initialDiagnosis }: {
  mode: DiagnosisInput["mode"];
  initialRecords: CourseRecord[];
  initialDiagnosis: Diagnosis | null;
}) {
  const [records, setRecords] = useState(initialRecords);
  const [result, setResult] = useState(initialDiagnosis);
  const [loadingRecords, setLoadingRecords] = useState(mode === "manual");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [storageNotice, setStorageNotice] = useState("");
  const [saveAvailable, setSaveAvailable] = useState(true);

  useEffect(() => {
    if (mode !== "manual") return;
    let active = true;
    readManualRecords().then((saved) => {
      if (active) setRecords(saved);
    }).catch(() => {
      if (!active) return;
      setSaveAvailable(false);
      setStorageNotice("저장된 기록을 불러올 수 없습니다. 이 화면에서 진단을 실행할 수 있습니다.");
    }).finally(() => {
      if (active) setLoadingRecords(false);
    });
    return () => { active = false; };
  }, [mode]);

  function updateRecord(courseId: CourseRecord["courseId"], update: Partial<Pick<CourseRecord, "state" | "academicYear">> | null) {
    setRecords((previous) => {
      const existing = previous.find((record) => record.courseId === courseId);
      const filtered = previous.filter((record) => record.courseId !== courseId);
      if (!update) return filtered;

      const state = update.state ?? existing?.state ?? "completed";
      const academicYear = state !== "completed"
        ? diagnosisModel.academicYear
        : update.academicYear ?? existing?.academicYear ?? diagnosisModel.academicYear;
      return [...filtered, { courseId, state, academicYear }];
    });
    setResult(null);
    setError("");
    if (mode === "manual" && saveAvailable) setStorageNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!courseRecordsSchema.safeParse(records).success) {
      setError("과목 상태와 수강 학년도를 확인해 주세요.");
      return;
    }

    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, records }),
      });
      if (!response.ok) throw new Error("진단 요청 실패");
      const diagnosis: Diagnosis = await response.json();
      setResult(diagnosis);
      if (mode === "manual" && saveAvailable) {
        try {
          await saveManualRecords(records);
          setStorageNotice("이 브라우저에 입력 기록을 저장했습니다.");
        } catch {
          setStorageNotice("진단은 완료했지만 기록을 이 브라우저에 저장하지 못했습니다.");
        }
      }
    } catch {
      setError("진단을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="workspace-grid">
        <section className="panel record-panel" aria-labelledby="records-title">
          <div className="panel-heading">
            <h2 id="records-title">과목 기록</h2>
            <p>{mode === "demo"
              ? "시연용 학생 기록입니다. 상태를 바꿔 결과를 비교해 보세요."
              : "이수했거나 앞으로 수강할 과목의 상태를 선택하세요."}</p>
          </div>
          <form onSubmit={submit}>
            <fieldset disabled={pending || loadingRecords} className="record-fields">
              <legend className="sr-only">인정 교과목별 수강 기록</legend>
              {diagnosisCourses.map(({ id, name, detail }) => {
                const record = records.find((item) => item.courseId === id);
                const required = id === diagnosisModel.requiredCourseId;
                const yearAvailable = record?.state === "completed" && !required;
                return (
                  <div className="record-row" key={id}>
                    <div className="course-name">
                      <strong>{name}</strong> {required && <span className="required-pill">필수</span>}
                      <span className="course-detail">{detail}</span>
                    </div>
                    <label>
                      <span className="sr-only">{name} 상태</span>
                      <select
                        value={record?.state ?? ""}
                        onChange={(event) => {
                          const state = event.currentTarget.value as CourseRecord["state"] | "";
                          updateRecord(id, state ? { state } : null);
                        }}
                      >
                        <option value="">기록 없음</option>
                        <option value="completed">이수 완료</option>
                        <option value="in_progress">진행 중</option>
                        <option value="planned">이수 예정</option>
                      </select>
                    </label>
                    <label>
                      <span className="sr-only">{name} 수강 학년도</span>
                      <select
                        disabled={!yearAvailable}
                        value={record?.academicYear ?? ""}
                        onChange={(event) => updateRecord(id, { academicYear: Number(event.currentTarget.value) })}
                      >
                        {!record && <option value="">학년도</option>}
                        {yearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
                      </select>
                    </label>
                  </div>
                );
              })}
              <div className="record-actions">
                <button className="button primary" type="submit">
                  {pending ? "진단 중…" : loadingRecords ? "기록 불러오는 중…" : "이수 요건 확인"}
                </button>
              </div>
            </fieldset>
          </form>
          {error && <p className="inline-feedback error" role="alert">{error}</p>}
          {storageNotice && <p className="inline-feedback" role="status">{storageNotice}</p>}
        </section>
        <section className="panel result-panel" aria-labelledby="result-title" aria-busy={pending}>
          <div className="panel-heading">
            <h2 id="result-title">진단 결과</h2>
            <p>중급형 이수 조건 1 기준</p>
          </div>
          <div className="result-content" aria-live="polite">
            {result ? (
              <>
                <div className="result-count">
                  <span className="result-count-label">현재 인정 과목</span>
                  <strong>{result.current.courseCount}<small> / {diagnosisModel.requiredCourseCount}과목</small></strong>
                  <progress aria-label="현재 인정 과목 수" value={result.current.courseCount} max={diagnosisModel.requiredCourseCount} />
                </div>
                <div className="result-states">
                  <p><span>현재 이수 기록</span><strong className={result.current.satisfied ? "met" : "unmet"}>
                    {result.current.satisfied ? "요건 충족" : "요건 미충족"}
                  </strong></p>
                  <p><span>예정 과목 이수 시</span><strong className={result.projected.satisfied ? "met" : "unmet"}>
                    {result.includesUncompletedRecords
                      ? result.projected.satisfied ? "충족 예상" : "미충족 예상"
                      : "예정 기록 없음"}
                  </strong></p>
                </div>
                <ul className="check-list" aria-label="현재 기록의 요건별 결과">
                  <li><span>중급 교과형 3과목</span><strong>{result.current.courseCountMet ? "충족" : "미충족"}</strong></li>
                  <li><span>AI 스프린트 PBL 이수</span><strong>{result.current.mandatoryCourseMet ? "충족" : "미충족"}</strong></li>
                  <li><span>2026학년도 수강분 2과목 이상</span><strong>{result.current.recentCount}과목</strong></li>
                </ul>
                {result.projected.selectedIds.length > 0 && (
                  <details className="calculation-records">
                    <summary>산정에 사용한 과목</summary>
                    <p><strong>현재</strong> {courseNames(result.current.selectedIds)}</p>
                    {result.includesUncompletedRecords && (
                      <p><strong>예정 포함</strong> {courseNames(result.projected.selectedIds)}</p>
                    )}
                  </details>
                )}
                <p className="next-action"><strong>다음에 할 일</strong>{nextAction(result)}</p>
                <Link
                  href={mode === "demo" ? "/roadmap?mode=demo&source=diagnosis" : "/roadmap?source=diagnosis"}
                  onClick={() => saveRoadmapDraft(mode, records)}
                  className="button primary result-roadmap-link"
                >
                  로드맵 만들기 <span aria-hidden="true">→</span>
                </Link>
              </>
            ) : (
              <p className="empty-result">과목 기록을 제출하면 현재 이수와 예정 과목을 포함한 결과를 비교할 수 있습니다.</p>
            )}
          </div>
          <p className="result-note">학생 입력 기준 · 학교 이수 승인 여부 미확인</p>
        </section>
      </div>
      <details className="panel sources-panel">
        <summary>적용 기준과 출처</summary>
        <div className="sources-content">
          <p>2026학년도 이수 신청 기준 · 확인일 {diagnosisModel.sourceCheckedOn}. 중급형 조건 1을 진단합니다.</p>
          <ul>
            {diagnosisSources.map(({ title, detail, url }) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noreferrer">{title} <span aria-hidden="true">↗</span></a>
                <span>{detail}</span>
              </li>
            ))}
          </ul>
        </div>
      </details>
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
