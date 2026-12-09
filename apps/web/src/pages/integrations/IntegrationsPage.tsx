import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../../api/client";
import { Button, EmptyState, ErrorAlert, Field, Input, Spinner, Textarea } from "../../components/ui";

interface WebhookRow {
  id: string;
  provider: string;
  targetUrl: string;
  event: string;
  status: string;
  responseCode?: number | null;
  error?: string | null;
  createdAt: string;
}

interface PacsRow {
  id: string;
  source: string;
  patientName?: string | null;
  modality?: string | null;
  imageCount: number;
  sizeBytes: number;
  status: string;
  createdAt: string;
}

export default function IntegrationsPage() {
  const [webhooks, setWebhooks] = useState<WebhookRow[]>([]);
  const [pacs, setPacs] = useState<PacsRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [webhookForm, setWebhookForm] = useState({ provider: "clinica", targetUrl: "", event: "exam.created", payload: '{"exemplo": true}' });
  const [pacsForm, setPacsForm] = useState({ patientName: "", modality: "DX", imageCount: "1", sizeBytes: "0", description: "" });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [webhookRows, pacsRows] = await Promise.all([api.integrations.webhooks(), api.integrations.pacsImports()]);
      setWebhooks(webhookRows as WebhookRow[]);
      setPacs(pacsRows as PacsRow[]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível carregar integrações.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function sendWebhook() {
    try {
      const payload = JSON.parse(webhookForm.payload || "{}");
      await api.integrations.createWebhook({ ...webhookForm, payload });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "JSON do payload inválido ou falha no webhook.");
    }
  }

  async function registerPacs() {
    try {
      await api.integrations.createPacsImport({
        source: "manual",
        patientName: pacsForm.patientName,
        modality: pacsForm.modality,
        imageCount: Number(pacsForm.imageCount),
        sizeBytes: Number(pacsForm.sizeBytes),
        description: pacsForm.description,
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao registrar importação.");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-slate-800">Integrações e PACS leve</h1>
        <p className="text-sm text-slate-500">Webhook simples e registro de importação DICOM; Orthanc/SCP real fica no documento de implantação da F6.</p>
      </div>
      <ErrorAlert message={error} />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card space-y-3">
          <h2 className="font-semibold text-slate-800">Webhook de teste</h2>
          <Field label="Provedor"><Input value={webhookForm.provider} onChange={(e) => setWebhookForm({ ...webhookForm, provider: e.target.value })} /></Field>
          <Field label="URL destino"><Input value={webhookForm.targetUrl} onChange={(e) => setWebhookForm({ ...webhookForm, targetUrl: e.target.value })} placeholder="https://exemplo.com/webhook" /></Field>
          <Field label="Evento"><Input value={webhookForm.event} onChange={(e) => setWebhookForm({ ...webhookForm, event: e.target.value })} /></Field>
          <Field label="Payload JSON"><Textarea rows={5} value={webhookForm.payload} onChange={(e) => setWebhookForm({ ...webhookForm, payload: e.target.value })} /></Field>
          <Button onClick={sendWebhook}>Disparar registro</Button>
        </section>

        <section className="card space-y-3">
          <h2 className="font-semibold text-slate-800">Importação manual PACS</h2>
          <Field label="Paciente"><Input value={pacsForm.patientName} onChange={(e) => setPacsForm({ ...pacsForm, patientName: e.target.value })} /></Field>
          <Field label="Modalidade"><Input value={pacsForm.modality} onChange={(e) => setPacsForm({ ...pacsForm, modality: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Imagens"><Input type="number" value={pacsForm.imageCount} onChange={(e) => setPacsForm({ ...pacsForm, imageCount: e.target.value })} /></Field>
            <Field label="Bytes"><Input type="number" value={pacsForm.sizeBytes} onChange={(e) => setPacsForm({ ...pacsForm, sizeBytes: e.target.value })} /></Field>
          </div>
          <Field label="Descrição"><Input value={pacsForm.description} onChange={(e) => setPacsForm({ ...pacsForm, description: e.target.value })} /></Field>
          <Button variant="secondary" onClick={registerPacs}>Registrar estudo</Button>
        </section>
      </div>

      {loading ? <Spinner /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="card overflow-x-auto">
            <h2 className="mb-2 font-semibold text-slate-800">Webhooks</h2>
            {webhooks.length === 0 ? <EmptyState text="Nenhum webhook registrado." /> : (
              <table className="w-full">
                <tbody>
                  {webhooks.map((row) => (
                    <tr key={row.id} className="border-t border-slate-100">
                      <td className="table-td text-xs">{row.event} · {row.status} {row.responseCode ?? ""}<div className="text-slate-500">{row.targetUrl}</div>{row.error && <div className="text-red-600">{row.error}</div>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <section className="card overflow-x-auto">
            <h2 className="mb-2 font-semibold text-slate-800">Estudos PACS</h2>
            {pacs.length === 0 ? <EmptyState text="Nenhum estudo importado." /> : (
              <table className="w-full">
                <thead><tr><th className="table-th">Paciente</th><th className="table-th">Modalidade</th><th className="table-th">Imagens</th><th className="table-th">Status</th></tr></thead>
                <tbody>
                  {pacs.map((row) => (
                    <tr key={row.id} className="border-t border-slate-100">
                      <td className="table-td">{row.patientName ?? "—"}</td>
                      <td className="table-td">{row.modality ?? "—"}</td>
                      <td className="table-td">{row.imageCount}</td>
                      <td className="table-td">{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
