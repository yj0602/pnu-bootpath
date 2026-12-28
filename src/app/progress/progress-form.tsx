"use client";

import { useEffect, useRef, useState } from "react";
import { CompletionTitle, completionHint, JourneyLine } from "../../components/journey-line";
import { Badge, ButtonLink, Icon, Notice, Segmented, SkeletonRows } from "../../components/workspace-ui";
import { diagnose, diagnosisCourses, diagnosisModel, type CourseRecord, type DiagnosisInput } from "../../lib/diagnosis";
import { readManualRecords, saveManualRecords, saveRoadmapDraft } from "../../lib/diagnosis-storage";
import { EvidencePanel } from "./evidence-panel";

const yearOptions = Array.from({ length: diagnosisModel.academicYear - 1999 }, (_, index) => diagnosisModel.academicYear - index);

const stateOptions = [
  { value: "none", label: "안 들음" },
  { value: "planned", label: "예정" },
  { value: "in_progress", label: "듣는 중" },
  { value: "completed", label: "완료" },
] as const satisfies readonly { value: CourseRecord["state"] | "none"; label: string }[];

export function ProgressForm({ mode, initialRecords }: { mode: DiagnosisInput["mode"]; initialRecords: CourseRecord[] }) {
  const [records, setRecords] = useState(initialRecords);
  const [loading, setLoading] = useState(mode === "manual");
  const [storage, setStorage] = useState<"idle" | "saved" | "failed" | "unavailable">("idle");
  const saves = useRef<Promise<void>>(Promise.resolve());
  const latestSave = useRef(0);

  useEffect(() => {
    if (mode !== "manual") return;
    let active = true;
    readManualRecords().then((saved) => {
      if (active) setRecords(saved);
    }).catch(() => {
      if (active) setStorage("unavailable");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [mode]);

  function changeRecords(next: CourseRecord[]) {
    setRecords(next);
    // An unreadable store is left untouched so that existing records are not overwritten.
    if (mode !== "manual" || storage === "unavailable") return;
    const order = ++latestSave.current;
    saves.current = saves.current
      .then(() => saveManualRecords(next))
      .then(() => "saved" as const, () => "failed" as const)
      .then((outcome) => { if (order === latestSave.current) setStorage(outcome); });
  }

  function setCourse(courseId: CourseRecord["courseId"], state: CourseRecord["state"] | "none", year?: number) {
    const existing = records.find((record) => record.courseId === courseId);
    const others = records.filter((record) => record.courseId !== courseId);
    if (state === "none") return changeRecords(others);
    const academicYear = state === "completed"
      ? year ?? existing?.academicYear ?? diagnosisModel.academicYear
      : diagnosisModel.academicYear;
    changeRecords([...others, { courseId, state, academicYear }]);
  }

  if (loading) return <>
    <span className="sr-only" role="status">저장된 과목 기록을 불러오는 중</span>
    <span className="skeleton-line skeleton-line--head" aria-hidden="true" />
    <div className="loading-body"><SkeletonRows count={5} /></div>
  </>;

  const { current } = diagnose({ mode, records });
  const checks = [
    { label: `인정 과목 ${diagnosisModel.requiredCourseCount}개`, met: current.courseCountMet, value: `${current.courseCount}/${diagnosisModel.requiredCourseCount}` },
    { label: "AI 스프린트 PBL", met: current.mandatoryCourseMet, value: current.mandatoryCourseMet ? "완료" : "필요" },
    { label: `${diagnosisModel.academicYear}년 이후 수강 ${diagnosisModel.minimumRecentCourses}개`, met: current.recentCourseCountMet, value: `${Math.min(current.recentCount, diagnosisModel.minimumRecentCourses)}/${diagnosisModel.minimumRecentCourses}` },
  ];

  return (
    <>
      <section aria-label="진단 결과">
        <div className="progress-headline" aria-live="polite">
          <div>
            <h2 className="headline"><CompletionTitle records={records} /></h2>
            <p className="hero-lead">{completionHint(records)}</p>
          </div>
          {!current.satisfied && <ButtonLink
            variant="primary"
            className="button--large"
            href={mode === "demo" ? "/roadmap?mode=demo&source=diagnosis" : "/roadmap?source=diagnosis"}
            onClick={() => saveRoadmapDraft(mode, records)}
          >로드맵 만들기 <Icon name="arrow" /></ButtonLink>}
        </div>
        <div className="progress-line"><JourneyLine records={records} /></div>
      </section>

      <section className="courses" aria-labelledby="records-title">
        <div className="courses-head">
          <h2 id="records-title" className="section-title">어떤 과목을 들었나요?</h2>
          <p role="status" className="small muted">{storage === "saved" && "이 브라우저에 저장됨"}</p>
        </div>
        {storage === "unavailable" && <Notice tone="danger" alert>저장된 기록을 불러오지 못했어요. 지금 고른 내용은 저장되지 않아요.</Notice>}
        {storage === "failed" && <Notice tone="danger" alert>기록을 저장하지 못했어요. 이 화면에서는 계속 쓸 수 있어요.</Notice>}
        <ul className="course-list">
          {diagnosisCourses.map(({ id, name, detail }) => {
            const record = records.find(({ courseId }) => courseId === id);
            const required = id === diagnosisModel.requiredCourseId;
            return (
              <li key={id} data-state={record?.state}>
                <div className="course-name"><strong>{name}</strong>{required && <Badge tone="line">필수</Badge>}<small>{detail}</small></div>
                {record?.state === "completed" && !required && (
                  <select className="control numbers" aria-label={`${name} 수강 학년도`} value={record.academicYear} onChange={(event) => setCourse(id, "completed", Number(event.currentTarget.value))}>
                    {yearOptions.map((year) => <option key={year} value={year}>{year}년</option>)}
                  </select>
                )}
                <Segmented legend={`${name} 상태`} name={id} value={record?.state ?? "none"} options={stateOptions} onChange={(state) => setCourse(id, state)} />
              </li>
            );
          })}
        </ul>
      </section>

      <section className="requirements" aria-labelledby="requirements-title">
        <h2 id="requirements-title" className="section-title">이수 요건</h2>
        <ul className="checks">
          {checks.map(({ label, met, value }) => (
            <li key={label} data-met={met}>
              <span className="check-mark" aria-hidden="true">{met && <Icon name="check" />}</span>
              <span>{label}</span>
              <strong className="numbers">{value}<span className="sr-only">{met ? " 충족" : " 미충족"}</span></strong>
            </li>
          ))}
        </ul>
        <EvidencePanel key={JSON.stringify(records)} input={{ mode, records }} />
      </section>
    </>
  );
}
