import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { ExamCreateInput } from "@vet/shared";
import { useAuth } from "./AuthContext";
import { estimateStorageUsage, compressImageFile, type StorageUsage } from "../offline/compression";
import { listDrafts, listQueue, putDraft, putQueueItem } from "../offline/db";
import { processOfflineQueue, removeDraft, removeQueueItem } from "../offline/sync";
import type {
  ExamDraftRecord,
  LocalNewSubject,
  QueueItemRecord,
  SyncSummary,
} from "../offline/types";
import { idempotencyKey, offlineId, pendingDraftCount, pendingQueueCount } from "../offline/utils";

interface OfflineContextValue {
  online: boolean;
  syncing: boolean;
  drafts: ExamDraftRecord[];
  items: QueueItemRecord[];
  pendingCount: number;
  storage: StorageUsage;
  lastSummary: SyncSummary | null;
  refresh: () => Promise<void>;
  syncNow: () => Promise<void>;
  saveDraft: (
    payload: Omit<ExamCreateInput, "petId"> & { petId?: string },
    localNew?: LocalNewSubject
  ) => Promise<string>;
  enqueueDraftFiles: (draftId: string, files: File[], compress: boolean) => Promise<void>;
  enqueueExamFiles: (examId: string, files: File[], compress: boolean) => Promise<void>;
  retryItem: (item: QueueItemRecord) => Promise<void>;
  discardDraft: (id: string) => Promise<void>;
  discardItem: (id: string) => Promise<void>;
  requestNotificationPermission: () => Promise<NotificationPermission>;
}

const OfflineContext = createContext<OfflineContextValue | null>(null);

export function OfflineProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [online, setOnline] = useState<boolean>(navigator.onLine);
  const [syncing, setSyncing] = useState(false);
  const [drafts, setDrafts] = useState<ExamDraftRecord[]>([]);
  const [items, setItems] = useState<QueueItemRecord[]>([]);
  const [storage, setStorage] = useState<StorageUsage>({ usage: 0, quota: 0, ratio: 0 });
  const [lastSummary, setLastSummary] = useState<SyncSummary | null>(null);
  const syncingRef = useRef(false);

  const refresh = useCallback(async () => {
    const [draftRows, queueRows, usage] = await Promise.all([
      listDrafts(),
      listQueue(),
      estimateStorageUsage(),
    ]);
    setDrafts(draftRows);
    setItems(queueRows);
    setStorage(usage);
  }, []);

  const notify = useCallback((summary: SyncSummary) => {
    if (!("Notification" in navigator) || Notification.permission !== "granted") return;
    const failed = summary.failedDrafts + summary.failedImages;
    const done = summary.syncedDrafts + summary.syncedImages;
    const body = failed > 0
      ? `${done} enviado(s); ${failed} item(s) com erro na fila.`
      : done > 0
        ? `${done} item(ns) enviado(s) com sucesso.`
        : "Nada para sincronizar agora.";
    new Notification("VetX-Ray — Sincronização", { body });
  }, []);

  const syncNow = useCallback(async () => {
    if (syncingRef.current || !user) return;
    syncingRef.current = true;
    setSyncing(true);
    try {
      const summary = await processOfflineQueue();
      setLastSummary(summary);
      notify(summary);
      await refresh();
    } catch (err) {
      console.warn("[OFFLINE] falha na sincronização:", err);
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [notify, refresh, user]);

  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      void syncNow();
    };
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    void refresh();
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, [refresh, syncNow]);

  const saveDraft = useCallback(
    async (
      payload: Omit<ExamCreateInput, "petId"> & { petId?: string },
      localNew?: LocalNewSubject
    ) => {
      const record: ExamDraftRecord = {
        id: offlineId("draft"),
        idempotencyKey: idempotencyKey("exam"),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: "local",
        attempts: 0,
        payload,
        localNew,
      };
      await putDraft(record);
      await refresh();
      return record.id;
    },
    [refresh]
  );

  const enqueueFiles = useCallback(
    async (base: { draftId?: string; examId?: string }, files: File[], compress: boolean) => {
      for (let index = 0; index < files.length; index += 1) {
        const file = files[index];
        const processed = await compressImageFile(file, compress);
        const record: QueueItemRecord = {
          id: offlineId("queue"),
          idempotencyKey: idempotencyKey("image"),
          draftId: base.draftId,
          examId: base.examId,
          createdAt: new Date().toISOString(),
          status: "queued",
          attempts: 0,
          fileName: file.name,
          mimeType: processed.blob.type || file.type,
          sizeBytes: processed.blob.size,
          compressed: processed.compressed,
          blob: processed.blob,
          sortOrder: index,
        };
        await putQueueItem(record);
      }
      await refresh();
    },
    [refresh]
  );

  const retryItem = useCallback(
    async (item: QueueItemRecord) => {
      await putQueueItem({ ...item, status: "queued", lastError: undefined });
      await refresh();
      await syncNow();
    },
    [refresh, syncNow]
  );

  const discardDraft = useCallback(
    async (id: string) => {
      await removeDraft(id);
      await refresh();
    },
    [refresh]
  );

  const discardItem = useCallback(
    async (id: string) => {
      await removeQueueItem(id);
      await refresh();
    },
    [refresh]
  );

  const requestNotificationPermission = useCallback(async () => {
    if (!("Notification" in navigator)) return "denied" as NotificationPermission;
    return Notification.requestPermission();
  }, []);

  const pendingCount = pendingDraftCount(drafts) + pendingQueueCount(items);

  const value = useMemo<OfflineContextValue>(
    () => ({
      online,
      syncing,
      drafts,
      items,
      pendingCount,
      storage,
      lastSummary,
      refresh,
      syncNow,
      saveDraft,
      enqueueDraftFiles: (draftId, files, compress) => enqueueFiles({ draftId }, files, compress),
      enqueueExamFiles: (examId, files, compress) => enqueueFiles({ examId }, files, compress),
      retryItem,
      discardDraft,
      discardItem,
      requestNotificationPermission,
    }),
    [
      online,
      syncing,
      drafts,
      items,
      pendingCount,
      storage,
      lastSummary,
      refresh,
      syncNow,
      saveDraft,
      enqueueFiles,
      retryItem,
      discardDraft,
      discardItem,
      requestNotificationPermission,
    ]
  );

  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>;
}

export function useOffline(): OfflineContextValue {
  const ctx = useContext(OfflineContext);
  if (!ctx) throw new Error("useOffline deve ser usado dentro do OfflineProvider");
  return ctx;
}
