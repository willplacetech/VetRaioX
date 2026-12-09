import { createHash } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../../db/client";
import { exams, reportTemplates } from "../../db/schema";
import { AppError } from "../../utils/errors";
import { logAudit } from "../../services/audit";
import type { ReportInput, ReportTemplateInput } from "@vet/shared";
import { get } from "./service";

interface ReportActor {
  id: string;
  companyId: string;
}

export async function saveReport(id: string, input: ReportInput, actor: ReportActor) {
  const [existing] = await db.select().from(exams).where(eq(exams.id, id)).limit(1);
  if (!existing) throw new AppError(404, "EXAM_NOT_FOUND", "Exame não encontrado");

  const history = Array.isArray(existing.reportHistory) ? existing.reportHistory : [];
  if (existing.reportVersion > 0) {
    history.push({
      version: existing.reportVersion,
      findings: existing.reportFindings,
      impression: existing.reportImpression,
      guidance: existing.reportGuidance,
      reportedBy: existing.reportedBy,
      reportedAt: existing.reportedAt,
      hash: existing.reportHash,
    });
  }

  const signedAt = new Date().toISOString();
  const hash = createHash("sha256")
    .update(
      JSON.stringify({
        findings: input.findings ?? "",
        impression: input.impression ?? "",
        guidance: input.guidance ?? "",
        userId: actor.id,
        signedAt,
      })
    )
    .digest("hex");

  await db
    .update(exams)
    .set({
      reportFindings: input.findings ?? null,
      reportImpression: input.impression ?? null,
      reportGuidance: input.guidance ?? null,
      reportVersion: existing.reportVersion + 1,
      reportHash: hash,
      reportSignature: { alg: "sha256", userId: actor.id, signedAt, hash },
      reportHistory: history,
      reportedBy: actor.id,
      reportedAt: new Date(),
      status: "laudado",
      updatedAt: new Date(),
    })
    .where(eq(exams.id, id));

  await logAudit({
    userId: actor.id,
    companyId: actor.companyId,
    action: "report_save",
    entity: "exams",
    entityId: id,
    changes: { version: existing.reportVersion + 1, hash },
  });

  return get(id);
}

export async function listReportTemplates(companyId: string) {
  return db
    .select()
    .from(reportTemplates)
    .where(and(eq(reportTemplates.companyId, companyId), eq(reportTemplates.active, true)))
    .orderBy(desc(reportTemplates.name));
}

export async function createReportTemplate(input: ReportTemplateInput, actor: ReportActor) {
  const [row] = await db
    .insert(reportTemplates)
    .values({
      companyId: actor.companyId,
      clinicId: input.clinicId ?? null,
      name: input.name,
      findingsTemplate: input.findingsTemplate ?? "",
      impressionTemplate: input.impressionTemplate ?? "",
      guidanceTemplate: input.guidanceTemplate ?? "",
      active: input.active ?? true,
      createdBy: actor.id,
    })
    .returning();
  await logAudit({
    userId: actor.id,
    companyId: actor.companyId,
    action: "create",
    entity: "report_templates",
    entityId: row.id,
    changes: { name: row.name },
  });
  return row;
}
