import { api } from "../api/client";
import {
  deleteDraft,
  deleteQueueItem,
  listDrafts,
  listQueue,
  putDraft,
  putQueueItem,
} from "./db";
import type { ExamDraftRecord, QueueItemRecord, SyncSummary } from "./types";
import { pendingDraftCount, pendingQueueCount } from "./utils";

const nowIso = () => new Date().toISOString();

async function syncDraft(draft: ExamDraftRecord): Promise<{ ok: boolean; examId?: string; error?: string }> {
  await putDraft({ ...draft, status: "syncing", updatedAt: nowIso() });
  try {
    let payload = draft.payload;

    if (draft.localNew && !payload.petId) {
      const tutor = await api.tutors.create(draft.localNew.tutor);
      const pet = await api.tutors.createPet(tutor.id, {
        ...draft.localNew.pet,
        tutorId: tutor.id,
      });
      payload = { ...payload, petId: pet.id };
    }

    if (!payload.petId) throw new Error("Pet não definido no rascunho.");

    const exam = await api.exams.create(payload, draft.idempotencyKey);
    await putDraft({
      ...draft,
      payload,
      serverExamId: exam.id,
      status: "synced",
      attempts: draft.attempts + 1,
      error: undefined,
      updatedAt: nowIso(),
    });
    return { ok: true, examId: exam.id };
  } catch (err) {
    const error = err instanceof Error ? err.message : "Falha ao sincronizar exame.";
    await putDraft({
      ...draft,
      status: "error",
      attempts: draft.attempts + 1,
      error,
      updatedAt: nowIso(),
    });
    return { ok: false, error };
  }
}

export async function processOfflineQueue(): Promise<SyncSummary> {
  let syncedDrafts = 0;
  let failedDrafts = 0;
  let syncedImages = 0;
  let failedImages = 0;

  const drafts = await listDrafts();
  for (const draft of drafts) {
    if (draft.status === "synced") continue;
    const result = await syncDraft(draft);
    if (result.ok && result.examId) {
      syncedDrafts += 1;
      const queue = await listQueue();
      for (const item of queue.filter((q) => q.draftId === draft.id && !q.examId)) {
        await putQueueItem({ ...item, examId: result.examId });
      }
    } else {
      failedDrafts += 1;
    }
  }

  const queue = await listQueue();
  for (const item of queue) {
    if (item.status === "synced" || item.status === "skipped") continue;

    let examId = item.examId;
    if (!examId && item.draftId) {
      const draft = (await listDrafts()).find((d) => d.id === item.draftId);
      if (!draft || draft.status !== "synced" || !draft.serverExamId) continue;
      examId = draft.serverExamId;
    }
    if (!examId) continue;

    await putQueueItem({ ...item, examId, status: "syncing" });
    try {
      const file = new File([item.blob], item.fileName, { type: item.mimeType });
      await api.exams.uploadImages(examId, [file], item.idempotencyKey);
      await putQueueItem({
        ...item,
        examId,
        status: "synced",
        attempts: item.attempts + 1,
        lastError: undefined,
      });
      syncedImages += 1;
    } catch (err) {
      const lastError = err instanceof Error ? err.message : "Falha ao enviar imagem.";
      await putQueueItem({
        ...item,
        examId,
        status: "error",
        attempts: item.attempts + 1,
        lastError,
      });
      failedImages += 1;
    }
  }

  const pendingCount = pendingDraftCount(await listDrafts()) + pendingQueueCount(await listQueue());
  return { syncedDrafts, failedDrafts, syncedImages, failedImages, pendingCount };
}

export async function removeDraft(id: string): Promise<void> {
  await deleteDraft(id);
}

export async function removeQueueItem(id: string): Promise<void> {
  await deleteQueueItem(id);
}

export type { QueueItemRecord };
