import { createHash, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "../../db/client";
import { exams, invitations, images, pets, tutors } from "../../db/schema";
import { AppError } from "../../utils/errors";
import { listImages } from "../exams/service";
import { logAudit } from "../../services/audit";

interface Actor {
  id: string;
  companyId: string;
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createInvitation(tutorId: string, actor: Actor, expiresDays = 7) {
  const [tutor] = await db.select().from(tutors).where(and(eq(tutors.id, tutorId), eq(tutors.companyId, actor.companyId))).limit(1);
  if (!tutor) throw new AppError(404, "TUTOR_NOT_FOUND", "Tutor não encontrado");

  const token = randomUUID();
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + expiresDays);

  const [row] = await db
    .insert(invitations)
    .values({
      companyId: actor.companyId,
      tutorId,
      createdBy: actor.id,
      tokenHash: hashToken(token),
      email: tutor.email,
      expiresAt,
      consentTermVersion: "LGPD-VETXR-1.0",
    })
    .returning();

  await logAudit({ userId: actor.id, companyId: actor.companyId, action: "portal_invite_create", entity: "tutors", entityId: tutorId, changes: { invitationId: row.id } });
  return { ...row, token, inviteUrl: `/convite/${token}` };
}

async function findValidInvitation(token: string) {
  const [row] = await db
    .select()
    .from(invitations)
    .where(eq(invitations.tokenHash, hashToken(token)))
    .limit(1);
  if (!row || row.revokedAt) throw new AppError(404, "INVITE_NOT_FOUND", "Convite não encontrado ou revogado");
  if (row.expiresAt <= new Date()) throw new AppError(410, "INVITE_EXPIRED", "Convite expirado");
  return row;
}

export async function publicInvitation(token: string) {
  const row = await findValidInvitation(token);
  const [tutor] = await db.select().from(tutors).where(eq(tutors.id, row.tutorId)).limit(1);
  const petRows = await db.select().from(pets).where(and(eq(pets.tutorId, row.tutorId), eq(pets.active, true)));

  const consented = Boolean(row.acceptedAt);
  const petsWithExams = [];
  for (const pet of petRows) {
    const examRows = await db
      .select({
        id: exams.id,
        protocol: exams.protocol,
        examAt: exams.examAt,
        status: exams.status,
        reportImpression: exams.reportImpression,
        retentionDueOn: exams.retentionDueOn,
      })
      .from(exams)
      .where(and(eq(exams.petId, pet.id), eq(exams.companyId, row.companyId)))
      .orderBy(exams.examAt);

    const examsWithImages = [];
    for (const exam of examRows) {
      const imageList = consented ? await listImages(exam.id) : [];
      examsWithImages.push({
        ...exam,
        reportImpression: consented ? exam.reportImpression : null,
        images: imageList.map((image) => ({
          id: image.id,
          filename: image.originalFilename,
          format: image.format,
          url: image.urls?.thumb ?? image.urls?.web ?? image.urls?.original,
        })),
      });
    }
    petsWithExams.push({ ...pet, exams: examsWithImages });
  }

  return {
    invitation: { id: row.id, expiresAt: row.expiresAt, acceptedAt: row.acceptedAt, consentTermVersion: row.consentTermVersion },
    tutor: tutor ? { name: tutor.name, phone: tutor.phone, email: tutor.email } : null,
    pets: petsWithExams,
  };
}

export async function acceptInvitation(token: string, consentGiven: boolean) {
  const row = await findValidInvitation(token);
  if (!consentGiven) throw new AppError(400, "CONSENT_REQUIRED", "É necessário aceitar o termo de consentimento");
  const [updated] = await db
    .update(invitations)
    .set({ acceptedAt: new Date(), consentGivenAt: new Date() })
    .where(eq(invitations.id, row.id))
    .returning();
  await db.update(tutors).set({ consentTermVersion: row.consentTermVersion, consentGivenAt: new Date() }).where(eq(tutors.id, row.tutorId));
  return updated;
}

export async function listInvitations(companyId: string) {
  return db.select().from(invitations).where(eq(invitations.companyId, companyId)).orderBy(invitations.createdAt);
}
