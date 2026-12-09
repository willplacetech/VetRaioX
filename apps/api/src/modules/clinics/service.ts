import { and, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { db } from "../../db/client";
import { clinicVeterinarians, clinics, veterinarians } from "../../db/schema";
import { AppError } from "../../utils/errors";
import { parsePagination } from "../../utils/pagination";
import { logAudit } from "../../services/audit";
import type { ClinicInput } from "@vet/shared";

export async function list(opts: {
  companyId: string;
  query: { page?: string; pageSize?: string; search?: string };
}) {
  const { page, pageSize, limit, offset } = parsePagination(opts.query);
  const conds = [eq(clinics.companyId, opts.companyId), isNull(clinics.deletedAt)];
  if (opts.query.search) {
    const q = `%${opts.query.search}%`;
    conds.push(or(ilike(clinics.name, q), ilike(clinics.cnpj, q))!);
  }
  const where = and(...conds);
  const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(clinics).where(where);
  const rows = await db
    .select()
    .from(clinics)
    .where(where)
    .orderBy(desc(clinics.createdAt))
    .limit(limit)
    .offset(offset);
  return { data: rows, meta: { page, pageSize, total: Number(count) } };
}

export async function create(input: ClinicInput, actor: { id: string; companyId: string }) {
  const [row] = await db
    .insert(clinics)
    .values({
      companyId: actor.companyId,
      name: input.name,
      legalName: input.legalName ?? null,
      cnpj: input.cnpj ?? null,
      phone: input.phone ?? null,
      email: input.email || null,
      responsible: input.responsible ?? null,
      notes: input.notes ?? null,
      active: input.active ?? true,
    })
    .returning();
  await logAudit({ userId: actor.id, companyId: actor.companyId, action: "create", entity: "clinics", entityId: row.id, changes: { name: row.name } });
  return row;
}

export async function get(id: string) {
  const [row] = await db.select().from(clinics).where(eq(clinics.id, id)).limit(1);
  if (!row || row.deletedAt) throw new AppError(404, "CLINIC_NOT_FOUND", "Clínica não encontrada");
  return row;
}

export async function update(id: string, input: Partial<ClinicInput>, actor: { id: string }) {
  await get(id);
  await db
    .update(clinics)
    .set({
      name: input.name ?? undefined,
      legalName: input.legalName ?? undefined,
      cnpj: input.cnpj ?? undefined,
      phone: input.phone ?? undefined,
      email: input.email ?? undefined,
      responsible: input.responsible ?? undefined,
      notes: input.notes ?? undefined,
      active: input.active ?? undefined,
      updatedAt: new Date(),
    })
    .where(eq(clinics.id, id));
  await logAudit({ userId: actor.id, action: "update", entity: "clinics", entityId: id, changes: input });
  return get(id);
}

export async function softDelete(id: string, actor: { id: string }) {
  await get(id);
  await db.update(clinics).set({ deletedAt: new Date(), active: false, updatedAt: new Date() }).where(eq(clinics.id, id));
  await logAudit({ userId: actor.id, action: "delete", entity: "clinics", entityId: id });
  return { message: "Clínica inativada" };
}

export async function listVets(clinicId: string) {
  await get(clinicId);
  return db
    .select({
      id: veterinarians.id,
      name: veterinarians.name,
      crmv: veterinarians.crmv,
      specialty: veterinarians.specialty,
      phone: veterinarians.phone,
      active: clinicVeterinarians.active,
    })
    .from(clinicVeterinarians)
    .innerJoin(veterinarians, eq(clinicVeterinarians.veterinarianId, veterinarians.id))
    .where(eq(clinicVeterinarians.clinicId, clinicId));
}

export async function linkVet(clinicId: string, veterinarianId: string, actor: { id: string }) {
  await get(clinicId);
  const [vet] = await db.select().from(veterinarians).where(eq(veterinarians.id, veterinarianId)).limit(1);
  if (!vet) throw new AppError(404, "VET_NOT_FOUND", "Veterinário não encontrado");

  await db
    .insert(clinicVeterinarians)
    .values({ clinicId, veterinarianId, active: true })
    .onConflictDoUpdate({ target: [clinicVeterinarians.clinicId, clinicVeterinarians.veterinarianId], set: { active: true } });
  await logAudit({ userId: actor.id, action: "link_vet", entity: "clinics", entityId: clinicId, changes: { veterinarianId } });
  return { message: "Vinculado com sucesso" };
}

export async function unlinkVet(clinicId: string, veterinarianId: string, actor: { id: string }) {
  await get(clinicId);
  await db
    .update(clinicVeterinarians)
    .set({ active: false })
    .where(and(eq(clinicVeterinarians.clinicId, clinicId), eq(clinicVeterinarians.veterinarianId, veterinarianId)));
  await logAudit({ userId: actor.id, action: "unlink_vet", entity: "clinics", entityId: clinicId, changes: { veterinarianId } });
  return { message: "Vínculo removido" };
}
