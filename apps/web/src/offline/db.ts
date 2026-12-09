import { openDB, type IDBPDatabase } from "idb";
import type { ExamDraftRecord, QueueItemRecord } from "./types";

export const OFFLINE_DB_NAME = "vetxray-offline";
export const DRAFT_STORE = "examDrafts";
export const QUEUE_STORE = "uploadQueue";

let dbPromise: Promise<IDBPDatabase> | null = null;

export function openOfflineDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(OFFLINE_DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(DRAFT_STORE)) {
          db.createObjectStore(DRAFT_STORE, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(QUEUE_STORE)) {
          db.createObjectStore(QUEUE_STORE, { keyPath: "id" });
        }
      },
    });
  }
  return dbPromise;
}

export async function listDrafts(): Promise<ExamDraftRecord[]> {
  const db = await openOfflineDb();
  const rows = (await db.getAll(DRAFT_STORE)) as ExamDraftRecord[];
  return rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function putDraft(record: ExamDraftRecord): Promise<void> {
  const db = await openOfflineDb();
  await db.put(DRAFT_STORE, record);
}

export async function deleteDraft(id: string): Promise<void> {
  const db = await openOfflineDb();
  await db.delete(DRAFT_STORE, id);
}

export async function listQueue(): Promise<QueueItemRecord[]> {
  const db = await openOfflineDb();
  const rows = (await db.getAll(QUEUE_STORE)) as QueueItemRecord[];
  return rows.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
}

export async function putQueueItem(record: QueueItemRecord): Promise<void> {
  const db = await openOfflineDb();
  await db.put(QUEUE_STORE, record);
}

export async function deleteQueueItem(id: string): Promise<void> {
  const db = await openOfflineDb();
  await db.delete(QUEUE_STORE, id);
}

export async function clearSynced(): Promise<void> {
  const [drafts, queue] = await Promise.all([listDrafts(), listQueue()]);
  const db = await openOfflineDb();
  for (const draft of drafts.filter((d) => d.status === "synced")) {
    await db.delete(DRAFT_STORE, draft.id);
  }
  for (const item of queue.filter((i) => i.status === "synced")) {
    await db.delete(QUEUE_STORE, item.id);
  }
}
