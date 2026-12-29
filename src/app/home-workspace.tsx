"use client";

import { useEffect, useState } from "react";
import { CompletionTitle, JourneyLine } from "../components/journey-line";
import { courseTitle, TermBoard, type RoadmapCandidate } from "../components/term-board";
import { TrackList } from "../components/track-list";
import { Badge, Button, ButtonLink, Notice } from "../components/workspace-ui";
import { trackStyle } from "../lib/curriculum";
import { evaluateGoal, type CourseRecord } from "../lib/diagnosis";
import { readManualWorkspace } from "../lib/diagnosis-storage";
import { defaultGoal, goalName, type Goal } from "../lib/goal";
import { completionHint } from "../lib/journey";
import type { RoadmapResult } from "../lib/roadmap";
import { planningYear, roadmapTerms } from "../lib/roadmap-catalog";
import { readRecentRoadmap } from "../lib/roadmap-view";

export function HomeWorkspace() {
  const [records, setRecords] = useState<CourseRecord[] | null>(null);
  const [goal, setGoal] = useState<Goal>(defaultGoal);
  const [plan, setPlan] = useState<RoadmapCandidate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<"records" | "plan" | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function restore() {
      let loadedRecords = false;
      try {
        const saved = await readManualWorkspace();
        if (controller.signal.aborted) return;
        setRecords(saved.records);
        setGoal(saved.goal);
        loadedRecords = true;

        const recent = readRecentRoadmap(saved.records, saved.goal);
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

  const isNew = records?.length === 0 && !plan;
  const shownRecords = records ?? [];
  const completed = evaluateGoal(goal, shownRecords.filter(({ state }) => state === "completed")).satisfied;
  const nextCourse = plan?.terms.flatMap(({ id, courses }) => courses.map((course) => ({ term: id, course })))[0];

  return (
    <main id="main" className="page line-color" style={isNew ? undefined : trackStyle(goal.track)}>
      <section className="hero" aria-busy={loading}>
        <div><Badge tone="line">{isNew ? "7개 트랙 · 초급형부터 고급형까지" : goalName(goal)}</Badge></div>
        {loading && !records ? <>
          <span className="sr-only" role="status">내 기록을 불러오는 중</span>
          <span className="skeleton-line skeleton-line--head" aria-hidden="true" />
        </> : isNew ? <>
          <h1>부트캠프 이수 진단과 학기 계획</h1>
          <p className="hero-lead">이수한 과목을 고르면 남은 과목과 2027년 학기별 계획을 계산합니다.</p>
          <div className="hero-actions">
            <ButtonLink variant="primary" className="button--large" href="/progress">이수 진단 시작</ButtonLink>
            <ButtonLink className="button--large" href="/progress?mode=demo">예시로 시작</ButtonLink>
          </div>
        </> : !error || records ? <>
          <h1><CompletionTitle goal={goal} records={shownRecords} /></h1>
          <p className="hero-lead">{nextCourse && !completed
            ? <>다음은 {planningYear}년 {roadmapTerms[nextCourse.term]} <strong>{courseTitle(nextCourse.course.courseId)}</strong></>
            : completionHint(goal, shownRecords)}</p>
          <div className="hero-actions">
            {completed
              ? <a className="button button--primary button--large" href="https://ie.pusan.ac.kr/bbs/ie/182/1490596/artclView.do" target="_blank" rel="noreferrer">이수 신청 안내 ↗</a>
              : <ButtonLink variant="primary" className="button--large" href="/roadmap">{plan ? "로드맵 열기" : "학기 계획 세우기"}</ButtonLink>}
            <ButtonLink className="button--large" href="/progress">기록 고치기</ButtonLink>
          </div>
        </> : <h1>기록을 불러오지 못했습니다</h1>}
        {error && <Notice tone="danger" alert>
          {error === "records" ? "브라우저 저장소를 확인하세요." : "최근 로드맵을 불러오지 못했습니다."}
          <Button variant="ghost" onClick={retry}>다시 시도</Button>
        </Notice>}
      </section>

      {records && !isNew && <div className="home-line">
        <JourneyLine goal={goal} records={shownRecords} plan={completed ? null : plan} />
      </div>}

      {isNew && (
        <section className="home-section" aria-labelledby="home-tracks">
          <h2 id="home-tracks" className="section-title">트랙 선택</h2>
          <TrackList />
        </section>
      )}
      {plan && !isNew && !completed && (
        <section className="home-section" aria-labelledby="home-schedule">
          <div className="home-section-head">
            <h2 id="home-schedule" className="section-title">{planningYear}년 학기 일정</h2>
            <Badge>개설 확인 전</Badge>
          </div>
          <TermBoard plan={plan} />
        </section>
      )}
    </main>
  );
}
