import { courseIds, courses, trackCourseIds, trackIds, tracks, type CourseId, type TrackId } from "./curriculum";
import { groupIds } from "./completion-models";
import { completionRule, courseRecordsSchema, type CourseRecord } from "./diagnosis";

// Course numbers such as CB2001127 follow the course name in the enrolment table of the school site.
const courseNumber = /[A-Z]{2,3}\d{6,8}/;

function normalize(name: string) {
  return name.normalize("NFKC").replace(/\s+/g, "").toLowerCase();
}

function namesIn(text: string) {
  const lines = text.split(/\r?\n/);
  return lines.flatMap((line, index) => {
    const at = line.search(courseNumber);
    if (at < 0) return [];
    // Some browsers put each cell on its own line, so the name is then the line above.
    const before = line.slice(0, at).trim() || lines.slice(0, index).findLast((previous) => previous.trim())?.trim() || "";
    const name = before.split("\t").at(-1)!.replace(/^\d+\s+/, "").trim();
    return name && !courseNumber.test(name) ? [name] : [];
  });
}

// Two departments run courses with the same name, so the track in use decides which one is meant.
function resolve(name: string, track: TrackId): CourseId | "ambiguous" | null {
  const same = courseIds.filter((id) => normalize(courses[id].name) === normalize(name));
  if (same.length < 2) return same[0] ?? null;
  const related = trackIds.filter((id) => tracks[id].audience === tracks[track].audience);
  const mine = same.filter((id) => related.some((other) => groupIds.some((group) => trackCourseIds(other, group).includes(id))));
  return mine.length === 1 ? mine[0] : "ambiguous";
}

// Reads only course names. Everything else in the pasted table is ignored.
export function parseCourseTable(text: string, track: TrackId) {
  const found = new Set<CourseId>();
  const ambiguous = new Set<string>();
  const others = new Set<string>();
  for (const name of namesIn(text)) {
    const id = resolve(name, track);
    if (id === null) others.add(name);
    else if (id === "ambiguous") ambiguous.add(name);
    else found.add(id);
  }
  return { found: [...found], ambiguous: [...ambiguous], others: [...others] };
}

// The records that the pasted courses become. A course that did not run in that year is left out.
export function pastedRecords(ids: readonly CourseId[], state: "completed" | "in_progress", year: number): CourseRecord[] {
  const academicYear = state === "in_progress" ? completionRule.academicYear : year;
  return ids.map((courseId) => ({ courseId, state, academicYear })).filter((record) => courseRecordsSchema.safeParse([record]).success);
}

export function mergeRecords(records: readonly CourseRecord[], added: readonly CourseRecord[]): CourseRecord[] {
  return [...records.filter(({ courseId }) => !added.some((record) => record.courseId === courseId)), ...added];
}
