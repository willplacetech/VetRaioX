import type { ExamDraftRecord, QueueItemRecord } from "./types";

export function offlineId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomUUID()}`;
}

export function idempotencyKey(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomUUID()}`;
}

export function backoffSeconds(attempt: number): number {
  const table = [1, 3, 10, 30];
  return table[Math.min(Math.max(0, attempt - 1), table.length - 1)];
}

export function pendingDraftCount(drafts: ExamDraftRecord[]): number {
  return drafts.filter((d) => d.status !== "synced").length;
}

export function pendingQueueCount(items: QueueItemRecord[]): number {
  return items.filter((i) => i.status !== "synced" && i.status !== "skipped").length;
}

export function queueLabel(status: QueueItemRecord["status"]): string {
  const labels: Record<QueueItemRecord["status"], string> = {
    queued: "Aguardando",
    syncing: "Enviando",
    synced: "Enviado",
    error: "Erro",
    skipped: "Ignorado",
  };
  return labels[status];
}

export function draftLabel(status: ExamDraftRecord["status"]): string {
  const labels: Record<ExamDraftRecord["status"], string> = {
    local: "Rascunho local",
    pending: "Na fila",
    syncing: "Enviando",
    synced: "Sincronizado",
    error: "Erro",
  };
  return labels[status];
}
