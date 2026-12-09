import type { ExamCreateInput } from "@vet/shared";

export type DraftStatus = "local" | "pending" | "syncing" | "synced" | "error";
export type QueueStatus = "queued" | "syncing" | "synced" | "error" | "skipped";

export interface LocalTutorPayload {
  name: string;
  phone?: string;
  email?: string;
  cpfCnpj?: string;
}

export interface LocalPetPayload {
  name: string;
  species?: string;
  breed?: string;
  sex?: string;
  weightKg?: number | null;
}

export interface LocalNewSubject {
  tutor: LocalTutorPayload;
  pet: LocalPetPayload;
}

export interface ExamDraftRecord {
  id: string;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
  status: DraftStatus;
  attempts: number;
  payload: Omit<ExamCreateInput, "petId"> & { petId?: string };
  localNew?: LocalNewSubject;
  serverExamId?: string;
  error?: string;
}

export interface QueueItemRecord {
  id: string;
  idempotencyKey: string;
  draftId?: string;
  examId?: string;
  createdAt: string;
  status: QueueStatus;
  attempts: number;
  lastError?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  compressed: boolean;
  blob: Blob;
  bodySide?: string;
  viewName?: string;
  sortOrder: number;
}

export interface SyncSummary {
  syncedDrafts: number;
  failedDrafts: number;
  syncedImages: number;
  failedImages: number;
  pendingCount: number;
}
