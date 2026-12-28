import { diagnosisCourses, diagnosisModel, evaluateCoursework, type CourseRecord } from "./diagnosis";
import type { TermId } from "./roadmap-catalog";

type CourseId = CourseRecord["courseId"];
type PlanCourse = { id: string; courseId: CourseId; termId: TermId };

export type JourneyStop =
  | { key: string; kind: "done" | "current" | "planned"; courseId: CourseId; termId?: TermId }
  | { key: string; kind: "open"; courseId?: CourseId };

// The smallest set of new courses that would complete the model, counted in the diagnosis year.
// Null means no combination of unrecorded courses can satisfy it (for example, older records only).
export function remainingCourses(records: readonly CourseRecord[]): CourseId[] | null {
  const available = diagnosisCourses.map(({ id }) => id).filter((id) => !records.some(({ courseId }) => courseId === id));
  for (let size = 0; size <= available.length; size += 1) {
    const match = combinations(available, size).find((ids) => evaluateCoursework([
      ...records,
      ...ids.map((courseId) => ({ courseId, academicYear: diagnosisModel.academicYear })),
    ]).satisfied);
    if (match) return match;
  }
  return null;
}

// Stops on the way to completion: recorded courses that count, then the plan or the open slots.
export function journeyStops(records: readonly CourseRecord[], plan?: readonly PlanCourse[] | null): JourneyStop[] {
  const taken = records.filter(({ state }) => state !== "planned");
  const base = plan ? taken : records;
  const missing = plan ? plan.map(({ courseId }) => courseId) : remainingCourses(base) ?? [];
  const counted = new Set(evaluateCoursework([
    ...base,
    ...missing.map((courseId) => ({ courseId, academicYear: diagnosisModel.academicYear })),
  ]).selectedIds);

  const order = { completed: 0, in_progress: 1, planned: 2 };
  const kinds = { completed: "done", in_progress: "current", planned: "planned" } as const;
  const recorded = base.filter(({ courseId }) => counted.has(courseId))
    .sort((left, right) => order[left.state] - order[right.state] || left.academicYear - right.academicYear)
    .map(({ courseId, state }): JourneyStop => ({ key: courseId, kind: kinds[state], courseId }));

  return [
    ...recorded,
    ...(plan
      ? plan.map(({ id, courseId, termId }): JourneyStop => ({ key: id, kind: "planned", courseId, termId }))
      // Only the mandatory course is a fixed requirement. Other open slots remain the student's choice.
      : missing.map((courseId, index): JourneyStop => ({
        key: `open-${index}`,
        kind: "open",
        courseId: courseId === diagnosisModel.requiredCourseId ? courseId : undefined,
      }))),
  ];
}

function combinations<T>(items: readonly T[], size: number): T[][] {
  if (size === 0) return [[]];
  return items.flatMap((item, index) => combinations(items.slice(index + 1), size - 1).map((rest) => [item, ...rest]));
}
