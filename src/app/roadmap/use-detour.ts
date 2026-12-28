import { useEffect, useRef, useState } from "react";
import type { Detour, RoadmapCandidate, TimelineCourse } from "../../components/term-board";
import type { CancellationSimulation } from "../../lib/offering-simulation";
import type { RequestPreview } from "../../lib/plan-request";
import type { RoadmapInput } from "../../lib/roadmap";

export type PlanPreview = CancellationSimulation | RequestPreview;

const requestErrors: Record<string, string> = {
  invalid: "200자 이내로 쓰고, 학번·전화번호·이메일은 지우세요.",
  unavailable: "AI 응답을 받지 못했습니다. 다시 시도하거나 위 조건에서 직접 바꾸세요.",
  no_condition: "바꿀 조건을 찾지 못했습니다. 시간, 학기, 학점, 제외할 과목 중 하나를 쓰세요.",
  conflicting: "함께 적용할 수 없는 조건입니다. 시작 학기와 목표 학기의 순서를 확인하세요.",
};

// Holds a simulated change apart from the plan. A draft made for older conditions is never shown.
export function useDetour(input: RoadmapInput | null, plan: RoadmapCandidate | null) {
  const request = useRef<AbortController | null>(null);
  const [draft, setDraft] = useState<{ source: RoadmapInput; planId?: string; data: PlanPreview } | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => request.current?.abort(), []);

  const simulation = draft && draft.source === input && draft.planId === plan?.id ? draft.data : null;
  const options = simulation?.result.status === "found" ? simulation.result.candidates : [];
  const selected = options.find(({ id }) => id === selectedId) ?? options[0] ?? null;
  const detour: Detour | null = !simulation || !selected ? null
    : "request" in simulation ? { plan: selected, affected: firstRemoved(simulation.baseline, selected), cause: "request" }
      : { plan: selected, affected: simulation.cancelled, cause: simulation.unavailable ? "schedule" : "cancelled" };

  function close() {
    request.current?.abort();
    setDraft(null);
    setPending(false);
    setError("");
  }

  async function load(path: string, body: object, failure: (reason?: string) => string) {
    if (!input) return;
    close();
    setSelectedId("");
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input, candidateId: plan?.id, ...body }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (response.ok) setDraft({ source: input, planId: plan?.id, data });
      else setError(failure(data.reason));
    } catch {
      if (!controller.signal.aborted) setError(failure());
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  function run(course: TimelineCourse, cause: "cancelled" | "schedule") {
    return load("/api/plan/simulate", { offeringId: course.id, unavailable: cause === "schedule" ? course.meeting : undefined },
      () => "우회로를 계산하지 못했습니다. 다시 시도하세요.");
  }

  function ask(text: string) {
    return load("/api/plan/request", { text }, (reason = "unavailable") => requestErrors[reason] ?? requestErrors.unavailable);
  }

  return { simulation, options, selected, detour, pending, error, run, ask, close, select: setSelectedId };
}

function firstRemoved(before: RoadmapCandidate | null, after: RoadmapCandidate) {
  const kept = new Set(after.terms.flatMap(({ courses }) => courses.map(({ id }) => id)));
  return before?.terms.flatMap(({ courses }) => courses).find(({ id }) => !kept.has(id));
}
