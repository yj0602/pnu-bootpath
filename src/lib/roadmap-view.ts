import type { CourseRecord } from "./diagnosis";
import { sameGoal, type Goal } from "./goal";
import { roadmapInputSchema, type RoadmapInput } from "./roadmap";

const viewKey = "pnu-bootpath-recent-roadmap";

export const initialPlanningWindow = {
  startTerm: "spring",
  targetTerm: "fall",
  creditsPerTerm: 6,
} as const;

// Advanced models include a vacation program, and some of those ran only in winter.
export function planningWindow(goal: Goal) {
  return { ...initialPlanningWindow, targetTerm: goal.stage === "advanced" ? "winter" : initialPlanningWindow.targetTerm } as const;
}

export function sameCourseRecords(left: CourseRecord[], right: CourseRecord[]) {
  return left.length === right.length && left.every((record) => right.some((other) =>
    record.courseId === other.courseId && record.state === other.state && record.academicYear === other.academicYear,
  ));
}

export function readRecentRoadmap(records: CourseRecord[], goal: Goal) {
  try {
    const stored = sessionStorage.getItem(viewKey);
    if (!stored) return null;
    const view = JSON.parse(stored);
    const input = roadmapInputSchema.safeParse(view?.input);
    if (input.success && input.data.mode === "manual" && sameGoal(input.data.goal, goal) && sameCourseRecords(input.data.records, records) && typeof view?.candidateId === "string") {
      return { input: input.data, candidateId: view.candidateId as string };
    }
  } catch {
    // Browsing remains available when the optional recent view cannot be restored.
  }
  return null;
}

export function rememberRoadmap(input: RoadmapInput, candidateId: string | null) {
  if (input.mode !== "manual") return;
  try {
    if (candidateId) sessionStorage.setItem(viewKey, JSON.stringify({ input, candidateId }));
    else sessionStorage.removeItem(viewKey);
  } catch {
    // A session without browser storage can still display and compare plans.
  }
}
