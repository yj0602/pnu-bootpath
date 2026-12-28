import { z } from "zod";
import { groupIds, modelIds, referenceModels, stageIds, stages, type Model, type ModelId, type Stage } from "./completion-models";
import { trackCourseIds, trackIds, tracks, type TrackId } from "./curriculum";

// unlisted: the track has no approved course for a required group, so the documents do not settle it.
// insufficient: the track lists the group, but fewer courses than the model needs.
export function modelAvailability(trackId: TrackId, model: Model): "available" | "unlisted" | "insufficient" {
  const required = groupIds.filter((group) => model.counts[group]);
  if (required.some((group) => trackCourseIds(trackId, group).length === 0)) return "unlisted";
  return required.every((group) => trackCourseIds(trackId, group).length >= (model.counts[group] ?? 0))
    ? "available" : "insufficient";
}

export function trackModels(trackId: TrackId, stage: Stage) {
  return referenceModels.filter((model) => model.stage === stage && modelAvailability(trackId, model) === "available");
}

export function trackStages(trackId: TrackId) {
  return stageIds.filter((stage) => trackModels(trackId, stage).length > 0);
}

export type Goal = { track: TrackId; stage: Stage; model?: ModelId };

export const goalSchema: z.ZodType<Goal> = z.object({
  track: z.enum(trackIds),
  stage: z.enum(stageIds),
  // Left out while any model of the stage may be used.
  model: z.enum(modelIds).optional(),
}).strict().refine((goal) => goalModels(goal).length > 0, { message: "이 트랙에서 계산할 수 있는 이수 모델이 아닙니다." });

export const defaultGoal: Goal = { track: "cloud-ai", stage: "intermediate" };

export function goalModels({ track, stage, model }: Goal) {
  return trackModels(track, stage).filter(({ id }) => model === undefined || id === model);
}

export function goalName({ track, stage, model }: Goal) {
  return `${tracks[track].name} ${referenceModels.find(({ id }) => id === model)?.name ?? stages[stage]}`;
}

export function sameGoal(left: Goal, right: Goal) {
  return left.track === right.track && left.stage === right.stage && left.model === right.model;
}

// Keep the stage when the new track offers it. A pinned model belongs to the previous choice.
export function changeGoal(goal: Goal, change: { track?: TrackId; stage?: Stage }): Goal {
  const track = change.track ?? goal.track;
  const stage = change.stage ?? goal.stage;
  const available = trackStages(track);
  return { track, stage: available.includes(stage) ? stage : available[available.length - 1] };
}

// Links such as /progress?track=xr&stage=advanced start from a chosen goal.
export function goalFromQuery(query: { track?: string | string[]; stage?: string | string[] }): Goal | null {
  const track = trackIds.find((id) => id === query.track);
  if (!track) return null;
  return changeGoal(defaultGoal, { track, stage: stageIds.find((id) => id === query.stage) });
}
