import { z } from "zod";

export const commitmentSchema = z.object({
  offeringId: z.string().min(1).max(80),
  status: z.enum(["none", "applied", "confirmed"]),
  manualLock: z.boolean(),
  releasedDefaultLock: z.boolean(),
}).strict();

export type PlanCommitment = z.infer<typeof commitmentSchema>;

export const participationLabels: Record<PlanCommitment["status"], string> = {
  none: "미신청",
  applied: "신청",
  confirmed: "참여 확정",
};

export function lockReasons(commitment: PlanCommitment | undefined): string[] {
  if (!commitment) return [];
  return [
    ...(commitment.manualLock ? ["직접 잠금"] : []),
    ...(commitment.status !== "none" && !commitment.releasedDefaultLock
      ? [`${participationLabels[commitment.status]} 기본 잠금`]
      : []),
  ];
}
