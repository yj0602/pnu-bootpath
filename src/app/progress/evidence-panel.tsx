"use client";

import { useEffect, useRef, useState } from "react";
import { Badge, Button, Notice, SkeletonRows } from "../../components/workspace-ui";
import type { DiagnosisInput } from "../../lib/diagnosis";
import type { DiagnosisExplanation } from "../../lib/diagnosis-evidence";

export function EvidencePanel({ input }: { input: DiagnosisInput }) {
  const request = useRef<AbortController | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error" | DiagnosisExplanation>("idle");
  useEffect(() => () => request.current?.abort(), []);

  async function explain() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setState("loading");
    try {
      const response = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("설명 요청 실패");
      const explanation: DiagnosisExplanation = await response.json();
      if (!controller.signal.aborted) setState(explanation);
    } catch {
      if (!controller.signal.aborted) setState("error");
    }
  }

  return (
    <section className="evidence-panel" aria-label="공식 근거로 보는 진단" aria-busy={state === "loading"}>
      {typeof state === "string" ? <>
        <Button disabled={state === "loading"} onClick={explain}>{state === "error" ? "근거 다시 불러오기" : "진단 근거 설명 보기"}</Button>
        {state === "loading" && <><p className="async-caption" role="status">공식 근거를 확인하는 중</p><SkeletonRows count={2} /></>}
        {state === "error" && <Notice tone="danger" alert>설명을 불러오지 못했습니다. 아래 적용 기준과 출처에서 원문을 확인할 수 있습니다.</Notice>}
      </> : <div aria-live="polite">
        <div className="section-heading"><h3>공식 근거로 보는 진단</h3><Badge tone="info">{state.mode === "gemini" ? "AI 근거 정렬" : "기본 설명"}</Badge></div>
        <dl className="evidence-list">{state.facts.map(({ id, title, detail, source }) => (
          <div key={id}><dt>{title}</dt><dd>{detail} <a className="text-link" href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a></dd></div>
        ))}</dl>
      </div>}
    </section>
  );
}
