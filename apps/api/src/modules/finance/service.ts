import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "../../db/client";
import { billingRecords, exams, serviceContracts } from "../../db/schema";
import { AppError } from "../../utils/errors";
import { logAudit } from "../../services/audit";

interface Actor {
  id: string;
  companyId: string;
}

export interface ContractInput {
  clinicId: string;
  planName: string;
  monthlyFeeCents?: number;
  perExamFeeCents?: number;
  active?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  notes?: string | null;
}

export async function listContracts(companyId: string) {
  return db.select().from(serviceContracts).where(eq(serviceContracts.companyId, companyId));
}

export async function createContract(input: ContractInput, actor: Actor) {
  const [row] = await db
    .insert(serviceContracts)
    .values({
      companyId: actor.companyId,
      clinicId: input.clinicId,
      planName: input.planName,
      monthlyFeeCents: input.monthlyFeeCents ?? 0,
      perExamFeeCents: input.perExamFeeCents ?? 0,
      active: input.active ?? true,
      startsAt: input.startsAt ?? null,
      endsAt: input.endsAt ?? null,
      notes: input.notes ?? null,
    })
    .returning();
  await logAudit({ userId: actor.id, companyId: actor.companyId, action: "contract_create", entity: "service_contracts", entityId: row.id, changes: input });
  return row;
}

export async function updateContract(id: string, input: Partial<ContractInput>, actor: Actor) {
  const [existing] = await db.select().from(serviceContracts).where(and(eq(serviceContracts.id, id), eq(serviceContracts.companyId, actor.companyId))).limit(1);
  if (!existing) throw new AppError(404, "CONTRACT_NOT_FOUND", "Contrato não encontrado");
  const [row] = await db
    .update(serviceContracts)
    .set({
      clinicId: input.clinicId,
      planName: input.planName,
      monthlyFeeCents: input.monthlyFeeCents,
      perExamFeeCents: input.perExamFeeCents,
      active: input.active,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      notes: input.notes,
      updatedAt: new Date(),
    })
    .where(eq(serviceContracts.id, id))
    .returning();
  await logAudit({ userId: actor.id, companyId: actor.companyId, action: "contract_update", entity: "service_contracts", entityId: id, changes: input });
  return row;
}

export async function listBilling(companyId: string, month?: string) {
  const conditions = [eq(billingRecords.companyId, companyId)];
  if (month) conditions.push(eq(billingRecords.periodMonth, month));
  return db
    .select({
      id: billingRecords.id,
      periodMonth: billingRecords.periodMonth,
      kind: billingRecords.kind,
      description: billingRecords.description,
      amountCents: billingRecords.amountCents,
      status: billingRecords.status,
      examId: billingRecords.examId,
      clinicId: billingRecords.clinicId,
      issuedAt: billingRecords.issuedAt,
    })
    .from(billingRecords)
    .where(and(...conditions))
    .orderBy(billingRecords.issuedAt);
}

export async function generateMonth(companyId: string, month: string, actor: Actor) {
  const start = new Date(`${month}-01T00:00:00.000Z`);
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);
  if (Number.isNaN(start.getTime())) throw new AppError(400, "INVALID_MONTH", "Use o formato YYYY-MM");

  const contracts = await db.select().from(serviceContracts).where(and(eq(serviceContracts.companyId, companyId), eq(serviceContracts.active, true)));
  const examRows = await db
    .select()
    .from(exams)
    .where(and(eq(exams.companyId, companyId), gte(exams.examAt, start), lte(exams.examAt, end)));

  const created = [];
  for (const contract of contracts) {
    const [monthlyExisting] = await db
      .select()
      .from(billingRecords)
      .where(and(eq(billingRecords.contractId, contract.id), eq(billingRecords.periodMonth, month), eq(billingRecords.kind, "mensalidade")))
      .limit(1);
    if (!monthlyExisting && contract.monthlyFeeCents > 0) {
      const [record] = await db
        .insert(billingRecords)
        .values({
          companyId,
          contractId: contract.id,
          clinicId: contract.clinicId,
          periodMonth: month,
          kind: "mensalidade",
          description: `Mensalidade ${contract.planName}`,
          amountCents: contract.monthlyFeeCents,
          status: "emitido",
        })
        .returning();
      created.push(record);
    }

    for (const exam of examRows.filter((item) => item.clinicId === contract.clinicId)) {
      const [existing] = await db
        .select()
        .from(billingRecords)
        .where(and(eq(billingRecords.examId, exam.id), eq(billingRecords.kind, "exame")))
        .limit(1);
      if (!existing && contract.perExamFeeCents > 0) {
        const [record] = await db
          .insert(billingRecords)
          .values({
            companyId,
            contractId: contract.id,
            clinicId: contract.clinicId,
            examId: exam.id,
            periodMonth: month,
            kind: "exame",
            description: `Exame ${exam.protocol}`,
            amountCents: contract.perExamFeeCents,
            status: "emitido",
          })
          .returning();
        created.push(record);
      }
    }
  }

  await logAudit({ userId: actor.id, companyId, action: "billing_generate", entity: "billing_records", changes: { month, records: created.length } });
  return { month, generated: created.length, records: created };
}
