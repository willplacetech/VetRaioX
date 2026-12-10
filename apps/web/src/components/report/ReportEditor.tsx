import { useEffect, useState } from "react";
import { api, ApiError } from "../../api/client";
import type { ExamDetail, ReportTemplate } from "@vet/shared";
import { Button, ErrorAlert, Field } from "../ui";

export function ReportEditor({ exam, canEdit, onSaved }: { exam: ExamDetail; canEdit: boolean; onSaved: (exam: ExamDetail) => void }) {
  const [findings, setFindings] = useState(exam.reportFindings ?? "");
  const [impression, setImpression] = useState(exam.reportImpression ?? "");
  const [guidance, setGuidance] = useState(exam.reportGuidance ?? "");
  const [templates, setTemplates] = useState<ReportTemplate[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    setFindings(exam.reportFindings ?? "");
    setImpression(exam.reportImpression ?? "");
    setGuidance(exam.reportGuidance ?? "");
  }, [exam.id, exam.reportVersion]);

  useEffect(() => {
    api.exams
      .listReportTemplates()
      .then(setTemplates)
      .catch(() => undefined);
  }, []);

  function applyTemplate(id: string) {
    const template = templates.find((item) => item.id === id);
    if (!template) return;
    setTemplateId(id);
    setFindings(template.findingsTemplate);
    setImpression(template.impressionTemplate);
    setGuidance(template.guidanceTemplate);
  }

  async function save() {
    setSaving(true);
    setError(null);
    setInfo(null);
    try {
      const saved = await api.exams.saveReport(exam.id, {
        findings,
        impression,
        guidance,
      });
      onSaved(saved);
      setInfo(`Laudo salvo na versão ${saved.reportVersion} com hash SHA-256.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível salvar o laudo.");
    } finally {
      setSaving(false);
    }
  }

  async function saveAsTemplate() {
    const name = window.prompt("Nome do modelo global de laudo:");
    if (!name?.trim()) return;
    setSavingTemplate(true);
    setError(null);
    setInfo(null);
    try {
      await api.exams.createReportTemplate({
        name: name.trim(),
        findingsTemplate: findings,
        impressionTemplate: impression,
        guidanceTemplate: guidance,
      });
      const created = await api.exams.listReportTemplates();
      setTemplates(created);
      setInfo("Modelo salvo e disponível para pré-preenchimento.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível salvar o modelo.");
    } finally {
      setSavingTemplate(false);
    }
  }

  async function downloadPdf() {
    try {
      await api.exams.downloadPdf(exam.id, `${exam.protocol}.pdf`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível gerar o PDF.");
    }
  }

  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-slate-800">Laudo veterinário</h2>
          <p className="text-sm text-slate-500">
            Versão {exam.reportVersion || 0} · {Array.isArray(exam.reportHistory) ? `${exam.reportHistory.length} versão(ões) anterior(es)` : "sem versões anteriores"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 max-md:w-full">
          <Button variant="secondary" onClick={downloadPdf} className="max-md:flex-1">Baixar PDF</Button>
          {canEdit && (
            <Button variant="secondary" onClick={saveAsTemplate} disabled={savingTemplate || saving} className="max-md:flex-1">
              {savingTemplate ? "Salvando modelo..." : "Salvar modelo atual"}
            </Button>
          )}
          {canEdit && (
            <Button onClick={save} disabled={saving} className="max-md:flex-1">
              {saving ? "Salvando..." : "Salvar laudo"}
            </Button>
          )}
        </div>
      </div>

      {exam.reportSignature && (
        <div className="rounded border border-slate-200 bg-slate-50 p-2 text-xs text-slate-600">
          Assinado em {new Date(exam.reportSignature.signedAt).toLocaleString("pt-BR")} ·{" "}
          hash {exam.reportSignature.hash.slice(0, 16)}…
        </div>
      )}

      <ErrorAlert message={error} />
      {info && <div className="rounded border border-brand-100 bg-brand-50 px-3 py-2 text-sm text-brand-800">{info}</div>}

      {canEdit && (
        <Field label="Modelo de laudo">
          <select className="input" value={templateId} onChange={(event) => applyTemplate(event.target.value)}>
            <option value="">Selecionar modelo…</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>{template.name}</option>
            ))}
          </select>
        </Field>
      )}

      <Field label="Achados / descrição radiográfica">
        <textarea
          className="input"
          rows={5}
          value={findings}
          readOnly={!canEdit}
          onChange={(event) => setFindings(event.target.value)}
          placeholder="Ex.: sem desvio de alinhamento, padrão pulmonar preservado..."
        />
      </Field>
      <Field label="Impressão diagnóstica">
        <textarea
          className="input"
          rows={4}
          value={impression}
          readOnly={!canEdit}
          onChange={(event) => setImpression(event.target.value)}
          placeholder="Conclusão do veterinário"
        />
      </Field>
      <Field label="Conduta / orientação">
        <textarea
          className="input"
          rows={3}
          value={guidance}
          readOnly={!canEdit}
          onChange={(event) => setGuidance(event.target.value)}
          placeholder="Ex.: reavaliação em 15 dias, controle de peso..."
        />
      </Field>
    </section>
  );
}
