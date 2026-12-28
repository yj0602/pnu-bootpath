import { useEffect, useRef, useState } from "react";
import type { Detour, RoadmapCandidate, TimelineCourse } from "../../components/term-board";
import type { CancellationSimulation } from "../../lib/offering-simulation";
import type { RoadmapInput } from "../../lib/roadmap";

// Holds a simulated change apart from the plan. A draft made for older conditions is never shown.
export function useDetour(input: RoadmapInput | null, plan: RoadmapCandidate | null) {
  const request = useRef<AbortController | null>(null);
  const [draft, setDraft] = useState<{ source: RoadmapInput; planId: string; data: CancellationSimulation } | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => request.current?.abort(), []);

  const simulation = draft && draft.source === input && draft.planId === plan?.id ? draft.data : null;
  const options = simulation?.result.status === "found" ? simulation.result.candidates : [];
  const selected = options.find(({ id }) => id === selectedId) ?? options[0] ?? null;
  const detour: Detour | null = simulation && selected
    ? { plan: selected, affected: simulation.cancelled, cause: simulation.unavailable ? "schedule" : "cancelled" }
    : null;

  function close() {
    request.current?.abort();
    setDraft(null);
    setPending(false);
    setError("");
  }

  async function run(course: TimelineCourse, cause: Detour["cause"]) {
    if (!input || !plan) return;
    close();
    setSelectedId("");
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    try {
      const response = await fetch("/api/plan/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input, candidateId: plan.id, offeringId: course.id,
          unavailable: cause === "schedule" ? course.meeting : undefined,
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("변경 시뮬레이션 실패");
      const data: CancellationSimulation = await response.json();
      if (!controller.signal.aborted) setDraft({ source: input, planId: plan.id, data });
    } catch {
      if (!controller.signal.aborted) setError("우회로를 계산하지 못했습니다. 다시 시도하세요.");
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return { simulation, options, selected, detour, pending, error, run, close, select: setSelectedId };
}
