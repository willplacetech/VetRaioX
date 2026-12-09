import { createHash, randomUUID } from "node:crypto";
import {
  and,
  count,
  desc,
  eq,
  gte,
  ilike,
  isNull,
  lte,
  sql,
} from "drizzle-orm";
import type { ExamCreateInput, ExamUpdateInput, ImageMetaInput } from "@vet/shared";
import { db } from "../../db/client";
import {
  clinics,
  exams,
  images,
  pets,
  protocolCounters,
  tutors,
  users,
  veterinarians,
} from "../../db/schema";
import { AppError } from "../../utils/errors";
import { parsePagination } from "../../utils/pagination";
import { logAudit } from "../../services/audit";
import { env } from "../../config/env";
import { examYear, formatProtocol, retentionDate } from "../../utils/retention";
import { extensionForKind, sniffDicom, sniffImageKind } from "../../utils/uploadMagic";
import { getObjectBuffer, objectKeys, putObject, signedDownloadUrl } from "../../services/storage";
import { parseDicomTags } from "../../services/dicom";
import { processRaster } from "../../services/imageProcessing";

interface Actor {
  id: string;
  companyId: string;
}

export interface ExamListQuery {
  page?: string;
  pageSize?: string;
  status?: string;
  clinicId?: string;
  veterinarianId?: string;
  petId?: string;
  q?: string;
  from?: string;
  to?: string;
}

async function nextProtocol(companyId: string, year: number): Promise<string> {
  const rows = await db
    .insert(protocolCounters)
    .values({ companyId, year, lastValue: 1 })
    .onConflictDoUpdate({
      target: [protocolCounters.companyId, protocolCounters.year],
      set: { lastValue: sql`${protocolCounters.lastValue} + 1` },
    })
    .returning({ value: protocolCounters.lastValue });
  return formatProtocol(year, rows[0].value);
}

export async function list(companyId: string, query: ExamListQuery) {
  const { limit, offset, page, pageSize } = parsePagination(query);
  const filters = [eq(exams.companyId, companyId)];
  if (query.status) filters.push(eq(exams.status, query.status));
  if (query.clinicId) filters.push(eq(exams.clinicId, query.clinicId));
  if (query.veterinarianId) filters.push(eq(exams.veterinarianId, query.veterinarianId));
  if (query.petId) filters.push(eq(exams.petId, query.petId));
  if (query.q) filters.push(ilike(exams.protocol, `%${query.q}%`));
  if (query.from) filters.push(gte(exams.examAt, new Date(`${query.from}T00:00:00.000Z`)));
  if (query.to) filters.push(lte(exams.examAt, new Date(`${query.to}T23:59:59.999Z`)));

  const [{ value: total }] = await db
    .select({ value: count() })
    .from(exams)
    .where(and(...filters));

  const data = await db
    .select({
      id: exams.id,
      protocol: exams.protocol,
      examAt: exams.examAt,
      status: exams.status,
      clinicName: clinics.name,
      veterinarianName: veterinarians.name,
      petName: pets.name,
      tutorName: tutors.name,
      retentionDueOn: exams.retentionDueOn,
      legalHold: exams.legalHold,
    })
    .from(exams)
    .leftJoin(pets, eq(exams.petId, pets.id))
    .leftJoin(tutors, eq(pets.tutorId, tutors.id))
    .leftJoin(clinics, eq(exams.clinicId, clinics.id))
    .leftJoin(veterinarians, eq(exams.veterinarianId, veterinarians.id))
    .where(and(...filters))
    .orderBy(desc(exams.examAt))
    .limit(limit)
    .offset(offset);

  return {
    data,
    meta: { page, pageSize, total: Number(total ?? 0) },
  };
}

export async function create(input: ExamCreateInput, actor: Actor) {
  const [pet] = await db
    .select()
    .from(pets)
    .where(eq(pets.id, input.petId))
    .limit(1);
  if (!pet || pet.companyId !== actor.companyId) {
    throw new AppError(404, "PET_NOT_FOUND", "Pet não encontrado");
  }
  const [clinic] = await db
    .select()
    .from(clinics)
    .where(and(eq(clinics.id, input.clinicId), eq(clinics.companyId, actor.companyId)))
    .limit(1);
  if (!clinic) throw new AppError(404, "CLINIC_NOT_FOUND", "Clínica não encontrada");
  const [vet] = await db
    .select()
    .from(veterinarians)
    .where(and(eq(veterinarians.id, input.veterinarianId), eq(veterinarians.companyId, actor.companyId)))
    .limit(1);
  if (!vet) throw new AppError(404, "VETERINARIAN_NOT_FOUND", "Veterinário não encontrado");

  const year = examYear(input.examAt);
  const protocol = await nextProtocol(actor.companyId, year);

  const [row] = await db
    .insert(exams)
    .values({
      companyId: actor.companyId,
      protocol,
      clinicId: input.clinicId,
      veterinarianId: input.veterinarianId,
      petId: input.petId,
      technicianId: actor.id,
      examAt: new Date(input.examAt),
      indication: input.indication ?? null,
      bodyRegion: input.bodyRegion ?? null,
      technicalNotes: input.technicalNotes ?? null,
      status: "realizado",
      retentionDueOn: retentionDate(input.examAt, env.RETENTION_YEARS),
      createdBy: actor.id,
    })
    .returning();

  await logAudit({
    userId: actor.id,
    companyId: actor.companyId,
    action: "create",
    entity: "exams",
    entityId: row.id,
    changes: { protocol: row.protocol, petId: row.petId },
  });

  return get(row.id);
}

export async function get(id: string) {
  const rows = await db
    .select({
      id: exams.id,
      protocol: exams.protocol,
      clinicId: exams.clinicId,
      veterinarianId: exams.veterinarianId,
      petId: exams.petId,
      technicianId: exams.technicianId,
      examAt: exams.examAt,
      indication: exams.indication,
      bodyRegion: exams.bodyRegion,
      technicalNotes: exams.technicalNotes,
      reportFindings: exams.reportFindings,
      reportImpression: exams.reportImpression,
      reportGuidance: exams.reportGuidance,
      reportVersion: exams.reportVersion,
      reportHash: exams.reportHash,
      reportSignature: exams.reportSignature,
      reportHistory: exams.reportHistory,
      reportedBy: exams.reportedBy,
      reportedAt: exams.reportedAt,
      status: exams.status,
      retentionDueOn: exams.retentionDueOn,
      legalHold: exams.legalHold,
      holdReason: exams.holdReason,
      createdAt: exams.createdAt,
      clinicName: clinics.name,
      veterinarianName: veterinarians.name,
      petName: pets.name,
      tutorName: tutors.name,
      technicianName: users.name,
    })
    .from(exams)
    .leftJoin(pets, eq(exams.petId, pets.id))
    .leftJoin(tutors, eq(pets.tutorId, tutors.id))
    .leftJoin(clinics, eq(exams.clinicId, clinics.id))
    .leftJoin(veterinarians, eq(exams.veterinarianId, veterinarians.id))
    .leftJoin(users, eq(exams.technicianId, users.id))
    .where(eq(exams.id, id))
    .limit(1);

  const row = rows[0];
  if (!row) throw new AppError(404, "EXAM_NOT_FOUND", "Exame não encontrado");

  const [{ value: imageCount }] = await db
    .select({ value: count() })
    .from(images)
    .where(and(eq(images.examId, id), isNull(images.deletedAt)));

  return { ...row, imageCount: Number(imageCount ?? 0) };
}

export async function update(id: string, input: ExamUpdateInput, actor: Actor) {
  const existing = await get(id);
  const allowedStatus = ["agendado", "realizado", "laudado", "arquivado"] as const;
  if (input.status && !allowedStatus.includes(input.status as (typeof allowedStatus)[number])) {
    throw new AppError(400, "INVALID_STATUS", "Status inválido");
  }

  await db
    .update(exams)
    .set({
      clinicId: input.clinicId,
      veterinarianId: input.veterinarianId,
      petId: input.petId,
      examAt: input.examAt ? new Date(input.examAt) : undefined,
      indication: input.indication ?? undefined,
      bodyRegion: input.bodyRegion ?? undefined,
      technicalNotes: input.technicalNotes ?? undefined,
      status: input.status,
      retentionDueOn: input.examAt
        ? retentionDate(input.examAt, env.RETENTION_YEARS)
        : undefined,
      updatedAt: new Date(),
    })
    .where(eq(exams.id, id));

  await logAudit({
    userId: actor.id,
    companyId: actor.companyId,
    action: "update",
    entity: "exams",
    entityId: id,
    changes: input,
  });

  return get(id);
}

export async function addImages(
  examId: string,
  files: Express.Multer.File[],
  actor: Actor
) {
  const exam = await get(examId);
  const created = [];

  for (const [index, file] of files.entries()) {
    const kind = sniffImageKind(file.buffer);
    const isDicom = !kind && sniffDicom(file.buffer);

    if (!kind && !isDicom) {
      throw new AppError(
        400,
        "INVALID_IMAGE",
        `Arquivo inválido: ${file.originalname}. Aceitos JPEG, PNG e DICOM (.dcm).`
      );
    }
    if (!isDicom && file.size > env.UPLOAD_IMAGE_MAX_MB * 1024 * 1024) {
      throw new AppError(413, "IMAGE_TOO_LARGE", `JPEG/PNG ultrapassa ${env.UPLOAD_IMAGE_MAX_MB} MB.`);
    }

    const imageId = randomUUID();
    const sha256 = createHash("sha256").update(file.buffer).digest("hex");

    if (isDicom) {
      const originalKey = `originals/dicom/exams/${examId}/${imageId}.dcm`;
      await putObject(originalKey, file.buffer, file.mimetype || "application/dicom");
      const parsed = parseDicomTags(file.buffer);
      const [image] = await db
        .insert(images)
        .values({
          examId,
          originalKey,
          webKey: null,
          thumbKey: null,
          format: "dicom",
          mimeType: file.mimetype || "application/dicom",
          originalFilename: file.originalname,
          sizeBytes: file.size,
          width: parsed.width,
          height: parsed.height,
          sha256,
          dicomTags: parsed.tags,
          sortOrder: index,
          status: parsed.width && parsed.height ? "pronta" : "pendente_processamento",
          uploadedBy: actor.id,
        })
        .returning();
      created.push(image);
      continue;
    }

    const ext = extensionForKind(kind!, file.originalname);
    const keys = objectKeys(examId, imageId, ext);
    await putObject(keys.original, file.buffer, file.mimetype);

    let webKey: string | null = null;
    let thumbKey: string | null = null;
    let width: number | null = null;
    let height: number | null = null;
    let status = "pendente_processamento";

    try {
      const processed = await processRaster(file.buffer);
      webKey = keys.web;
      thumbKey = keys.thumb;
      width = processed.width;
      height = processed.height;
      await putObject(keys.web, processed.web, "image/jpeg");
      await putObject(keys.thumb, processed.thumb, "image/jpeg");
      status = "pronta";
    } catch (err) {
      console.error("[IMAGE] falha ao gerar cópia web:", err);
    }

    const [image] = await db
      .insert(images)
      .values({
        examId,
        originalKey: keys.original,
        webKey,
        thumbKey,
        format: kind!,
        mimeType: file.mimetype,
        originalFilename: file.originalname,
        sizeBytes: file.size,
        width,
        height,
        sha256,
        sortOrder: index,
        status,
        uploadedBy: actor.id,
      })
      .returning();
    created.push(image);
  }

  await logAudit({
    userId: actor.id,
    companyId: actor.companyId,
    action: "upload_image",
    entity: "exams",
    entityId: examId,
    changes: { files: files.map((f) => f.originalname) },
  });

  return listImages(examId);
}

export async function listImages(examId: string) {
  await get(examId);
  const rows = await db
    .select()
    .from(images)
    .where(and(eq(images.examId, examId), isNull(images.deletedAt)))
    .orderBy(images.sortOrder);

  const withUrls = await Promise.all(
    rows.map(async (row) => ({
      ...row,
      urls: {
        thumb: row.thumbKey ? await signedDownloadUrl(row.thumbKey) : undefined,
        web: row.webKey ? await signedDownloadUrl(row.webKey) : undefined,
        original: await signedDownloadUrl(row.originalKey),
      },
    }))
  );
  return withUrls;
}

export async function getDicomImage(examId: string, imageId: string) {
  await get(examId);
  const [image] = await db
    .select()
    .from(images)
    .where(and(eq(images.id, imageId), eq(images.examId, examId), isNull(images.deletedAt)))
    .limit(1);
  if (!image) throw new AppError(404, "IMAGE_NOT_FOUND", "Imagem não encontrada");
  if (image.format !== "dicom") throw new AppError(400, "NOT_DICOM", "Esta imagem não é DICOM");
  const buffer = await getObjectBuffer(image.originalKey);
  return { image, buffer };
}

export async function updateImageMeta(imageId: string, meta: ImageMetaInput, actor: Actor) {
  const [image] = await db.select().from(images).where(eq(images.id, imageId)).limit(1);
  if (!image || image.deletedAt) throw new AppError(404, "IMAGE_NOT_FOUND", "Imagem não encontrada");

  await db
    .update(images)
    .set({
      bodySide: meta.bodySide ?? undefined,
      viewName: meta.viewName ?? undefined,
      sortOrder: meta.sortOrder,
    })
    .where(eq(images.id, imageId));

  await logAudit({
    userId: actor.id,
    action: "update_image_meta",
    entity: "images",
    entityId: imageId,
    changes: meta,
  });
  return db.select().from(images).where(eq(images.id, imageId)).limit(1);
}

export async function softDeleteImage(imageId: string, actor: Actor) {
  const [image] = await db.select().from(images).where(eq(images.id, imageId)).limit(1);
  if (!image || image.deletedAt) throw new AppError(404, "IMAGE_NOT_FOUND", "Imagem não encontrada");

  await db
    .update(images)
    .set({ deletedAt: new Date(), status: "removida" })
    .where(eq(images.id, imageId));

  await logAudit({
    userId: actor.id,
    action: "delete_image",
    entity: "images",
    entityId: imageId,
  });
  return { message: "Imagem marcada como removida; o arquivo original é preservado na retenção" };
}

export async function timelineByPet(petId: string, companyId: string) {
  const examsList = await db
    .select({
      id: exams.id,
      protocol: exams.protocol,
      examAt: exams.examAt,
      status: exams.status,
      clinicName: clinics.name,
      veterinarianName: veterinarians.name,
      indication: exams.indication,
      retentionDueOn: exams.retentionDueOn,
      legalHold: exams.legalHold,
    })
    .from(exams)
    .leftJoin(clinics, eq(exams.clinicId, clinics.id))
    .leftJoin(veterinarians, eq(exams.veterinarianId, veterinarians.id))
    .where(and(eq(exams.petId, petId), eq(exams.companyId, companyId)))
    .orderBy(desc(exams.examAt));

  return Promise.all(
    examsList.map(async (exam) => {
      const [{ value: imageCount }] = await db
        .select({ value: count() })
        .from(images)
        .where(and(eq(images.examId, exam.id), isNull(images.deletedAt)));
      return { ...exam, imageCount: Number(imageCount ?? 0) };
    })
  );
}
