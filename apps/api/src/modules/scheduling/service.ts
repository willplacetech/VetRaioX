import { and, desc, eq, gte, lte } from "drizzle-orm";
import { db } from "../../db/client";
import { appointments, clinics, pets, tutors, veterinarians } from "../../db/schema";
import { AppError } from "../../utils/errors";
import { logAudit } from "../../services/audit";

interface Actor {
  id: string;
  companyId: string;
}

export interface AppointmentInput {
  clinicId: string;
  veterinarianId?: string | null;
  tutorId: string;
  petId: string;
  scheduledAt: string;
  status?: string;
  reason?: string | null;
  notes?: string | null;
}

export async function list(companyId: string, filters: { clinicId?: string; status?: string; from?: string; to?: string }) {
  const conditions = [eq(appointments.companyId, companyId)];
  if (filters.clinicId) conditions.push(eq(appointments.clinicId, filters.clinicId));
  if (filters.status) conditions.push(eq(appointments.status, filters.status));
  if (filters.from) conditions.push(gte(appointments.scheduledAt, new Date(filters.from)));
  if (filters.to) conditions.push(lte(appointments.scheduledAt, new Date(filters.to)));

  return db
    .select({
      id: appointments.id,
      clinicId: appointments.clinicId,
      clinicName: clinics.name,
      veterinarianId: appointments.veterinarianId,
      veterinarianName: veterinarians.name,
      tutorId: appointments.tutorId,
      tutorName: tutors.name,
      petId: appointments.petId,
      petName: pets.name,
      scheduledAt: appointments.scheduledAt,
      status: appointments.status,
      reason: appointments.reason,
      notes: appointments.notes,
      reminderSentAt: appointments.reminderSentAt,
    })
    .from(appointments)
    .leftJoin(clinics, eq(appointments.clinicId, clinics.id))
    .leftJoin(veterinarians, eq(appointments.veterinarianId, veterinarians.id))
    .leftJoin(tutors, eq(appointments.tutorId, tutors.id))
    .leftJoin(pets, eq(appointments.petId, pets.id))
    .where(and(...conditions))
    .orderBy(appointments.scheduledAt);
}

export async function create(input: AppointmentInput, actor: Actor) {
  const [row] = await db
    .insert(appointments)
    .values({
      companyId: actor.companyId,
      clinicId: input.clinicId,
      veterinarianId: input.veterinarianId ?? null,
      tutorId: input.tutorId,
      petId: input.petId,
      scheduledAt: new Date(input.scheduledAt),
      status: input.status ?? "agendado",
      reason: input.reason ?? null,
      notes: input.notes ?? null,
      createdBy: actor.id,
    })
    .returning();
  await logAudit({ userId: actor.id, companyId: actor.companyId, action: "appointment_create", entity: "appointments", entityId: row.id, changes: input });
  return row;
}

export async function update(id: string, input: Partial<AppointmentInput>, actor: Actor) {
  const [existing] = await db.select().from(appointments).where(and(eq(appointments.id, id), eq(appointments.companyId, actor.companyId))).limit(1);
  if (!existing) throw new AppError(404, "APPOINTMENT_NOT_FOUND", "Agendamento não encontrado");
  const [row] = await db
    .update(appointments)
    .set({
      clinicId: input.clinicId,
      veterinarianId: input.veterinarianId,
      tutorId: input.tutorId,
      petId: input.petId,
      scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : undefined,
      status: input.status,
      reason: input.reason,
      notes: input.notes,
      updatedAt: new Date(),
    })
    .where(eq(appointments.id, id))
    .returning();
  await logAudit({ userId: actor.id, companyId: actor.companyId, action: "appointment_update", entity: "appointments", entityId: id, changes: input });
  return row;
}
