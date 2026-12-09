import { createHash } from "node:crypto";
import { and, desc, eq, gte, sql, sum, count, isNull, lte } from "drizzle-orm";
import { db } from "../../db/client";
import { auditLogs, backupJobs, exams, images, settings, storageHashChecks } from "../../db/schema";
import { env } from "../../config/env";
import { getObjectBuffer } from "../../services/storage";
import { logAudit } from "../../services/audit";

interface Actor {
  id: string;
  companyId: string;
}

export async function listAuditLogs(companyId: string, filters: { action?: string; entity?: string; userId?: string; from?: string; to?: string; limit?: number }) {
  const limit = Math.min(Number(filters.limit ?? 100), 500);
  const conditions = [eq(auditLogs.companyId, companyId)];
  if (filters.action) conditions.push(eq(auditLogs.action, filters.action));
  if (filters.entity) conditions.push(eq(auditLogs.entity, filters.entity));
  if (filters.userId) conditions.push(eq(auditLogs.userId, filters.userId));
  if (filters.from) conditions.push(gte(auditLogs.createdAt, new Date(filters.from)));
  if (filters.to) conditions.push(lte(auditLogs.createdAt, new Date(filters.to)));
  return db
    .select()
    .from(auditLogs)
    .where(and(...conditions))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
}

export function toCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const escape = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  return [headers.join(","), ...rows.map((row) => headers.map((header) => escape(row[header])).join(","))].join("\n");
}

export async function getSettings(companyId: string) {
  const rows = await db.select().from(settings).where(eq(settings.companyId, companyId));
  const values: Record<string, unknown> = {};
  for (const row of rows) values[row.key] = row.value;
  return values;
}

export async function putSetting(companyId: string, key: string, value: unknown, actor: Actor) {
  const [existing] = await db.select().from(settings).where(and(eq(settings.companyId, companyId), eq(settings.key, key))).limit(1);
  if (existing) {
    const [updated] = await db.update(settings).set({ value, updatedBy: actor.id, updatedAt: new Date() }).where(eq(settings.id, existing.id)).returning();
    await logAudit({ userId: actor.id, companyId, action: "settings_update", entity: "settings", entityId: existing.id, changes: { key, value } });
    return updated;
  }
  const [created] = await db.insert(settings).values({ companyId, key, value, updatedBy: actor.id }).returning();
  await logAudit({ userId: actor.id, companyId, action: "settings_create", entity: "settings", entityId: created.id, changes: { key, value } });
  return created;
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export async function dashboard(companyId: string) {
  const start = new Date();
  start.setMonth(start.getMonth() - 11);

  const examRows = await db
    .select({ month: sql<string>`to_char(${exams.examAt}, 'YYYY-MM')`, count: count() })
    .from(exams)
    .where(and(eq(exams.companyId, companyId), gte(exams.examAt, start)))
    .groupBy(sql`to_char(${exams.examAt}, 'YYYY-MM')`);

  const imageRows = await db
    .select({
      month: sql<string>`to_char(${images.uploadedAt}, 'YYYY-MM')`,
      count: count(),
      bytes: sum(images.sizeBytes),
    })
    .from(images)
    .innerJoin(exams, eq(images.examId, exams.id))
    .where(and(eq(exams.companyId, companyId), gte(images.uploadedAt, start), isNull(images.deletedAt)))
    .groupBy(sql`to_char(${images.uploadedAt}, 'YYYY-MM')`);

  const storage = await db
    .select({ bytes: sum(images.sizeBytes), files: count() })
    .from(images)
    .innerJoin(exams, eq(images.examId, exams.id))
    .where(and(eq(exams.companyId, companyId), isNull(images.deletedAt)));

  const months = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth() + index, 1);
    return monthKey(date);
  });

  const examSeries = months.map((month) => ({ month, count: Number(examRows.find((row) => row.month === month)?.count ?? 0) }));
  const imageSeries = months.map((month) => ({
    month,
    count: Number(imageRows.find((row) => row.month === month)?.count ?? 0),
    bytes: Number(imageRows.find((row) => row.month === month)?.bytes ?? 0),
  }));

  const activeBytes = Number(storage[0]?.bytes ?? 0);
  const activeFiles = Number(storage[0]?.files ?? 0);
  const monthlyBytes = imageSeries.reduce((total, row) => total + row.bytes, 0) / 12;
  const quotaBytes = env.STORAGE_QUOTA_BYTES;
  const usagePct = quotaBytes > 0 ? Math.round((activeBytes / quotaBytes) * 10000) / 100 : 0;

  return {
    examSeries,
    imageSeries,
    activeBytes,
    activeFiles,
    monthlyBytes: Math.round(monthlyBytes),
    projectedFiveYearBytes: Math.round(monthlyBytes * 60),
    quotaBytes,
    usagePct,
    quotaAlert: usagePct >= 80,
  };
}

export async function recordBackup(companyId: string, input: { fileName: string; sizeBytes: number; sha256?: string; status: "succeeded" | "failed"; note?: string; startedAt?: Date; finishedAt?: Date }) {
  const [row] = await db
    .insert(backupJobs)
    .values({
      companyId,
      kind: "database_dump",
      fileName: input.fileName,
      sizeBytes: input.sizeBytes,
      sha256: input.sha256,
      status: input.status,
      note: input.note,
      startedAt: input.startedAt ?? new Date(),
      finishedAt: input.finishedAt ?? new Date(),
    })
    .returning();
  return row;
}

export async function listBackups(companyId: string, limit = 30) {
  return db.select().from(backupJobs).where(eq(backupJobs.companyId, companyId)).orderBy(desc(backupJobs.createdAt)).limit(limit);
}

export async function runHashCheckSample(companyId: string, limit = 20) {
  const rows = await db
    .select({ image: images, examCompany: exams.companyId })
    .from(images)
    .innerJoin(exams, eq(images.examId, exams.id))
    .where(and(eq(exams.companyId, companyId), isNull(images.deletedAt), sql`${images.sha256} is not null`))
    .orderBy(desc(images.uploadedAt))
    .limit(limit);

  const results = [];
  for (const { image } of rows) {
    let status = "ok";
    let actualSha256: string | null = null;
    let note: string | null = null;
    try {
      const buffer = await getObjectBuffer(image.originalKey);
      actualSha256 = createHash("sha256").update(buffer).digest("hex");
      if (actualSha256 !== image.sha256) status = "mismatch";
    } catch (err) {
      status = "missing";
      note = err instanceof Error ? err.message : "Objeto não localizado";
    }
    const [record] = await db
      .insert(storageHashChecks)
      .values({ companyId, imageId: image.id, expectedSha256: image.sha256, actualSha256, status, note })
      .returning();
    results.push(record);
  }
  return results;
}

export async function listHashChecks(companyId: string, limit = 50) {
  return db.select().from(storageHashChecks).where(eq(storageHashChecks.companyId, companyId)).orderBy(desc(storageHashChecks.checkedAt)).limit(limit);
}
