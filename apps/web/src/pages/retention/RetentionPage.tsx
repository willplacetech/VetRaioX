import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../../api/client";
import { Badge, Button, EmptyState, ErrorAlert, Spinner } from "../../components/ui";
import { formatBytes, formatDate } from "../../lib/format";

interface QueueItem {
  id: string;
  protocol: string;
  clinicName?: string | null;
  petName?: string | null;
  tutorName?: string | null;
  examAt: string;
  retentionDueOn?: string | null;
  fileCount: number;
  totalBytes: number;
}

interface HoldItem {
  id: string;
  protocol: string;
  clinicName?: string | null;
  petName?: string | null;
  tutorName?: string | null;
  examAt: string;
  retentionDueOn?: string | null;
  holdReason?: string | null;
  status: string;
}

interface DestructionRecord {
  id: string;
  examId: string;
  protocol?: string | null;
  petName?: string | null;
  status: string;
  reason?: string | null;
  fileCount: number;
  totalBytes: number;
  recordHash?: string | null;
}

const STATUS_TONE: Record<string, "slate" | "green" | "red" | "blue"> = {
  pending_approval: "blue",
  approved: "slate",
  executed: "green",
  cancelled: "red",
};

export default function RetentionPage() {
  const [summary, setSummary] = useState<{ dueToday: number; legalHolds: number; activeFiles: number; activeBytes: number } | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [holds, setHolds] = useState<HoldItem[]>([]);
  const [records, setRecords] = useState<DestructionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryData, queueData, holdData, recordData] = await Promise.all([
        api.retention.summary(),
        api.retention.queue(90),
        api.retention.holds(),
        api.retention.destructions(),
      ]);
      setSummary(summaryData);
      setQueue(queueData as QueueItem[]);
      setHolds(holdData as HoldItem[]);
      setRecords(recordData as DestructionRecord[]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível carregar a retenção.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function runScan() {
    setBusy(true);
    try {
      await api.retention.scan();
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao executar varredura.");
    } finally {
      setBusy(false);
    }
  }

  async function requestDestruction(item: QueueItem) {
    const reason = window.prompt("Motivo da solicitação de arquivamento/descarte:");
    if (reason === null) return;
    setBusy(true);
    try {
      await api.retention.requestDestruction(item.id, { reason });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao solicitar.");
    } finally {
      setBusy(false);
    }
  }

  async function hold(item: QueueItem) {
    const reason = window.prompt("Motivo da retenção legal/administrativa:");
    if (reason === null) return;
    setBusy(true);
    try {
      await api.retention.setHold(item.id, { hold: true, reason });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao aplicar hold.");
    } finally {
      setBusy(false);
    }
  }

  async function releaseHold(item: HoldItem) {
    setBusy(true);
    try {
      await api.retention.setHold(item.id, { hold: false, reason: null });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao remover hold.");
    } finally {
      setBusy(false);
    }
  }

  async function approve(id: string) {
    setBusy(true);
    try {
      await api.retention.approveDestruction(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao aprovar registro.");
    } finally {
      setBusy(false);
    }
  }

  async function execute(id: string) {
    if (!window.confirm("Executar arquivamento/descarte aprovado? O(s) objeto(s) serão removidos do storage conforme registro.")) return;
    setBusy(true);
    try {
      await api.retention.executeDestruction(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao executar registro.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Retenção legal e governança</h1>
          <p className="text-sm text-slate-500">Guarda mínima de 5 anos; hold, aprovação em duas etapas e certificado auditável.</p>
        </div>
        <Button onClick={runScan} disabled={busy}>Varrer vencimentos</Button>
      </div>

      <ErrorAlert message={error} />
      <div className="grid gap-3 md:grid-cols-4">
        <div className="card"><div className="label">Vencidos hoje</div><div className="text-2xl font-semibold">{summary?.dueToday ?? "—"}</div></div>
        <div className="card"><div className="label">Em hold</div><div className="text-2xl font-semibold">{summary?.legalHolds ?? "—"}</div></div>
        <div className="card"><div className="label">Arquivos ativos</div><div className="text-2xl font-semibold">{summary?.activeFiles ?? "—"}</div></div>
        <div className="card"><div className="label">Bytes ativos</div><div className="text-2xl font-semibold">{summary ? formatBytes(summary.activeBytes) : "—"}</div></div>
      </div>

      {loading ? <Spinner /> : (
        <>
          <section className="card">
            <h2 className="mb-2 font-semibold text-slate-800">Fila de vencimento (90 dias)</h2>
            {queue.length === 0 ? <EmptyState text="Nenhum exame próximo do vencimento." /> : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead><tr><th className="table-th">Protocolo</th><th className="table-th">Pet / Tutor</th><th className="table-th">Vencimento</th><th className="table-th">Arquivos</th><th className="table-th">Ações</th></tr></thead>
                  <tbody>
                    {queue.map((item) => (
                      <tr key={item.id} className="border-t border-slate-100">
                        <td className="table-td font-medium">{item.protocol}</td>
                        <td className="table-td">{item.petName} / {item.tutorName ?? "—"}</td>
                        <td className="table-td">{formatDate(item.retentionDueOn)}</td>
                        <td className="table-td">{item.fileCount} · {formatBytes(item.totalBytes)}</td>
                        <td className="table-td">
                          <div className="flex flex-wrap gap-2">
                            <Button variant="secondary" className="!px-2 !py-1 text-xs" onClick={() => hold(item)}>Hold</Button>
                            <Button variant="secondary" className="!px-2 !py-1 text-xs" onClick={() => requestDestruction(item)}>Solicitar descarte</Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card">
            <h2 className="mb-2 font-semibold text-slate-800">Retenções legais/administrativas (hold)</h2>
            {holds.length === 0 ? <EmptyState text="Nenhum exame em hold." /> : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead><tr><th className="table-th">Protocolo</th><th className="table-th">Pet / Tutor</th><th className="table-th">Motivo</th><th className="table-th">Vencimento</th><th className="table-th">Ações</th></tr></thead>
                  <tbody>
                    {holds.map((item) => (
                      <tr key={item.id} className="border-t border-slate-100">
                        <td className="table-td font-medium">{item.protocol}</td>
                        <td className="table-td">{item.petName} / {item.tutorName ?? "—"}</td>
                        <td className="table-td">{item.holdReason ?? "—"}</td>
                        <td className="table-td">{formatDate(item.retentionDueOn)}</td>
                        <td className="table-td">
                          <Button variant="secondary" className="!px-2 !py-1 text-xs" onClick={() => releaseHold(item)}>Remover hold</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card">
            <h2 className="mb-2 font-semibold text-slate-800">Registros de descarte/arquivamento</h2>
            {records.length === 0 ? <EmptyState text="Nenhum registro criado." /> : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead><tr><th className="table-th">Protocolo</th><th className="table-th">Status</th><th className="table-th">Arquivos/bytes</th><th className="table-th">Hash</th><th className="table-th">Ações</th></tr></thead>
                  <tbody>
                    {records.map((record) => (
                      <tr key={record.id} className="border-t border-slate-100">
                        <td className="table-td">{record.protocol ?? record.examId}</td>
                        <td className="table-td"><Badge tone={STATUS_TONE[record.status] ?? "slate"}>{record.status}</Badge></td>
                        <td className="table-td">{record.fileCount} · {formatBytes(record.totalBytes)}</td>
                        <td className="table-td text-xs">{record.recordHash ? `${record.recordHash.slice(0, 12)}…` : "—"}</td>
                        <td className="table-td">
                          <div className="flex flex-wrap gap-2">
                            {record.status === "pending_approval" && <Button variant="secondary" className="!px-2 !py-1 text-xs" onClick={() => approve(record.id)}>Aprovar</Button>}
                            {record.status === "approved" && <Button variant="secondary" className="!px-2 !py-1 text-xs" onClick={() => execute(record.id)}>Executar</Button>}
                            {record.status === "executed" && <Button variant="secondary" className="!px-2 !py-1 text-xs" onClick={() => api.retention.downloadCertificate(record.id, `certificado-${record.id}.pdf`)}>Certificado PDF</Button>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
