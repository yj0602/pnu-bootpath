"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CourseId } from "../lib/curriculum";
import { completionRule, type CourseRecord } from "../lib/diagnosis";
import type { Goal } from "../lib/goal";
import { completionHint } from "../lib/journey";
import { buildReport } from "../lib/report";
import { CompletionTitle } from "./journey-line";
import type { RoadmapCandidate } from "./term-board";
import { Button, Icon } from "./workspace-ui";

type ReportProps = { example: boolean; goal: Goal; records: readonly CourseRecord[]; plan?: RoadmapCandidate | null; irreplaceable?: readonly CourseId[] };

export function ReportButton({ disabled, ...report }: ReportProps & { disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button disabled={disabled} onClick={() => setOpen(true)}>상담용 요약</Button>
      {/* Outside the app shell, so that printing can leave the shell out. */}
      {open && createPortal(<Report {...report} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function Report({ example, goal, records, plan, irreplaceable, onClose }: ReportProps & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const report = buildReport(goal, records, plan, irreplaceable);
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);

  return (
    <dialog
      ref={dialog}
      className="sheet report"
      aria-labelledby="report-title"
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
    >
      <div className="sheet-body">
        <div className="report-actions">
          <Button variant="primary" onClick={() => window.print()}>인쇄·PDF 저장</Button>
          <Button variant="icon" aria-label="상담용 요약 닫기" onClick={() => dialog.current?.close()}><Icon name="close" /></Button>
        </div>
        <header>
          <p className="small muted">부트캠프 이수 상담 요약 · {new Date().toLocaleDateString("ko-KR")}{example && " · 예시 기록"}</p>
          <h2 id="report-title">{report.title}</h2>
          <p className="report-status"><strong><CompletionTitle goal={report.goal} records={records} /></strong> {completionHint(report.goal, records)}</p>
        </header>
        <section>
          <h3>이수 요건</h3>
          <table><tbody>{report.checks.map(({ id, label, met, value }) => (
            <tr key={id}><th scope="row">{label}</th><td>{value}</td><td>{met ? "충족" : "미충족"}</td></tr>
          ))}</tbody></table>
        </section>
        <section>
          <h3>과목 기록</h3>
          {report.records.length ? <table><tbody>{report.records.map(({ name, state, counted }) => (
            <tr key={name}><th scope="row">{name}</th><td>{state}</td><td>{counted}</td></tr>
          ))}</tbody></table> : <p>입력한 기록이 없습니다.</p>}
        </section>
        {(report.terms.length > 0 || report.open.length > 0) && <section>
          <h3>{report.completion ? `학기 계획 · ${report.completion} 이수 예상` : "남은 과목"}</h3>
          {report.terms.length > 0 ? <table><tbody>{report.terms.map(({ name, courses }) => (
            <tr key={name}><th scope="row">{name}</th><td colSpan={2}>{courses.join(", ")}</td></tr>
          ))}</tbody></table> : <p>{report.open.join(", ")}</p>}
        </section>}
        <section>
          <h3>상담에서 확인할 내용</h3>
          <ul className="report-topics">{report.topics.map((topic) => <li key={topic}>{topic}</li>)}</ul>
          <div className="report-memo">메모</div>
        </section>
        <p className="small muted">PNU BootPath가 {completionRule.academicYear}학년도 기준으로 계산한 결과이며 공식 이수 승인이 아닙니다.{example && " 학기 계획의 개설 학기와 시간은 시연용 예시입니다."}</p>
      </div>
    </dialog>
  );
}
