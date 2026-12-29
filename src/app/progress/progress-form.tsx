"use client";

import { useEffect, useRef, useState } from "react";
import { GoalPicker } from "../../components/goal-picker";
import { CompletionTitle, JourneyLine } from "../../components/journey-line";
import { ReportButton } from "../../components/report";
import { Term } from "../../components/term";
import { Badge, Button, ButtonLink, Icon, Notice, Segmented, SkeletonRows } from "../../components/workspace-ui";
import { mergeRecords } from "../../lib/course-paste";
import { groupIds, groups } from "../../lib/completion-models";
import { courses, trackCourseIds, trackStyle, tracks, type CourseId } from "../../lib/curriculum";
import { completionRule, diagnose, planningYear, type CourseRecord, type DiagnosisInput } from "../../lib/diagnosis";
import { readManualWorkspace, saveManualGoal, saveManualWorkspace, saveRoadmapDraft } from "../../lib/diagnosis-storage";
import { defaultGoal, goalModels, requiredCourseIds, type Goal } from "../../lib/goal";
import { completionHint } from "../../lib/journey";
import { EvidencePanel } from "./evidence-panel";
import { PasteCourses } from "./paste-courses";
import { RouteChoices } from "./route-choices";

const { academicYear: ruleYear } = completionRule;
const yearOptions = Array.from({ length: ruleYear - 1999 }, (_, index) => ruleYear - index);

const stateOptions = [
  { value: "none", label: "안 들음" },
  { value: "planned", label: "예정" },
  { value: "in_progress", label: "듣는 중" },
  { value: "completed", label: "완료" },
] as const satisfies readonly { value: CourseRecord["state"] | "none"; label: string }[];

// The course type in a requirement opens its definition.
function CheckLabel({ id, label }: { id: string; label: string }) {
  if (id === "pbl") return <Term id="pbl">{label}</Term>;
  const group = groupIds.find((groupId) => groupId === id);
  if (!group) return label;
  return <><Term id={group.endsWith("Intensive") ? "intensive" : "course"}>{groups[group]}</Term>{label.slice(groups[group].length)}</>;
}

export function ProgressForm({ mode, requestedGoal, initialRecords }: {
  mode: DiagnosisInput["mode"];
  requestedGoal: Goal | null;
  initialRecords: CourseRecord[];
}) {
  const [records, setRecords] = useState(initialRecords);
  const [goal, setGoal] = useState(requestedGoal ?? defaultGoal);
  // The records from before a change of many courses at once, kept until the next change.
  const [undo, setUndo] = useState<{ records: CourseRecord[]; note: string } | null>(null);
  const [loading, setLoading] = useState(mode === "manual");
  const [storage, setStorage] = useState<"idle" | "saved" | "failed" | "unavailable">("idle");
  const saves = useRef<Promise<void>>(Promise.resolve());
  const latestSave = useRef(0);

  useEffect(() => {
    if (mode !== "manual") return;
    let active = true;
    readManualWorkspace().then((saved) => {
      if (!active) return;
      setRecords(saved.records);
      if (!requestedGoal) return setGoal(saved.goal);
      // Opening a track link chooses that goal, so the other screens should follow it.
      saves.current = saves.current.then(() => saveManualGoal(requestedGoal)).catch(() => undefined);
    }).catch(() => {
      if (active) setStorage("unavailable");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [mode, requestedGoal]);

  function save(nextGoal: Goal, nextRecords: CourseRecord[]) {
    // An unreadable store is left untouched so that existing records are not overwritten.
    if (mode !== "manual" || storage === "unavailable") return;
    const order = ++latestSave.current;
    saves.current = saves.current
      .then(() => saveManualWorkspace({ goal: nextGoal, records: nextRecords }))
      .then(() => "saved" as const, () => "failed" as const)
      .then((outcome) => { if (order === latestSave.current) setStorage(outcome); });
  }

  function changeRecords(next: CourseRecord[], undoNote?: string) {
    setRecords(next);
    setUndo(undoNote ? { records, note: undoNote } : null);
    save(goal, next);
  }

  function changeGoal(next: Goal) {
    setGoal(next);
    save(next, records);
    // The link that opened this page must not undo the choice after a reload.
    if (requestedGoal) window.history.replaceState(null, "", mode === "demo" ? "/progress?mode=demo" : "/progress");
  }

  function setCourse(courseId: CourseId, state: CourseRecord["state"] | "none", year?: number) {
    const existing = records.find((record) => record.courseId === courseId);
    const others = records.filter((record) => record.courseId !== courseId);
    if (state === "none") return changeRecords(others);
    const academicYear = state === "planned" ? planningYear
      : state === "in_progress" ? ruleYear
        : year ?? Math.min(existing?.academicYear ?? ruleYear, ruleYear);
    changeRecords([...others, { courseId, state, academicYear }]);
  }

  if (loading) return <>
    <span className="sr-only" role="status">저장된 과목 기록을 불러오는 중</span>
    <span className="skeleton-line skeleton-line--head" aria-hidden="true" />
    <div className="loading-body"><SkeletonRows count={5} /></div>
  </>;

  const { current } = diagnose({ mode, goal, records });
  const models = goalModels(goal);
  const openModels = models.filter(({ id }) => current.routes.some(({ closed, modelId }) => modelId === id && !closed));
  const isRequired = (id: CourseId) => openModels.length > 0 && openModels.every((model) => requiredCourseIds(goal.track, model).includes(id));
  const courseGroups = groupIds.filter((group) => models.some(({ counts }) => counts[group]));

  return (
    <div className="line-color" style={trackStyle(goal.track)}>
      <GoalPicker goal={goal} records={records} onChange={changeGoal} />
      <section aria-label="진단 결과">
        <div className="progress-headline" aria-live="polite">
          <div>
            <h2 className="headline"><CompletionTitle goal={goal} records={records} /></h2>
            <p className="hero-lead">{completionHint(goal, records)}</p>
          </div>
          <div className="progress-actions">
          <ReportButton example={mode === "demo"} goal={goal} records={records} />
          {!current.satisfied && <ButtonLink
            variant="primary"
            className="button--large"
            href={mode === "demo" ? "/roadmap?mode=demo&source=diagnosis" : "/roadmap?source=diagnosis"}
            onClick={() => saveRoadmapDraft(mode, goal, records)}
          >로드맵 만들기 <Icon name="arrow" /></ButtonLink>}
          </div>
        </div>
        <div className="progress-line"><JourneyLine goal={goal} records={records} /></div>
      </section>

      <RouteChoices goal={goal} records={records} onChange={changeGoal} />

      <section className="requirements" aria-labelledby="requirements-title">
        <h2 id="requirements-title" className="section-title">이수 요건</h2>
        <ul className="checks">
          {current.best.checks.map(({ id, label, met, value }) => (
            <li key={id} data-met={met}>
              <span className="check-mark" aria-hidden="true">{met && <Icon name="check" />}</span>
              <span><CheckLabel id={id} label={label} /></span>
              <strong className="numbers">{value}<span className="sr-only">{met ? " 충족" : " 미충족"}</span></strong>
            </li>
          ))}
        </ul>
        <EvidencePanel key={JSON.stringify([goal, records])} input={{ mode, goal, records }} />
      </section>

      <section className="courses" aria-labelledby="records-title">
        <div className="courses-head">
          <h2 id="records-title" className="section-title">수강 과목</h2>
          <div className="courses-actions">
            <p role="status" className="small muted">{storage === "saved" && (undo?.note ?? "이 브라우저에 저장됨")}</p>
            {mode === "manual" && (
              <PasteCourses track={goal.track} years={yearOptions} onAdd={(added) => changeRecords(mergeRecords(records, added), `${added.length}과목을 반영했습니다.`)} />
            )}
            {/* One button for both, so that focus stays on it after the records are cleared. */}
            {mode === "manual" && (undo || records.length > 0) && (
              <Button variant="ghost" onClick={() => undo ? changeRecords(undo.records) : changeRecords([], "모든 트랙의 기록을 지웠습니다.")}>
                {undo ? "되돌리기" : "기록 지우기"}
              </Button>
            )}
          </div>
        </div>
        {storage === "unavailable" && <Notice tone="danger" alert>저장된 기록을 불러오지 못했습니다. 지금 고른 내용은 저장되지 않습니다.</Notice>}
        {storage === "failed" && <Notice tone="danger" alert>기록을 저장하지 못했습니다. 이 화면을 닫으면 사라집니다.</Notice>}
        {courseGroups.map((group) => (
          <div key={group} className="course-group">
            {courseGroups.length > 1 && <h3>{groups[group]}</h3>}
            <ul className="course-list">
              {trackCourseIds(goal.track, group).map((id) => {
                const { name } = courses[id];
                const record = records.find(({ courseId }) => courseId === id);
                return (
                  <li key={id} data-state={record?.state}>
                    <div className="course-name">
                      <strong>{name}</strong>
                      {isRequired(id) && <Badge tone="line">필수</Badge>}
                      <small>{tracks[goal.track].courses[group]?.[id]}</small>
                    </div>
                    {record?.state === "completed" && id !== "ai-sprint-pbl" && (
                      <select className="control numbers" aria-label={`${name} 수강 학년도`} value={record.academicYear} onChange={(event) => setCourse(id, "completed", Number(event.currentTarget.value))}>
                        {yearOptions.map((year) => <option key={year} value={year}>{year}년</option>)}
                      </select>
                    )}
                    <Segmented legend={`${name} 상태`} name={id} value={record?.state ?? "none"} options={stateOptions} onChange={(state) => setCourse(id, state)} />
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
