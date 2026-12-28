import { z } from "zod";
import { blockedSlotSchema, generateRoadmap, overlaps, roadmapInputSchema } from "./roadmap";

export const simulationInputSchema = z.object({
  input: roadmapInputSchema,
  candidateId: z.string().min(1).max(1024),
  offeringId: z.string().min(1).max(80),
  unavailable: blockedSlotSchema.optional(),
}).strict();

export function simulateCancellation({ input, candidateId, offeringId, unavailable }: z.infer<typeof simulationInputSchema>) {
  const original = generateRoadmap(input, candidateId);
  const baseline = original.status === "found" ? original.candidates.find(({ id }) => id === candidateId) : undefined;
  const originalCourses = baseline?.terms.flatMap(({ courses }) => courses);
  const affected = originalCourses?.find(({ id }) => id === offeringId);
  if (!baseline || !originalCourses || !affected) return null;
  if (unavailable && (!affected.meeting || !overlaps(affected.meeting, unavailable))) return null;

  const nextInput = roadmapInputSchema.safeParse({
    ...input,
    ...(unavailable
      ? { simulatedBlocks: [...(input.simulatedBlocks ?? []), { termId: affected.termId, slot: unavailable }] }
      : { excludedOfferingIds: [...new Set([...(input.excludedOfferingIds ?? []), offeringId])] }),
    preserveOfferingIds: originalCourses.map(({ id }) => id),
  });
  if (!nextInput.success) return null;
  return { baseline, cancelled: affected, unavailable, input: nextInput.data, result: generateRoadmap(nextInput.data) };
}

export type CancellationSimulation = NonNullable<ReturnType<typeof simulateCancellation>>;
