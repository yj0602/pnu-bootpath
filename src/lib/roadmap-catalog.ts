import { diagnosisSources, type CourseRecord } from "./diagnosis";

export const termIds = ["spring", "summer", "fall"] as const;
export type TermId = (typeof termIds)[number];

export const planningYear = 2027;

export const roadmapTerms: Record<TermId, string> = {
  spring: "1학기",
  summer: "여름계절학기",
  fall: "2학기",
};

export const weekdayNames = ["월", "화", "수", "목", "금", "토", "일"] as const;

export type WeeklySlot = {
  weekday: number;
  start: string;
  end: string;
};

type Offering = {
  id: string;
  courseId: CourseRecord["courseId"];
  termId: TermId;
  credits: number;
  timing: "unconfirmed" | "example";
  meeting?: WeeklySlot;
  sourceUrl?: string;
};

// Published curriculum terms and a past PBL session suggest where to look for 2027 offerings.
// A curriculum entry has no actual section, schedule, or registration status attached.
export const manualOfferings: readonly Offering[] = [
  { id: "algorithms-spring", courseId: "computer-algorithms", termId: "spring", credits: 3, timing: "unconfirmed", sourceUrl: diagnosisSources[2].url },
  { id: "machine-learning-spring", courseId: "machine-learning", termId: "spring", credits: 3, timing: "unconfirmed", sourceUrl: diagnosisSources[2].url },
  { id: "pbl-summer", courseId: "ai-sprint-pbl", termId: "summer", credits: 3, timing: "unconfirmed", sourceUrl: diagnosisSources[3].url },
  { id: "networks-fall", courseId: "computer-networks", termId: "fall", credits: 3, timing: "unconfirmed", sourceUrl: diagnosisSources[2].url },
  { id: "data-mining-fall", courseId: "data-mining", termId: "fall", credits: 3, timing: "unconfirmed", sourceUrl: diagnosisSources[2].url },
];

// Independent fixture. Spring networks and machine learning intentionally overlap.
export const exampleOfferings: readonly Offering[] = [
  { id: "demo-algorithms-spring", courseId: "computer-algorithms", termId: "spring", credits: 3, timing: "example", meeting: { weekday: 2, start: "10:00", end: "11:15" } },
  { id: "demo-networks-spring", courseId: "computer-networks", termId: "spring", credits: 3, timing: "example", meeting: { weekday: 0, start: "09:00", end: "10:15" } },
  { id: "demo-machine-learning-spring", courseId: "machine-learning", termId: "spring", credits: 3, timing: "example", meeting: { weekday: 0, start: "10:00", end: "11:15" } },
  { id: "demo-pbl-summer", courseId: "ai-sprint-pbl", termId: "summer", credits: 3, timing: "example", meeting: { weekday: 1, start: "13:00", end: "15:00" } },
  { id: "demo-networks-fall", courseId: "computer-networks", termId: "fall", credits: 3, timing: "example", meeting: { weekday: 0, start: "13:00", end: "14:15" } },
  { id: "demo-data-mining-fall", courseId: "data-mining", termId: "fall", credits: 3, timing: "example", meeting: { weekday: 3, start: "10:00", end: "11:15" } },
];
