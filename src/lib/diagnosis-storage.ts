import { courseRecordsSchema, type CourseRecord, type DiagnosisInput } from "./diagnosis";

const databaseName = "pnu-bootpath";
const storeName = "workspaces";
const manualWorkspaceKey = "cloud-ai-2026-manual";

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

export async function readManualRecords(): Promise<CourseRecord[]> {
  const database = await openDatabase();
  try {
    const saved: unknown = await new Promise((resolve, reject) => {
      const request = database.transaction(storeName).objectStore(storeName).get(manualWorkspaceKey);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return saved === undefined ? [] : courseRecordsSchema.parse(saved);
  } finally {
    database.close();
  }
}

export async function saveManualRecords(records: CourseRecord[]) {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(storeName, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      transaction.objectStore(storeName).put(records, manualWorkspaceKey);
    });
  } finally {
    database.close();
  }
}

export function saveRoadmapDraft(mode: DiagnosisInput["mode"], records: CourseRecord[]) {
  try {
    sessionStorage.setItem(`pnu-bootpath-roadmap-${mode}`, JSON.stringify(records));
  } catch {
    // The roadmap can fall back to the record source for the selected mode.
  }
}

export function readRoadmapDraft(mode: DiagnosisInput["mode"]): CourseRecord[] | undefined {
  try {
    const stored = sessionStorage.getItem(`pnu-bootpath-roadmap-${mode}`);
    if (stored !== null) return courseRecordsSchema.parse(JSON.parse(stored));
  } catch {
    // The draft may be unavailable or from an older version.
  }
  return undefined;
}
