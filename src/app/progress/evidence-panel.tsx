"use client";

import { useEffect, useRef, useState } from "react";
import { Badge, Button, Notice } from "../../components/workspace-ui";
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

  if (typeof state === "string") return (
    <div className="evidence" aria-busy={state === "loading"}>
      <Button disabled={state === "loading"} onClick={explain}>
        {state === "loading" ? "근거를 찾는 중" : state === "error" ? "근거 다시 보기" : "판정 근거 보기"}
      </Button>
      {state === "loading" && <span className="sr-only" role="status">공식 근거를 확인하는 중</span>}
      {state === "error" && <Notice tone="danger" alert>근거를 불러오지 못했습니다. 원문은 위의 ‘기준·출처’에 있습니다.</Notice>}
    </div>
  );

  return (
    <section className="evidence" aria-label="판정 근거" aria-live="polite">
      <div className="evidence-head"><h3>판정 근거</h3><Badge>{state.mode === "gemini" ? "AI가 순서 정리" : "기본 설명"}</Badge></div>
      <dl className="facts">{state.facts.map(({ id, title, detail, source }) => (
        <div key={id}><dt>{title}</dt><dd>{detail} <a className="text-link small" href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a></dd></div>
      ))}</dl>
    </section>
  );
}
