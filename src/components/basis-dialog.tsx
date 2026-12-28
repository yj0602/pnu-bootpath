"use client";

import { useRef, type ReactNode } from "react";
import { sources } from "../lib/curriculum";
import { completionRule } from "../lib/diagnosis";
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
            <div><dt>대상</dt><dd>전공 트랙은 정보컴퓨터공학부·인공지능전공, 산업 AI는 산업공학과, 융합 AI는 모든 전공</dd></div>
            <div><dt>적용 규정</dt><dd>{completionRule.academicYear}학년도 · {completionRule.sourceCheckedOn} 확인</dd></div>
            <div><dt>수강 연도</dt><dd>이수에 쓰는 과목의 절반 이상을 2026년 이후에 들어야 해요. 몰입형 1과목은 3과목으로 계산해요.</dd></div>
            <div><dt>트랙</dt><dd>서로 다른 트랙의 과목은 합칠 수 없어요. 공통 과목은 괜찮아요.</dd></div>
            <div><dt>확인 필요</dt><dd>전공·산업 트랙에서 중급 몰입형을 인정하는지 자료에 없어서 중급형 2, 고급형 1·4는 계산하지 않아요.</dd></div>
            <div><dt>이수 승인</dt><dd>입력한 기록으로 계산한 결과예요. 공식 승인은 학교에서 확인하세요.</dd></div>
          </dl>
          {children}
          <h3>공식 자료</h3>
          <ul>{Object.values(sources).map(({ title, detail, url }) => (
            <li key={url}><a className="text-link" href={url} target="_blank" rel="noreferrer">{title} ↗</a><small>{detail}</small></li>
          ))}</ul>
        </div>
      </dialog>
    </>
  );
}
