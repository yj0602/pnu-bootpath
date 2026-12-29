import { useEffect, useState } from "react";
import type { RoadmapCandidate } from "../../components/term-board";
import type { CourseRisk } from "../../lib/plan-risk";
import type { RoadmapInput } from "../../lib/roadmap";

// What happens to each shown plan when one of its courses cannot be taken. The plan is usable before this arrives.
export function usePlanRisks(input: RoadmapInput | null, plans: readonly RoadmapCandidate[]) {
  const [answer, setAnswer] = useState<{ body: string; risks: CourseRisk[][] | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const body = input && plans.length
    ? JSON.stringify({ input, plans: plans.map(({ terms }) => terms.flatMap(({ courses }) => courses.map(({ id }) => id))) })
    : null;

  useEffect(() => {
    if (!body) return;
    const controller = new AbortController();
    async function load(request: string) {
      let risks: CourseRisk[][] | null = null;
      try {
        const response = await fetch("/api/plan/risk", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: request, signal: controller.signal,
        });
        if (response.ok) risks = await response.json();
      } catch {
        // Shown as a failure below, with a retry.
      }
      if (!controller.signal.aborted) setAnswer({ body: request, risks });
    }
    void load(body);
    return () => controller.abort();
  }, [body, attempt]);

  const current = answer?.body === body ? answer : null;
  return {
    risksOf: (planId: string) => current?.risks?.[plans.findIndex(({ id }) => id === planId)] ?? null,
    failed: current !== null && current.risks === null,
    retry: () => { setAnswer(null); setAttempt((previous) => previous + 1); },
  };
}
