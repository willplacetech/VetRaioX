import type { Response } from "express";
import PDFDocument from "pdfkit";

interface CertificateRow {
  id: string;
  examId: string;
  protocol?: string | null;
  petName?: string | null;
  status: string;
  fileCount: number;
  totalBytes: number;
  recordHash?: string | null;
  certificateHash?: string | null;
  reason?: string | null;
  requestedBy?: string | null;
  approvedBy?: string | null;
  executedBy?: string | null;
  executedAt?: Date | null;
}

export function streamDestructionCertificate(res: Response, row: CertificateRow) {
  const doc = new PDFDocument({ margin: 48, size: "A4" });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="certificado-${row.id}.pdf"`);
  doc.pipe(res);

  doc.fontSize(18).fillColor("#7f1d1d").text("Certificado de descarte/arquivamento", { align: "center" });
  doc.moveDown(0.6);
  doc.fontSize(11).fillColor("#0f172a");
  const line = (label: string, value: string) => doc.text(`${label}: ${value}`);
  line("Registro", row.id);
  line("Exame", row.protocol ?? row.examId);
  line("Pet", row.petName ?? "—");
  line("Status", row.status);
  line("Arquivos", String(row.fileCount));
  line("Bytes", String(row.totalBytes));
  line("Motivo", row.reason ?? "—");
  line("Solicitante", row.requestedBy ?? "—");
  line("Aprovador", row.approvedBy ?? "—");
  line("Executor", row.executedBy ?? "—");
  line("Executado em", row.executedAt ? new Date(row.executedAt).toLocaleString("pt-BR") : "—");
  doc.moveDown(0.6);
  doc.fontSize(10).text(`Hash do registro: ${row.recordHash ?? "pendente"}`);
  doc.text(`Hash do certificado: ${row.certificateHash ?? "pendente"}`);
  doc.moveDown(0.8);
  doc.fontSize(9).fillColor("#64748b").text("Documento interno de governança de retenção; preserve o hash junto ao prontuário do exame.", { width: 500 });
  doc.end();
}
