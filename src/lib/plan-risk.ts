import { z } from "zod";
import type { CourseId } from "./curriculum";
import { generateRoadmap, roadmapInputSchema, type RoadmapInput } from "./roadmap";
import { exampleOfferings, manualOfferings, termIds, type TermId } from "./roadmap-catalog";

export const planRiskInputSchema = z.object({
  input: roadmapInputSchema,
  plans: z.array(z.array(z.string().max(80)).min(1).max(16)).min(1).max(3),
}).strict();

// blocked: no plan is left within the chosen terms and limits. delayed: a plan is left, but it ends later.
export type CourseRisk = { offeringId: string; courseId: CourseId; level: "blocked" | "delayed" | "replaceable"; completionTerm: TermId | null; replacements: CourseId[] };

// Removes the courses of a plan one at a time and plans again. Returns null when a course cannot be checked.
export function planRisks(input: RoadmapInput, offeringIds: readonly string[]): CourseRisk[] | null {
  const catalog = input.mode === "demo" ? exampleOfferings : manualOfferings;
  const plan = offeringIds.flatMap((id) => catalog.find((offering) => offering.id === id) ?? []);
  if (!plan.length || plan.length !== offeringIds.length) return null;
  const end = Math.max(...plan.map(({ termId }) => termIds.indexOf(termId)));

  const risks: CourseRisk[] = [];
  for (const { id, courseId } of plan) {
    const without = roadmapInputSchema.safeParse({
      ...input,
      excludedOfferingIds: [...new Set([...(input.excludedOfferingIds ?? []), id])],
      preserveOfferingIds: [...offeringIds],
      // A lock keeps the student's choice, but it cannot keep a cancelled course open.
      commitments: input.commitments?.filter(({ offeringId }) => offeringId !== id),
    });
    if (!without.success) return null;
    const result = generateRoadmap(without.data);
    if (result.status === "no_plan") {
      risks.push({ offeringId: id, courseId, level: "blocked", completionTerm: null, replacements: [] });
      continue;
    }
    const completionTerm = result.status === "found" ? result.candidates[0].completionTerm : termIds[end];
    const replacements = result.status === "found"
      ? result.candidates[0].terms.flatMap(({ courses }) => courses).filter((course) => !offeringIds.includes(course.id)).map((course) => course.courseId) : [];
    risks.push({ offeringId: id, courseId, replacements, level: termIds.indexOf(completionTerm) > end ? "delayed" : "replaceable", completionTerm });
  }
  return risks;
}
