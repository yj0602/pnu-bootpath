"use client";

import { useEffect, useState } from "react";
import { CompletionTitle, JourneyLine } from "../components/journey-line";
import { courseTitle, TermBoard, type Detour, type RoadmapCandidate } from "../components/term-board";
import { Badge, Button, ButtonLink, Icon, Notice } from "../components/workspace-ui";
import { trackStyle } from "../lib/curriculum";
import { evaluateGoal, exampleRecords, type CourseRecord } from "../lib/diagnosis";
import { readManualWorkspace } from "../lib/diagnosis-storage";
import { defaultGoal, goalName, type Goal } from "../lib/goal";
import { completionHint } from "../lib/journey";
import type { RoadmapResult } from "../lib/roadmap";
import { planningYear, roadmapTerms } from "../lib/roadmap-catalog";
import { readRecentRoadmap } from "../lib/roadmap-view";

export function HomeWorkspace({ example }: {
  example: { plan: RoadmapCandidate; detour: Detour | null } | null;
}) {
  const [records, setRecords] = useState<CourseRecord[] | null>(null);
  const [savedGoal, setGoal] = useState<Goal>(defaultGoal);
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
  const shownRecords = isNew ? [...exampleRecords] : records ?? [];
  // The first visit shows the example, which follows its own goal.
  const goal = isNew ? defaultGoal : savedGoal;
  const completed = evaluateGoal(goal, (records ?? []).filter(({ state }) => state === "completed")).satisfied;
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
            <ButtonLink variant="primary" className="button--large" href="/progress">내 기록으로 시작</ButtonLink>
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

      {records && <div className="home-line">
        {isNew && <p className="tagged"><Badge>예시</Badge><span className="small muted">{goalName(goal)}</span></p>}
        <JourneyLine goal={goal} records={shownRecords} plan={isNew ? example?.plan : completed ? null : plan} />
      </div>}

      {isNew && example?.detour && (
        <section className="home-section" aria-labelledby="home-detour">
          <div className="home-section-head">
            <h2 id="home-detour" className="headline">시간이 겹칠 때의 대체 계획</h2>
            <ButtonLink href="/roadmap?mode=demo">직접 해보기 <Icon name="arrow" /></ButtonLink>
          </div>
          <p className="tagged"><Badge>예시 시간표</Badge></p>
          <TermBoard plan={example.plan} detour={example.detour} />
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
