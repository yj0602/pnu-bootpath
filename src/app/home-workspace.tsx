"use client";

import { useEffect, useState } from "react";
import { RecordList } from "../components/record-list";
import { TermBoard, TermBoardSkeleton, type RoadmapCandidate } from "../components/term-board";
import { Badge, Button, ButtonLink, EmptyState, Icon, Notice, PageHeading, SkeletonRows } from "../components/workspace-ui";
import { diagnose, diagnosisModel, exampleRecords, type CourseRecord } from "../lib/diagnosis";
import { readManualRecords } from "../lib/diagnosis-storage";
import type { RoadmapResult } from "../lib/roadmap";
import { planningYear, roadmapTerms, termIds } from "../lib/roadmap-catalog";
import { readRecentRoadmap } from "../lib/roadmap-view";

const emptyTerms = termIds.map((id) => ({ id, credits: 0, courses: [] }));

export function HomeWorkspace({ examplePlan }: { examplePlan: RoadmapCandidate | null }) {
  const [records, setRecords] = useState<CourseRecord[] | null>(null);
  const [plan, setPlan] = useState<RoadmapCandidate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<"records" | "plan" | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function restore() {
      let loadedRecords = false;
      try {
        const saved = await readManualRecords();
        if (controller.signal.aborted) return;
        setRecords(saved);
        loadedRecords = true;

        const recent = readRecentRoadmap(saved);
        if (!recent) return;
        const response = await fetch(`/api/plan?candidate=${encodeURIComponent(recent.candidateId)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(recent.input),
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (!response.ok) {
          setError("plan");
          return;
        }
        const result: RoadmapResult = await response.json();
        if (controller.signal.aborted) return;
        if (result.status === "found") {
          setPlan(result.candidates.find(({ id }) => id === recent.candidateId) ?? result.candidates[0]);
        }
      } catch {
        if (!controller.signal.aborted) setError(loadedRecords ? "plan" : "records");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void restore();
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setError(null);
    setLoading(true);
    setAttempt((previous) => previous + 1);
  }

  const showExample = records?.length === 0 && !plan;
  const displayPlan = showExample ? examplePlan : plan;
  const displayedRecords = showExample ? [...exampleRecords] : records ?? [];
  const current = diagnose({ mode: showExample ? "demo" : "manual", records: displayedRecords }).current;

  return (
    <main id="main" className="workspace home-workspace">
      <PageHeading title="내 계획" subtitle={`${diagnosisModel.track} · ${diagnosisModel.name}`} actions={
        <>
          <ButtonLink variant="primary" href={records?.length || plan ? "/roadmap" : "/progress"}>
            <Icon name={records?.length || plan ? "calendar" : "progress"} />
            {records?.length || plan ? "로드맵 열기" : "내 기록으로 시작"}
          </ButtonLink>
          {showExample && <ButtonLink href="/progress?mode=demo">예시로 시작 <Icon name="arrow" /></ButtonLink>}
        </>
      } />
      <div className="home-context">
        <span><Icon name="calendar" />{planningYear}학년도</span>
        <span>{diagnosisModel.scope}</span>
      </div>
      <div className="home-grid">
        <section className="home-schedule" aria-labelledby="home-schedule" aria-busy={loading}>
          <div className="section-heading">
            <div><h2 id="home-schedule">학기 일정</h2>{displayPlan && <p>예상 완료 · {planningYear}학년도 {roadmapTerms[displayPlan.completionTerm]}</p>}</div>
            {showExample ? <Badge tone="info">예시 계획</Badge> : plan && <Badge tone="warning">조건부 계획</Badge>}
          </div>
          {error && <Notice tone="danger" alert>
            {error === "records" ? "브라우저의 이수 기록을 불러오지 못했습니다." : "최근 로드맵을 불러오지 못했습니다."}{" "}
            <Button variant="ghost" onClick={retry}>다시 시도</Button>
          </Notice>}
          {loading && !displayPlan ? (
            <><span className="sr-only" role="status">학기 일정을 불러오는 중</span><TermBoardSkeleton /></>
          ) : (
            <TermBoard terms={displayPlan?.terms ?? emptyTerms} emptyLabel={displayPlan ? undefined : "배치된 과목 없음"} />
          )}
        </section>
        <aside className="inspector home-inspector">
          <section aria-labelledby="home-progress" aria-busy={loading}>
            <h2 id="home-progress">이수 현황</h2>
            {loading && !records ? <SkeletonRows count={3} /> : (
              <>
                {showExample && <Badge tone="info">예시 기록</Badge>}
                {displayedRecords.length > 0 ? (
                  <div className="home-progress-meter">
                    <div className="metric numbers"><strong>{current.courseCount}<small> / {diagnosisModel.requiredCourseCount}과목</small></strong><span>현재 인정 과목</span></div>
                    <progress aria-label="현재 인정 과목 수" value={current.courseCount} max={diagnosisModel.requiredCourseCount} />
                  </div>
                ) : <p className="muted">등록된 이수 기록이 없습니다.</p>}
                <dl className="reference-rows">
                  <div><dt>필수 과목</dt><dd>{current.mandatoryCourseMet ? "AI 스프린트 PBL 이수" : "AI 스프린트 PBL"}</dd></div>
                  <div><dt>적용 기준</dt><dd>{diagnosisModel.academicYear}학년도</dd></div>
                </dl>
              </>
            )}
          </section>
          <section aria-labelledby="home-next">
            <h2 id="home-next">다음 행동</h2>
            <p className="muted">{!records?.length
              ? "수강 기록을 입력해 현재 충족한 요건과 앞으로 필요한 과목을 확인하세요."
              : current.satisfied
                ? "공식 공지에서 이수 신청 기간과 구비 자료를 확인하세요."
                : "목표 학기와 학점 한도를 정해 남은 과목의 수강 계획을 확인하세요."}</p>
            {current.satisfied && !showExample && <a className="text-link home-next-link" href="https://ie.pusan.ac.kr/bbs/ie/182/1490596/artclView.do" target="_blank" rel="noreferrer">이수 신청 안내 ↗</a>}
          </section>
        </aside>
        <section className="home-record-section" aria-labelledby="home-records" aria-busy={loading}>
          <div className="section-heading">
            <div><h2 id="home-records">{showExample ? "예시 수강 기록" : "수강 기록"}</h2></div>
            {!showExample && <ButtonLink variant="ghost" href="/progress">이수 기록 확인 <Icon name="arrow" /></ButtonLink>}
          </div>
          {loading && !records ? <SkeletonRows /> : displayedRecords.length
            ? <RecordList records={displayedRecords} showYear />
            : <EmptyState>이수 진단에서 수강 기록을 등록하면 여기에 표시됩니다.</EmptyState>}
        </section>
      </div>
    </main>
  );
}
