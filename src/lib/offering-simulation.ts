import { z } from "zod";
import { generateRoadmap, roadmapInputSchema } from "./roadmap";

export const simulationInputSchema = z.object({
  input: roadmapInputSchema,
  candidateId: z.string().min(1).max(256),
  offeringId: z.string().min(1).max(80),
}).strict();

export function simulateCancellation({ input, candidateId, offeringId }: z.infer<typeof simulationInputSchema>) {
  const original = generateRoadmap(input, candidateId);
  const baseline = original.status === "found" ? original.candidates.find(({ id }) => id === candidateId) : undefined;
  const originalCourses = baseline?.terms.flatMap(({ courses }) => courses);
  const cancelled = originalCourses?.find(({ id }) => id === offeringId);
  if (!baseline || !originalCourses || !cancelled) return null;

  const nextInput = roadmapInputSchema.safeParse({
    ...input,
    excludedOfferingIds: [...new Set([...(input.excludedOfferingIds ?? []), offeringId])],
    preserveOfferingIds: originalCourses.map(({ id }) => id),
  });
  if (!nextInput.success) return null;
  return { baseline, cancelled, input: nextInput.data, result: generateRoadmap(nextInput.data) };
}

export type CancellationSimulation = NonNullable<ReturnType<typeof simulateCancellation>>;
