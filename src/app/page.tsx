import { exampleRecords } from "../lib/diagnosis";
import { defaultGoal } from "../lib/goal";
import { simulateCancellation } from "../lib/offering-simulation";
import { generateRoadmap, type RoadmapInput } from "../lib/roadmap";
import { initialPlanningWindow } from "../lib/roadmap-view";
import type { Detour, RoadmapCandidate } from "../components/term-board";
import { HomeWorkspace } from "./home-workspace";

export default function HomePage() {
  return <HomeWorkspace example={exampleDetour()} />;
}

// The home preview is a real engine result for the example records, not an illustration.
function exampleDetour(): { plan: RoadmapCandidate; detour: Detour | null } | null {
  const input: RoadmapInput = { mode: "demo", goal: defaultGoal, records: [...exampleRecords], ...initialPlanningWindow };
  const roadmap = generateRoadmap(input);
  if (roadmap.status !== "found") return null;
  const plan = roadmap.candidates[0];
  const course = plan.terms.flatMap(({ courses }) => courses)[0];
  const simulation = simulateCancellation({ input, candidateId: plan.id, offeringId: course.id, unavailable: course.meeting });
  return {
    plan,
    detour: simulation?.result.status === "found"
      ? { plan: simulation.result.candidates[0], affected: simulation.cancelled, cause: "schedule" }
      : null,
  };
}
