import { and, eq, isNull } from "drizzle-orm";
import { db } from "../../db/client";
import { pets, tutors } from "../../db/schema";
import { AppError } from "../../utils/errors";
import { logAudit } from "../../services/audit";
import type { PetInput } from "@vet/shared";

export async function list(companyId: string, tutorId?: string) {
  const conds = [eq(pets.companyId, companyId), isNull(pets.deletedAt)];
  if (tutorId) conds.push(eq(pets.tutorId, tutorId));
  return db.select().from(pets).where(and(...conds));
}

export async function create(tutorId: string, input: PetInput, actor: { id: string }) {
  const [tutor] = await db.select().from(tutors).where(eq(tutors.id, tutorId)).limit(1);
  if (!tutor || tutor.deletedAt) throw new AppError(404, "TUTOR_NOT_FOUND", "Tutor não encontrado");

  const [row] = await db
    .insert(pets)
    .values({
      companyId: tutor.companyId,
      tutorId,
      name: input.name,
      species: input.species ?? null,
      breed: input.breed ?? null,
      sex: input.sex ?? null,
      birthDate: input.birthDate || null,
      weightKg: input.weightKg ?? null,
      microchip: input.microchip ?? null,
      notes: input.notes ?? null,
      active: input.active ?? true,
    })
    .returning();

  await logAudit({ userId: actor.id, companyId: tutor.companyId, action: "create", entity: "pets", entityId: row.id, changes: { name: row.name, tutorId } });
  return row;
}

export async function get(id: string) {
  const [row] = await db.select().from(pets).where(eq(pets.id, id)).limit(1);
  if (!row || row.deletedAt) throw new AppError(404, "PET_NOT_FOUND", "Pet não encontrado");
  return row;
}

export async function update(id: string, input: Partial<PetInput>, actor: { id: string }) {
  await get(id);
  await db
    .update(pets)
    .set({
      name: input.name,
      species: input.species ?? undefined,
      breed: input.breed ?? undefined,
      sex: input.sex ?? undefined,
      birthDate: input.birthDate || undefined,
      weightKg: input.weightKg ?? undefined,
      microchip: input.microchip ?? undefined,
      notes: input.notes ?? undefined,
      active: input.active,
      updatedAt: new Date(),
    })
    .where(eq(pets.id, id));
  await logAudit({ userId: actor.id, action: "update", entity: "pets", entityId: id, changes: input });
  return get(id);
}

export async function softDelete(id: string, actor: { id: string }) {
  await get(id);
  await db.update(pets).set({ deletedAt: new Date(), active: false, updatedAt: new Date() }).where(eq(pets.id, id));
  await logAudit({ userId: actor.id, action: "delete", entity: "pets", entityId: id });
  return { message: "Pet inativado" };
}
