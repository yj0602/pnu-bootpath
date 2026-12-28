import { courseIds, courses, sources, type CourseId, type TermId } from "./curriculum";

export { termIds, type TermId } from "./curriculum";
export { planningYear } from "./diagnosis";

export const roadmapTerms: Record<TermId, string> = {
  spring: "1학기",
  summer: "여름계절학기",
  fall: "2학기",
  winter: "겨울계절학기",
};

export const weekdayNames = ["월", "화", "수", "목", "금", "토", "일"] as const;

export type WeeklySlot = {
  weekday: number;
  start: string;
  end: string;
};

export type Offering = {
  id: string;
  courseId: CourseId;
  termId: TermId;
  credits: number;
  // unknown: the official documents name the course but not the term it runs in.
  timing: "unconfirmed" | "unknown" | "example";
  // A 135-hour vacation program runs all day, so nothing else fits in the same vacation.
  fullTime?: true;
  meeting?: WeeklySlot;
  sourceUrl?: string;
};

const fullTimeCourses: readonly CourseId[] = [
  "nvidia-deep-learning-pbl", "data-analysis-pbl", "cloud-ai-pbl", "on-device-ai-pbl", "robotics-ai-pbl",
  "generative-ai-pbl", "xr-pbl", "security-ai-pbl", "industrial-ai-pbl",
];

// Published curriculum terms and past PBL sessions suggest where to look for 2027 offerings.
// A curriculum entry has no actual section, schedule, or registration status attached.
export const manualOfferings: readonly Offering[] = courseIds.flatMap((courseId) => {
  const { credits, terms, source, termUnknown } = courses[courseId];
  return terms.map((termId): Offering => ({
    id: `${courseId}-${termId}`, courseId, termId, credits,
    timing: termUnknown ? "unknown" : "unconfirmed",
    ...(fullTimeCourses.includes(courseId) ? { fullTime: true } : {}),
    sourceUrl: sources[source].url,
  }));
});

// Independent fixture. Spring networks and machine learning intentionally overlap.
const scenarioOfferings: readonly Offering[] = [
  { id: "demo-algorithms-spring", courseId: "computer-algorithms", termId: "spring", credits: 3, timing: "example", meeting: { weekday: 2, start: "10:00", end: "11:15" } },
  { id: "demo-networks-spring", courseId: "computer-networks", termId: "spring", credits: 3, timing: "example", meeting: { weekday: 0, start: "09:00", end: "10:15" } },
  { id: "demo-machine-learning-spring", courseId: "machine-learning", termId: "spring", credits: 3, timing: "example", meeting: { weekday: 0, start: "10:00", end: "11:15" } },
  { id: "demo-pbl-summer", courseId: "ai-sprint-pbl", termId: "summer", credits: 3, timing: "example", meeting: { weekday: 1, start: "13:00", end: "15:00" } },
  { id: "demo-networks-fall", courseId: "computer-networks", termId: "fall", credits: 3, timing: "example", meeting: { weekday: 0, start: "13:00", end: "14:15" } },
  { id: "demo-data-mining-fall", courseId: "data-mining", termId: "fall", credits: 3, timing: "example", meeting: { weekday: 3, start: "10:00", end: "11:15" } },
];

// Made-up weekly times for the remaining courses, so that every track can be tried in the demo.
const exampleTimes = [["09:00", "10:15"], ["10:30", "11:45"], ["13:30", "14:45"], ["15:00", "16:15"], ["16:30", "17:45"]] as const;

export const exampleOfferings: readonly Offering[] = [
  ...scenarioOfferings,
  ...manualOfferings
    .filter(({ courseId }) => !scenarioOfferings.some((offering) => offering.courseId === courseId))
    .map(({ id, courseId, termId, credits, fullTime }, index): Offering => {
      const [start, end] = exampleTimes[Math.floor(index / 5) % exampleTimes.length];
      return {
        id: `demo-${id}`, courseId, termId, credits, timing: "example",
        ...(fullTime ? { fullTime } : {}),
        meeting: fullTime ? { weekday: index % 5, start: "09:00", end: "18:00" } : { weekday: index % 5, start, end },
      };
    }),
];
