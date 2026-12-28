import { z } from "zod";
import { courseRecordsSchema, type CourseRecord, type DiagnosisInput } from "./diagnosis";
import { defaultGoal, goalSchema, type Goal } from "./goal";

const databaseName = "pnu-bootpath";
const storeName = "workspaces";
// The records key predates the other tracks. It now holds records of every track.
const recordsKey = "cloud-ai-2026-manual";
const goalKey = "manual-goal";

const workspaceSchema = z.object({ goal: goalSchema, records: courseRecordsSchema });
export type Workspace = z.infer<typeof workspaceSchema>;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(storeName);
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("브라우저 저장소에 접근할 수 없습니다."));
  });
}

export async function readManualWorkspace(): Promise<Workspace> {
  const database = await openDatabase();
  try {
    const [records, goal] = await new Promise<unknown[]>((resolve, reject) => {
      const transaction = database.transaction(storeName);
      const store = transaction.objectStore(storeName);
      const requests = [store.get(recordsKey), store.get(goalKey)];
      transaction.oncomplete = () => resolve(requests.map(({ result }) => result));
      transaction.onabort = () => reject(transaction.error);
    });
    const savedGoal = goalSchema.safeParse(goal);
    return {
      goal: savedGoal.success ? savedGoal.data : defaultGoal,
      records: records === undefined ? [] : courseRecordsSchema.parse(records),
    };
  } finally {
    database.close();
  }
}

async function write(entries: [string, unknown][]) {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(storeName, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      for (const [key, value] of entries) transaction.objectStore(storeName).put(value, key);
    });
  } finally {
    database.close();
  }
}

export function saveManualWorkspace({ goal, records }: Workspace) {
  return write([[recordsKey, records], [goalKey, goal]]);
}

export function saveManualGoal(goal: Goal) {
  return write([[goalKey, goal]]);
}

export function saveRoadmapDraft(mode: DiagnosisInput["mode"], goal: Goal, records: CourseRecord[]) {
  try {
    sessionStorage.setItem(`pnu-bootpath-roadmap-${mode}`, JSON.stringify({ goal, records }));
  } catch {
    // The roadmap can fall back to the record source for the selected mode.
  }
}

export function readRoadmapDraft(mode: DiagnosisInput["mode"]): Workspace | undefined {
  try {
    const stored = sessionStorage.getItem(`pnu-bootpath-roadmap-${mode}`);
    if (stored !== null) return workspaceSchema.parse(JSON.parse(stored));
  } catch {
    // The draft may be unavailable or from an older version.
  }
  return undefined;
}
