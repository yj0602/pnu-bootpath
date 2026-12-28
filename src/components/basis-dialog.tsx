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
            <div><dt>수강 연도</dt><dd>이수에 쓰는 과목의 절반 이상을 2026년 이후에 수강. 몰입형 1과목은 3과목으로 계산</dd></div>
            <div><dt>트랙</dt><dd>선택한 트랙의 인정 과목만 계산. 공통 과목은 여러 트랙에서 인정</dd></div>
            <div><dt>중급 몰입형</dt><dd>딥러닝 PBL은 학교 이수 가이드에서 모든 트랙의 인정 과목. 코어 AI 5개 트랙에는 개설되지 않는다는 안내에 따라 새 계획에서 제외</dd></div>
            <div><dt>확인 필요</dt><dd><ul>
              <li>공식 이수체계도에는 딥러닝 PBL이 융합 AI에만 표시됨</li>
              <li>학교 이수 가이드에만 있는 조건: 클라우드 AI 중급형 1의 컴퓨터알고리즘 필수, XR 초급형의 AI프로그래밍 필수, 고급형 5의 PBL은 고급 교과형에서만 인정</li>
            </ul></dd></div>
            <div><dt>이수 승인</dt><dd>입력한 기록으로 계산한 결과이며 공식 승인이 아님</dd></div>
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
