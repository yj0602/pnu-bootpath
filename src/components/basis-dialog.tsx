"use client";

import { useRef, type ReactNode } from "react";
import { sources } from "../lib/curriculum";
import { completionRule } from "../lib/diagnosis";
import { glossary } from "../lib/glossary";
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
            <div><dt>대상</dt><dd>전공 트랙은 정보컴퓨터공학부·인공지능전공, 산업 AI는 산업공학과, 융합 AI는 모든 전공이 대상입니다.</dd></div>
            <div><dt>적용 규정</dt><dd>{completionRule.academicYear}학년도 · {completionRule.sourceCheckedOn} 확인</dd></div>
            <div><dt>수강 연도</dt><dd>이수에 쓰는 과목의 절반 이상을 2026년 이후에 수강해야 합니다. 몰입형 1과목은 3과목으로 계산합니다.</dd></div>
            <div><dt>트랙</dt><dd>선택한 트랙의 인정 과목만 계산합니다. 공통 과목은 여러 트랙에서 인정됩니다.</dd></div>
            <div><dt>중급 몰입형</dt><dd>딥러닝 PBL은 모든 트랙에서 인정됩니다. 2026년 운영이 종료되어 전공·산업 트랙의 새 계획에서는 제외합니다.</dd></div>
            <div><dt>필수 과목</dt><dd>중급형 1은 AI 스프린트 PBL이 필수이며, 클라우드 AI는 컴퓨터알고리즘도 필수입니다. XR·공간컴퓨팅 초급형은 AI프로그래밍, 고급형 5는 고급 교과형 PBL 1과목이 필수입니다. 학교 이수 가이드를 따릅니다.</dd></div>
            <div><dt>이수 승인</dt><dd>입력한 기록으로 계산한 결과이며 공식 승인이 아닙니다.</dd></div>
          </dl>
          {children}
          <h3>용어</h3>
          <dl className="facts">{Object.values(glossary).map(({ name, text }) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl>
          <h3>공식 자료</h3>
          <ul>{Object.values(sources).map(({ title, detail, url }) => (
            <li key={url}><a className="text-link" href={url} target="_blank" rel="noreferrer">{title} ↗</a><small>{detail}</small></li>
          ))}</ul>
        </div>
      </dialog>
    </>
  );
}
