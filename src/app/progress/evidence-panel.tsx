"use client";

import { useEffect, useRef, useState } from "react";
import { Badge, Button, Notice } from "../../components/workspace-ui";
import { diagnose, type DiagnosisInput } from "../../lib/diagnosis";
import { explainDiagnosis } from "../../lib/diagnosis-evidence";
import type { DiagnosisExplanation } from "../../lib/diagnosis-summary";

// The evidence comes from the rules and shows at once. Only the summary above it waits for the model.
export function EvidencePanel({ input }: { input: DiagnosisInput }) {
  const request = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [state, setState] = useState<"idle" | "loading" | "error" | DiagnosisExplanation["summary"]>("idle");
  const open = state !== "idle";
  useEffect(() => () => request.current?.abort(), []);
  // The button that was pressed is gone once the panel opens, and again on retry.
  useEffect(() => { if (open) heading.current?.focus(); }, [open]);

  async function explain() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setState("loading");
    heading.current?.focus();
    try {
      const response = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("설명 요청 실패");
      const { summary }: DiagnosisExplanation = await response.json();
      if (!controller.signal.aborted) setState(summary.length ? summary : "error");
    } catch {
      if (!controller.signal.aborted) setState("error");
    }
  }

  if (!open) return (
    <div className="evidence">
      <Button onClick={explain}>AI로 결과 설명</Button>
      <p className="small muted">목표 트랙, 요건 충족 여부, 남은 과목명이 Google Gemini로 전송됩니다.</p>
    </div>
  );

  const { facts } = explainDiagnosis(diagnose(input));
  return (
    <section className="evidence" aria-label="판정 근거">
      <div className="ai-summary" aria-busy={state === "loading"}>
        <div className="evidence-head"><h3 ref={heading} tabIndex={-1}>AI 설명</h3><Badge>Gemini 작성</Badge></div>
        <div aria-live="polite">
          {state === "loading" ? <><span className="sr-only">AI가 설명을 쓰는 중</span><span className="skeleton-line" /><span className="skeleton-line" /></>
            : state === "error" ? <Notice tone="danger">AI 설명을 받지 못했습니다. 판정과 아래 근거는 그대로 유효합니다.</Notice>
              : <p>{state.map(({ text, factIds }) => (
                <span key={text}>{text}{[...new Set(factIds)].map((id) => {
                  const index = facts.findIndex((fact) => fact.id === id);
                  return index < 0 ? null : <a key={id} className="cite" href={`#evidence-${id}`} aria-label={`근거 ${index + 1} ${facts[index].title}`}>{index + 1}</a>;
                })}{" "}</span>
              ))}</p>}
        </div>
        {state === "error" ? <Button onClick={explain}>다시 시도</Button>
          : <p className="small muted">판정은 이수 규칙으로 계산하고, AI는 설명만 작성합니다.</p>}
      </div>
      <h3>판정 근거</h3>
      <ol className="evidence-list">{facts.map(({ id, title, detail, source }) => (
        <li key={id} id={`evidence-${id}`}>
          <strong>{title}</strong>
          <p>{detail} <a className="text-link small" href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a></p>
        </li>
      ))}</ol>
    </section>
  );
}
