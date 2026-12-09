import { and, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { db } from "../../db/client";
import { pets, tutors } from "../../db/schema";
import { AppError } from "../../utils/errors";
import { parsePagination } from "../../utils/pagination";
import { logAudit } from "../../services/audit";
import type { TutorInput } from "@vet/shared";

export async function list(opts: {
  companyId: string;
  query: { page?: string; pageSize?: string; search?: string };
}) {
  const { page, pageSize, limit, offset } = parsePagination(opts.query);
  const conds = [eq(tutors.companyId, opts.companyId), isNull(tutors.deletedAt)];
  if (opts.query.search) {
    const q = `%${opts.query.search}%`;
    conds.push(or(ilike(tutors.name, q), ilike(tutors.cpfCnpj, q), ilike(tutors.phone, q))!);
  }
  const where = and(...conds);
  const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(tutors).where(where);
  const rows = await db
    .select()
    .from(tutors)
    .where(where)
    .orderBy(desc(tutors.createdAt))
    .limit(limit)
    .offset(offset);
  return { data: rows, meta: { page, pageSize, total: Number(count) } };
}

export async function create(input: TutorInput, actor: { id: string; companyId: string }) {
  const [row] = await db
    .insert(tutors)
    .values({
      companyId: actor.companyId,
      name: input.name,
      cpfCnpj: input.cpfCnpj ?? null,
      phone: input.phone ?? null,
      email: input.email || null,
      notes: input.notes ?? null,
      active: input.active ?? true,
    })
    .returning();
  await logAudit({ userId: actor.id, companyId: actor.companyId, action: "create", entity: "tutors", entityId: row.id, changes: { name: row.name } });
  return row;
}

export async function get(id: string) {
  const [row] = await db.select().from(tutors).where(eq(tutors.id, id)).limit(1);
  if (!row || row.deletedAt) throw new AppError(404, "TUTOR_NOT_FOUND", "Tutor não encontrado");
  return row;
}

export async function update(id: string, input: Partial<TutorInput>, actor: { id: string }) {
  await get(id);
  await db
    .update(tutors)
    .set({ ...input, email: input.email || null, updatedAt: new Date() })
    .where(eq(tutors.id, id));
  await logAudit({ userId: actor.id, action: "update", entity: "tutors", entityId: id, changes: input });
  return get(id);
}

export async function softDelete(id: string, actor: { id: string }) {
  await get(id);
  await db.update(tutors).set({ deletedAt: new Date(), active: false, updatedAt: new Date() }).where(eq(tutors.id, id));
  await logAudit({ userId: actor.id, action: "delete", entity: "tutors", entityId: id });
  return { message: "Tutor inativado" };
}

export async function listPets(tutorId: string) {
  await get(tutorId);
  return db.select().from(pets).where(and(eq(pets.tutorId, tutorId), isNull(pets.deletedAt)));
}
