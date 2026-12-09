import { createHash } from "node:crypto";
import { and, desc, eq, isNull, lte, sum, count } from "drizzle-orm";
import { db } from "../../db/client";
import {
  backupJobs,
  clinics,
  destructionRecords,
  exams,
  images,
  notifications,
  pets,
  tutors,
} from "../../db/schema";
import { AppError } from "../../utils/errors";
import { logAudit } from "../../services/audit";
import { removeObject } from "../../services/storage";

interface Actor {
  id: string;
  companyId: string;
}

export interface DestructionInput {
  reason?: string;
}

function hashJson(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export async function listDue(companyId: string, daysAhead = 90) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + daysAhead);

  const rows = await db
    .select({
      id: exams.id,
      protocol: exams.protocol,
      clinicName: clinics.name,
      petName: pets.name,
      tutorName: tutors.name,
      examAt: exams.examAt,
      retentionDueOn: exams.retentionDueOn,
      legalHold: exams.legalHold,
      holdReason: exams.holdReason,
      status: exams.status,
      fileCount: count(images.id),
      totalBytes: sum(images.sizeBytes),
    })
    .from(exams)
    .leftJoin(clinics, eq(exams.clinicId, clinics.id))
    .leftJoin(pets, eq(exams.petId, pets.id))
    .leftJoin(tutors, eq(pets.tutorId, tutors.id))
    .leftJoin(images, and(eq(images.examId, exams.id), isNull(images.deletedAt)))
    .where(
      and(
        eq(exams.companyId, companyId),
        eq(exams.legalHold, false),
        lte(exams.retentionDueOn, cutoff.toISOString().slice(0, 10))
      )
    )
    .groupBy(exams.id, clinics.name, pets.name, tutors.name)
    .orderBy(exams.retentionDueOn);

  return rows.map((row) => ({
    ...row,
    fileCount: Number(row.fileCount ?? 0),
    totalBytes: Number(row.totalBytes ?? 0),
  }));
}

export async function listHolds(companyId: string) {
  return db
    .select({
      id: exams.id,
      protocol: exams.protocol,
      clinicName: clinics.name,
      petName: pets.name,
      tutorName: tutors.name,
      examAt: exams.examAt,
      retentionDueOn: exams.retentionDueOn,
      holdReason: exams.holdReason,
      status: exams.status,
    })
    .from(exams)
    .leftJoin(clinics, eq(exams.clinicId, clinics.id))
    .leftJoin(pets, eq(exams.petId, pets.id))
    .leftJoin(tutors, eq(pets.tutorId, tutors.id))
    .where(and(eq(exams.companyId, companyId), eq(exams.legalHold, true)))
    .orderBy(exams.retentionDueOn);
}

export async function summary(companyId: string) {
  const [due] = await db
    .select({ value: count() })
    .from(exams)
    .where(and(eq(exams.companyId, companyId), eq(exams.legalHold, false), lte(exams.retentionDueOn, new Date().toISOString().slice(0, 10))));
  const [held] = await db
    .select({ value: count() })
    .from(exams)
    .where(and(eq(exams.companyId, companyId), eq(exams.legalHold, true)));
  const [storage] = await db
    .select({ bytes: sum(images.sizeBytes), files: count() })
    .from(images)
    .innerJoin(exams, eq(images.examId, exams.id))
    .where(and(eq(exams.companyId, companyId), isNull(images.deletedAt)));

  return {
    dueToday: Number(due?.value ?? 0),
    legalHolds: Number(held?.value ?? 0),
    activeFiles: Number(storage?.files ?? 0),
    activeBytes: Number(storage?.bytes ?? 0),
  };
}

export async function requestDestruction(examId: string, input: DestructionInput, actor: Actor) {
  const [exam] = await db.select().from(exams).where(and(eq(exams.id, examId), eq(exams.companyId, actor.companyId))).limit(1);
  if (!exam) throw new AppError(404, "EXAM_NOT_FOUND", "Exame não encontrado");
  if (exam.legalHold) throw new AppError(409, "LEGAL_HOLD", "Exame em retenção legal; destruição não pode ser solicitada.");

  const files = await db
    .select({ id: images.id, sizeBytes: images.sizeBytes, originalKey: images.originalKey })
    .from(images)
    .where(and(eq(images.examId, examId), isNull(images.deletedAt)));

  const [record] = await db
    .insert(destructionRecords)
    .values({
      companyId: actor.companyId,
      examId,
      status: "pending_approval",
      reason: input.reason ?? null,
      requestedBy: actor.id,
      fileCount: files.length,
      totalBytes: files.reduce((total, file) => total + Number(file.sizeBytes), 0),
    })
    .returning();

  await logAudit({ userId: actor.id, companyId: actor.companyId, action: "destruction_request", entity: "exams", entityId: examId, changes: { recordId: record.id } });
  return record;
}

export async function approveDestruction(recordId: string, actor: Actor) {
  const [record] = await db.select().from(destructionRecords).where(and(eq(destructionRecords.id, recordId), eq(destructionRecords.companyId, actor.companyId))).limit(1);
  if (!record) throw new AppError(404, "RECORD_NOT_FOUND", "Registro não encontrado");
  if (record.status !== "pending_approval") throw new AppError(409, "INVALID_STATUS", "Só registros pendentes podem ser aprovados");

  const [exam] = await db.select().from(exams).where(eq(exams.id, record.examId)).limit(1);
  if (exam?.legalHold) throw new AppError(409, "LEGAL_HOLD", "Exame entrou em hold e a aprovação foi bloqueada");

  const [updated] = await db
    .update(destructionRecords)
    .set({ status: "approved", approvedBy: actor.id, approvedAt: new Date(), updatedAt: new Date() })
    .where(eq(destructionRecords.id, recordId))
    .returning();
  await logAudit({ userId: actor.id, companyId: actor.companyId, action: "destruction_approve", entity: "destruction_records", entityId: recordId });
  return updated;
}

export async function executeDestruction(recordId: string, actor: Actor) {
  const [record] = await db.select().from(destructionRecords).where(and(eq(destructionRecords.id, recordId), eq(destructionRecords.companyId, actor.companyId))).limit(1);
  if (!record) throw new AppError(404, "RECORD_NOT_FOUND", "Registro não encontrado");
  if (record.status !== "approved") throw new AppError(409, "INVALID_STATUS", "O registro precisa ser aprovado antes da execução");

  const [exam] = await db.select().from(exams).where(eq(exams.id, record.examId)).limit(1);
  if (!exam) throw new AppError(404, "EXAM_NOT_FOUND", "Exame não encontrado");
  if (exam.legalHold) throw new AppError(409, "LEGAL_HOLD", "Exame em hold; execução bloqueada");

  const [latestBackup] = await db
    .select()
    .from(backupJobs)
    .where(and(eq(backupJobs.companyId, actor.companyId), eq(backupJobs.status, "succeeded")))
    .orderBy(desc(backupJobs.finishedAt))
    .limit(1);
  const backupTime = latestBackup ? new Date(latestBackup.finishedAt ?? latestBackup.createdAt).getTime() : 0;
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  if (!latestBackup || backupTime < sevenDaysAgo) {
    throw new AppError(409, "BACKUP_REQUIRED", "É necessário um backup bem-sucedido nos últimos 7 dias antes de executar o descarte.");
  }

  const files = await db
    .select()
    .from(images)
    .where(and(eq(images.examId, record.examId), isNull(images.deletedAt)));

  const removed: string[] = [];
  for (const file of files) {
    await removeObject(file.originalKey);
    removed.push(file.originalKey);
    await db.update(images).set({ deletedAt: new Date(), status: "removida" }).where(eq(images.id, file.id));
  }

  await db.update(exams).set({ status: "arquivado", archivedAt: new Date(), updatedAt: new Date() }).where(eq(exams.id, exam.id));

  const executedAt = new Date().toISOString();
  const recordHash = hashJson({
    examId: exam.id,
    protocol: exam.protocol,
    fileCount: files.length,
    totalBytes: files.reduce((total, file) => total + Number(file.sizeBytes), 0),
    requestedBy: record.requestedBy,
    approvedBy: record.approvedBy,
    executedBy: actor.id,
    executedAt,
    removed,
  });

  const [updated] = await db
    .update(destructionRecords)
    .set({
      status: "executed",
      executedBy: actor.id,
      executedAt: new Date(),
      fileCount: files.length,
      totalBytes: files.reduce((total, file) => total + Number(file.sizeBytes), 0),
      recordHash,
      certificateHash: recordHash,
      metadata: { removedKeys: removed, executedAt },
      updatedAt: new Date(),
    })
    .where(eq(destructionRecords.id, recordId))
    .returning();

  await logAudit({ userId: actor.id, companyId: actor.companyId, action: "destruction_execute", entity: "exams", entityId: exam.id, changes: { recordId, recordHash, fileCount: files.length } });
  return updated;
}

export async function setLegalHold(examId: string, hold: boolean, reason: string | null, actor: Actor) {
  const [exam] = await db.select().from(exams).where(and(eq(exams.id, examId), eq(exams.companyId, actor.companyId))).limit(1);
  if (!exam) throw new AppError(404, "EXAM_NOT_FOUND", "Exame não encontrado");

  const [updated] = await db
    .update(exams)
    .set({ legalHold: hold, holdReason: hold ? reason : null, updatedAt: new Date() })
    .where(eq(exams.id, examId))
    .returning();

  await logAudit({
    userId: actor.id,
    companyId: actor.companyId,
    action: hold ? "legal_hold_add" : "legal_hold_remove",
    entity: "exams",
    entityId: examId,
    changes: { reason },
  });
  return updated;
}

export async function listDestructions(companyId: string) {
  return db
    .select({
      id: destructionRecords.id,
      examId: destructionRecords.examId,
      status: destructionRecords.status,
      reason: destructionRecords.reason,
      fileCount: destructionRecords.fileCount,
      totalBytes: destructionRecords.totalBytes,
      recordHash: destructionRecords.recordHash,
      certificateHash: destructionRecords.certificateHash,
      requestedBy: destructionRecords.requestedBy,
      approvedBy: destructionRecords.approvedBy,
      executedBy: destructionRecords.executedBy,
      requestedAt: destructionRecords.createdAt,
      approvedAt: destructionRecords.approvedAt,
      executedAt: destructionRecords.executedAt,
      protocol: exams.protocol,
      petName: pets.name,
    })
    .from(destructionRecords)
    .innerJoin(exams, eq(destructionRecords.examId, exams.id))
    .leftJoin(pets, eq(exams.petId, pets.id))
    .where(eq(destructionRecords.companyId, companyId))
    .orderBy(desc(destructionRecords.createdAt));
}

export async function runRetentionScan(companyId: string) {
  const due = await listDue(companyId, 90);
  for (const exam of due) {
    await db.insert(notifications).values({
      companyId,
      type: "retention_due_soon",
      title: `Retenção próxima: ${exam.protocol}`,
      body: `Vence em ${exam.retentionDueOn}; ${exam.fileCount} arquivo(s), ${exam.totalBytes} bytes.`,
    });
  }
  return { scannedAt: new Date().toISOString(), dueSoon: due.length, items: due };
}
