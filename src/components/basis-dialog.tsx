"use client";

import { useRef, type ReactNode } from "react";
import { diagnosisModel, diagnosisSources } from "../lib/diagnosis";
import { Button, Icon } from "./workspace-ui";

// Rules, assumptions, and sources live here so that each screen can stay short.
export function BasisDialog({ children }: { children?: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button variant="ghost" onClick={() => dialog.current?.showModal()}><Icon name="info" />기준·출처</Button>
      <dialog
        ref={dialog}
        className="sheet"
        aria-labelledby="basis-title"
        onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      >
        <div className="sheet-body">
          <div className="sheet-head">
            <h2 id="basis-title">기준과 출처</h2>
            <Button variant="icon" aria-label="기준과 출처 닫기" onClick={() => dialog.current?.close()}><Icon name="close" /></Button>
          </div>
          <dl className="facts">
            <div><dt>대상</dt><dd>{diagnosisModel.scope}</dd></div>
            <div><dt>이수 모델</dt><dd>{diagnosisModel.track} {diagnosisModel.name}</dd></div>
            <div><dt>적용 규정</dt><dd>{diagnosisModel.academicYear}학년도 · {diagnosisModel.sourceCheckedOn} 확인</dd></div>
            <div><dt>이수 승인</dt><dd>입력한 기록으로 계산한 결과예요. 공식 승인은 학교에서 확인하세요.</dd></div>
          </dl>
          {children}
          <h3>공식 자료</h3>
          <ul>{diagnosisSources.map(({ title, detail, url }) => (
            <li key={url}><a className="text-link" href={url} target="_blank" rel="noreferrer">{title} ↗</a><small>{detail}</small></li>
          ))}</ul>
        </div>
      </dialog>
    </>
  );
}
