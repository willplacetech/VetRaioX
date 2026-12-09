import { and, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { db } from "../../db/client";
import { users } from "../../db/schema";
import { hashPassword } from "../../utils/password";
import { AppError } from "../../utils/errors";
import { parsePagination } from "../../utils/pagination";
import { logAudit } from "../../services/audit";
import type { UserCreateInput, UserRole } from "@vet/shared";

const publicCols = {
  id: users.id,
  companyId: users.companyId,
  name: users.name,
  email: users.email,
  role: users.role,
  phone: users.phone,
  active: users.active,
  mustChangePassword: users.mustChangePassword,
  lastLoginAt: users.lastLoginAt,
  createdAt: users.createdAt,
};

export async function list(opts: {
  companyId: string;
  query: { page?: string; pageSize?: string; search?: string; role?: string };
}) {
  const { page, pageSize, limit, offset } = parsePagination(opts.query);
  const conds = [eq(users.companyId, opts.companyId), isNull(users.deletedAt)];
  if (opts.query.role) conds.push(eq(users.role, opts.query.role));
  if (opts.query.search) {
    const q = `%${opts.query.search}%`;
    conds.push(or(ilike(users.name, q), ilike(users.email, q))!);
  }

  const where = and(...conds);
  const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(users).where(where);
  const rows = await db
    .select(publicCols)
    .from(users)
    .where(where)
    .orderBy(desc(users.createdAt))
    .limit(limit)
    .offset(offset);

  return { data: rows, meta: { page, pageSize, total: Number(count) } };
}

export async function create(input: UserCreateInput, actor: { id: string; companyId: string }) {
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, input.email.trim().toLowerCase()))
    .limit(1);
  if (existing.length > 0) throw new AppError(409, "EMAIL_IN_USE", "E-mail já cadastrado");

  const passwordHash = await hashPassword(input.password);
  const [row] = await db
    .insert(users)
    .values({
      companyId: actor.companyId,
      name: input.name,
      email: input.email.trim().toLowerCase(),
      passwordHash,
      role: input.role as UserRole,
      phone: input.phone ?? null,
      mustChangePassword: true,
    })
    .returning(publicCols);

  await logAudit({
    userId: actor.id,
    companyId: actor.companyId,
    action: "create",
    entity: "users",
    entityId: row.id,
    changes: { name: row.name, role: row.role },
  });
  return row;
}

export async function get(id: string) {
  const [row] = await db.select(publicCols).from(users).where(eq(users.id, id)).limit(1);
  if (!row) throw new AppError(404, "USER_NOT_FOUND", "Usuário não encontrado");
  return row;
}

export async function update(
  id: string,
  data: { name?: string; phone?: string | null; role?: UserRole; active?: boolean },
  actor: { id: string }
) {
  await get(id);
  await db.update(users).set({ ...data, updatedAt: new Date() }).where(eq(users.id, id));
  await logAudit({
    userId: actor.id,
    action: "update",
    entity: "users",
    entityId: id,
    changes: data,
  });
  return get(id);
}

export async function softDelete(id: string, actor: { id: string }) {
  await get(id);
  await db
    .update(users)
    .set({ deletedAt: new Date(), active: false, updatedAt: new Date() })
    .where(eq(users.id, id));
  await logAudit({ userId: actor.id, action: "delete", entity: "users", entityId: id });
  return { message: "Usuário inativado" };
}
