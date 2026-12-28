import { z } from "zod";
import { groupIds, modelIds, referenceModels, stageIds, stages, type Model, type ModelId, type Stage } from "./completion-models";
import { trackCourseIds, trackIds, tracks, type CourseId, type TrackId } from "./curriculum";

// The track lists enough approved courses for every group of the model.
function hasCourses(trackId: TrackId, { counts }: Model) {
  return groupIds.every((group) => trackCourseIds(trackId, group).length >= (counts[group] ?? 0));
}

export function trackModels(trackId: TrackId, stage: Stage) {
  return referenceModels.filter((model) => model.stage === stage && hasCourses(trackId, model));
}

// Courses that every combination of the model must contain, whichever others are chosen.
export function requiredCourseIds(trackId: TrackId, model: Model): readonly CourseId[] {
  return [...(model.pbl === "aiSprint" ? ["ai-sprint-pbl" as const] : []), ...(tracks[trackId].required?.[model.id] ?? [])];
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
