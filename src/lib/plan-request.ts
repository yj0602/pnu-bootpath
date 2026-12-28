import { z } from "zod";
import { courseIds, courses, plannableCourseIds, type TrackId } from "./curriculum";
import { blockedSlotSchema, generateRoadmap, roadmapInputSchema, type RoadmapInput } from "./roadmap";
import { exampleOfferings, manualOfferings, roadmapTerms, termIds, weekdayNames } from "./roadmap-catalog";

export const requestTextSchema = z.string().trim().min(2).max(200)
  // Sentences with student numbers, phone numbers, or email addresses are never sent to the model.
  .refine((text) => !/\d{7,}|\d{2,4}-\d{3,4}-\d{4}|\S@\S/.test(text));

export const planRequestSchema = z.object({
  input: roadmapInputSchema,
  candidateId: z.string().min(1).max(1024).optional(),
  text: requestTextSchema,
}).strict();

const term = z.enum(termIds);

// Everything a sentence may change. The engine still decides which plans are possible.
export const planChangesSchema = z.object({
  blocks: z.array(blockedSlotSchema.and(z.object({ terms: z.array(term).max(4) }))).max(6),
  // planned: only the session in the current plan. all: every session of the course.
  excluded: z.array(z.object({ courseId: z.enum(courseIds), scope: z.enum(["planned", "all", ...termIds]) })).max(6),
  skippedTerms: z.array(term).max(4),
  startTerm: term.optional(),
  targetTerm: term.optional(),
  creditsPerTerm: z.number().int().min(0).max(24).optional(),
  // The sentence also asked for something outside these conditions.
  unsupported: z.boolean(),
});

export type PlanChanges = z.infer<typeof planChangesSchema>;

export function hasChanges({ blocks, excluded, skippedTerms, startTerm, targetTerm, creditsPerTerm }: PlanChanges) {
  return blocks.length + excluded.length + skippedTerms.length > 0 || [startTerm, targetTerm, creditsPerTerm].some((value) => value !== undefined);
}

export function requestableCourses(trackId: TrackId) {
  return plannableCourseIds(trackId).map((id) => ({ id, name: courses[id].name }));
}

export function describeChanges({ blocks, excluded, skippedTerms, startTerm, targetTerm, creditsPerTerm }: PlanChanges) {
  return [
    ...blocks.map(({ weekday, start, end, terms }) =>
      `${terms.length ? `${terms.map((id) => roadmapTerms[id]).join("·")} ` : ""}${weekdayNames[weekday]}요일 ${start}–${end} 수강 불가`),
    ...skippedTerms.map((id) => `${roadmapTerms[id]} 수강 안 함`),
    ...excluded.map(({ courseId, scope }) =>
      `${scope === "all" || scope === "planned" ? "" : `${roadmapTerms[scope]} `}${courses[courseId].name} 제외${scope === "planned" ? " (현재 회차)" : ""}`),
    ...(startTerm ? [`${roadmapTerms[startTerm]}부터`] : []),
    ...(targetTerm ? [`${roadmapTerms[targetTerm]}까지`] : []),
    ...(creditsPerTerm === undefined ? [] : [`학기당 ${creditsPerTerm}학점 이하`]),
  ];
}

// Adds the changes to the current conditions. Null means that the result would not be a valid request.
export function applyChanges(input: RoadmapInput, changes: PlanChanges, plannedIds: readonly string[]): RoadmapInput | null {
  const startTerm = changes.startTerm ?? input.startTerm;
  const targetTerm = changes.targetTerm ?? input.targetTerm;
  const periods = termIds.slice(termIds.indexOf(startTerm), termIds.indexOf(targetTerm) + 1);

  let { blockedSlot } = input;
  const simulatedBlocks = [...(input.simulatedBlocks ?? [])];
  for (const { weekday, start, end, terms } of changes.blocks) {
    const slot = { weekday, start, end };
    // The form holds one time for every term. Further times are kept per term.
    if (!terms.length && !blockedSlot) {
      blockedSlot = slot;
      continue;
    }
    if (!terms.length && blockedSlot && sameSlot(blockedSlot, slot)) continue;
    for (const termId of terms.length ? terms : periods) {
      if (!simulatedBlocks.some((block) => block.termId === termId && sameSlot(block.slot, slot))) simulatedBlocks.push({ termId, slot });
    }
  }

  const catalog = input.mode === "demo" ? exampleOfferings : manualOfferings;
  const excludedOfferingIds = new Set(input.excludedOfferingIds);
  for (const { courseId, scope } of changes.excluded) {
    const sessions = catalog.filter((offering) => offering.courseId === courseId);
    const planned = sessions.filter(({ id }) => plannedIds.includes(id));
    const chosen = scope === "planned" && planned.length ? planned
      : sessions.filter(({ termId }) => scope === "all" || scope === "planned" || termId === scope);
    for (const { id } of chosen) excludedOfferingIds.add(id);
  }

  const next = roadmapInputSchema.safeParse({
    ...input, startTerm, targetTerm, blockedSlot,
    creditsPerTerm: changes.creditsPerTerm ?? input.creditsPerTerm,
    simulatedBlocks: simulatedBlocks.length ? simulatedBlocks : undefined,
    excludedOfferingIds: excludedOfferingIds.size ? [...excludedOfferingIds] : undefined,
    skippedTerms: changes.skippedTerms.length ? [...new Set([...(input.skippedTerms ?? []), ...changes.skippedTerms])] : input.skippedTerms,
    preserveOfferingIds: plannedIds.length ? plannedIds : input.preserveOfferingIds,
  });
  return next.success ? next.data : null;
}

function sameSlot(left: { weekday: number; start: string; end: string }, right: { weekday: number; start: string; end: string }) {
  return left.weekday === right.weekday && left.start === right.start && left.end === right.end;
}

// Calculates the plan for the changed conditions without touching the current one.
export function previewChanges(input: RoadmapInput, candidateId: string | undefined, requested: PlanChanges) {
  const current = candidateId ? generateRoadmap(input, candidateId) : null;
  const baseline = current?.status === "found" ? current.candidates.find(({ id }) => id === candidateId) ?? null : null;
  const plannedIds = baseline?.terms.flatMap(({ courses }) => courses.map(({ id }) => id)) ?? [];
  const plannedCourses = new Set(baseline?.terms.flatMap(({ courses }) => courses.map(({ courseId }) => courseId)));
  // Without a planned session, the whole course is excluded and must be described that way.
  const changes: PlanChanges = { ...requested, excluded: requested.excluded.map((item) =>
    item.scope === "planned" && !plannedCourses.has(item.courseId) ? { ...item, scope: "all" } : item) };
  const next = applyChanges(input, changes, plannedIds);
  if (!next) return null;
  return {
    baseline,
    input: next,
    result: generateRoadmap(next),
    request: {
      conditions: describeChanges(changes),
      unsupported: changes.unsupported,
      // Real sections have no published times yet, so a time condition cannot rule them out.
      timesUnknown: input.mode === "manual" && changes.blocks.length > 0,
    },
  };
}

export type RequestPreview = NonNullable<ReturnType<typeof previewChanges>>;
