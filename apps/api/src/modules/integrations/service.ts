import { desc, eq } from "drizzle-orm";
import { db } from "../../db/client";
import { pacsImports, webhookDeliveries } from "../../db/schema";
import { logAudit } from "../../services/audit";

interface Actor {
  id: string;
  companyId: string;
}

export interface WebhookInput {
  provider: string;
  targetUrl: string;
  event: string;
  payload: Record<string, unknown>;
}

export async function listWebhooks(companyId: string) {
  return db.select().from(webhookDeliveries).where(eq(webhookDeliveries.companyId, companyId)).orderBy(desc(webhookDeliveries.createdAt));
}

export async function createWebhook(input: WebhookInput, actor: Actor) {
  const [created] = await db
    .insert(webhookDeliveries)
    .values({ companyId: actor.companyId, provider: input.provider, targetUrl: input.targetUrl, event: input.event, payload: input.payload, status: "pending" })
    .returning();

  let status = "delivered";
  let responseCode: number | null = null;
  let error: string | null = null;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const response = await fetch(input.targetUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-VetX-Ray-Event": input.event },
      body: JSON.stringify(input.payload),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    responseCode = response.status;
    if (!response.ok) status = "failed";
  } catch (err) {
    status = "failed";
    error = err instanceof Error ? err.message : "Falha ao entregar webhook";
  }

  const [updated] = await db
    .update(webhookDeliveries)
    .set({ status, responseCode, error, attemptedAt: new Date() })
    .where(eq(webhookDeliveries.id, created.id))
    .returning();

  await logAudit({ userId: actor.id, companyId: actor.companyId, action: "webhook_delivery", entity: "webhook_deliveries", entityId: updated.id, changes: { event: input.event, status } });
  return updated;
}

export async function listPacsImports(companyId: string) {
  return db.select().from(pacsImports).where(eq(pacsImports.companyId, companyId)).orderBy(desc(pacsImports.createdAt));
}

export interface PacsImportInput {
  source?: string;
  studyUid?: string | null;
  seriesUid?: string | null;
  patientId?: string | null;
  patientName?: string | null;
  description?: string | null;
  modality?: string | null;
  imageCount?: number;
  sizeBytes?: number;
  examId?: string | null;
}

export async function createPacsImport(input: PacsImportInput, actor: Actor) {
  const [row] = await db
    .insert(pacsImports)
    .values({
      companyId: actor.companyId,
      source: input.source ?? "manual",
      studyUid: input.studyUid ?? null,
      seriesUid: input.seriesUid ?? null,
      patientId: input.patientId ?? null,
      patientName: input.patientName ?? null,
      description: input.description ?? null,
      modality: input.modality ?? null,
      imageCount: input.imageCount ?? 0,
      sizeBytes: input.sizeBytes ?? 0,
      status: input.examId ? "imported" : "pending",
      examId: input.examId ?? null,
    })
    .returning();
  await logAudit({ userId: actor.id, companyId: actor.companyId, action: "pacs_import_register", entity: "pacs_imports", entityId: row.id, changes: input });
  return row;
}
