import type { Response } from "express";
import PDFDocument from "pdfkit";
import { eq, and, isNull } from "drizzle-orm";
import { db } from "../db/client";
import { exams, images, pets, tutors, clinics, veterinarians, users } from "../db/schema";
import { AppError } from "../utils/errors";
import { getObjectBuffer } from "./storage";

type PdfDoc = InstanceType<typeof PDFDocument>;

function footer(doc: PdfDoc, examProtocol: string) {
  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i += 1) {
    doc.switchToPage(i);
    doc
      .fontSize(8)
      .fillColor("#64748b")
      .text(`VetX-Ray — ${examProtocol} — documento para retenção de 5 anos`, 48, doc.page.height - 32, {
        align: "center",
      });
  }
}

export async function streamExamPdf(res: Response, examId: string): Promise<void> {
  const rows = await db
    .select({
      exam: exams,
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
    .where(eq(exams.id, examId))
    .limit(1);

  const row = rows[0];
  if (!row) throw new AppError(404, "EXAM_NOT_FOUND", "Exame não encontrado");
  const exam = row.exam;

  const imageRows = await db
    .select()
    .from(images)
    .where(and(eq(images.examId, examId), isNull(images.deletedAt)))
    .orderBy(images.sortOrder);

  const doc = new PDFDocument({ margin: 48, size: "A4", info: { Title: `Laudo ${exam.protocol}` } });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="vetxray-${exam.protocol}.pdf"`);
  doc.pipe(res);

  doc.fontSize(18).fillColor("#14532d").text("VetX-Ray — Prontuário de raio-x veterinário", { align: "center" });
  doc.moveDown(0.4);
  doc.fontSize(12).fillColor("#0f172a").text(`Protocolo: ${exam.protocol}`, { align: "center" });
  doc.moveDown(0.8);

  const line = (label: string, value?: string | null) => {
    doc.fontSize(10).fillColor("#334155").text(`${label}: `, { continued: true }).fillColor("#0f172a").text(value || "—");
  };

  line("Clínica", row.clinicName);
  line("Veterinário", row.veterinarianName);
  line("Tutor", row.tutorName);
  line("Pet", row.petName);
  line("Técnico responsável", row.technicianName);
  line("Data da captura", new Date(exam.examAt).toLocaleString("pt-BR"));
  line("Guarda até", exam.retentionDueOn ? new Date(exam.retentionDueOn).toLocaleDateString("pt-BR") : null);
  line("Indicação", exam.indication);
  line("Região", exam.bodyRegion);
  line("Observação técnica", exam.technicalNotes);
  doc.moveDown(0.6);

  doc.fontSize(13).fillColor("#14532d").text("Laudo");
  doc.moveDown(0.2);
  line("Achados", exam.reportFindings);
  line("Impressão", exam.reportImpression);
  line("Conduta", exam.reportGuidance);
  line("Versão do laudo", String(exam.reportVersion));
  if (exam.reportSignature && typeof exam.reportSignature === "object" && "hash" in exam.reportSignature) {
    const signature = exam.reportSignature as { userId: string; signedAt: string; hash: string };
    line("Assinatura/hash", `SHA-256 ${signature.hash}`);
    line("Assinado em", new Date(signature.signedAt).toLocaleString("pt-BR"));
  }
  doc.moveDown(0.8);

  doc.fontSize(13).fillColor("#14532d").text(`Imagens (${imageRows.length})`);
  doc.moveDown(0.2);

  for (const image of imageRows) {
    if (image.format === "dicom") {
      doc.fontSize(10).fillColor("#475569").text(`${image.originalFilename} — DICOM original guardado em storage; visualização na aplicação.`);
      doc.moveDown(0.4);
      continue;
    }
    try {
      const buffer = await getObjectBuffer(image.originalKey);
      const type = image.mimeType === "image/png" ? "png" : "jpeg";
      doc.image(buffer, { fit: [500, 240], align: "center" });
      doc.moveDown(0.2);
      doc.fontSize(9).fillColor("#64748b").text(image.originalFilename, { align: "center" });
      doc.moveDown(0.4);
    } catch (err) {
      console.warn("[PDF] imagem não recuperada:", err);
      doc.fontSize(10).fillColor("#b91c1c").text(`Imagem ${image.originalFilename} indisponível no storage.`);
    }
  }

  footer(doc, exam.protocol);
  doc.end();
}
