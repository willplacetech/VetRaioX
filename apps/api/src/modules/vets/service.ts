import { and, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { db } from "../../db/client";
import { veterinarians } from "../../db/schema";
import { AppError } from "../../utils/errors";
import { parsePagination } from "../../utils/pagination";
import { logAudit } from "../../services/audit";
import type { VetInput } from "@vet/shared";

export async function list(opts: {
  companyId: string;
  query: { page?: string; pageSize?: string; search?: string };
}) {
  const { page, pageSize, limit, offset } = parsePagination(opts.query);
  const conds = [eq(veterinarians.companyId, opts.companyId), isNull(veterinarians.deletedAt)];
  if (opts.query.search) {
    const q = `%${opts.query.search}%`;
    conds.push(or(ilike(veterinarians.name, q), ilike(veterinarians.crmv, q))!);
  }
  const where = and(...conds);
  const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(veterinarians).where(where);
  const rows = await db
    .select()
    .from(veterinarians)
    .where(where)
    .orderBy(desc(veterinarians.createdAt))
    .limit(limit)
    .offset(offset);
  return { data: rows, meta: { page, pageSize, total: Number(count) } };
}

export async function create(input: VetInput, actor: { id: string; companyId: string }) {
  const [row] = await db
    .insert(veterinarians)
    .values({
      companyId: actor.companyId,
      name: input.name,
      crmv: input.crmv ?? null,
      specialty: input.specialty ?? null,
      phone: input.phone ?? null,
      email: input.email || null,
      active: input.active ?? true,
    })
    .returning();
  await logAudit({ userId: actor.id, companyId: actor.companyId, action: "create", entity: "veterinarians", entityId: row.id, changes: { name: row.name, crmv: row.crmv } });
  return row;
}

export async function get(id: string) {
  const [row] = await db.select().from(veterinarians).where(eq(veterinarians.id, id)).limit(1);
  if (!row || row.deletedAt) throw new AppError(404, "VET_NOT_FOUND", "Veterinário não encontrado");
  return row;
}

export async function update(id: string, input: Partial<VetInput>, actor: { id: string }) {
  await get(id);
  await db
    .update(veterinarians)
    .set({ ...input, email: input.email || null, updatedAt: new Date() })
    .where(eq(veterinarians.id, id));
  await logAudit({ userId: actor.id, action: "update", entity: "veterinarians", entityId: id, changes: input });
  return get(id);
}

export async function softDelete(id: string, actor: { id: string }) {
  await get(id);
  await db.update(veterinarians).set({ deletedAt: new Date(), active: false, updatedAt: new Date() }).where(eq(veterinarians.id, id));
  await logAudit({ userId: actor.id, action: "delete", entity: "veterinarians", entityId: id });
  return { message: "Veterinário inativado" };
}
