import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../../api/client";
import { Badge, Button, EmptyState, ErrorAlert, Field, Input, Spinner } from "../../components/ui";

interface AuditRow {
  id: string;
  action: string;
  entity: string;
  entityId?: string | null;
  createdAt: string;
  userId?: string | null;
  changes?: unknown;
}

export default function AuditAdminPage() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [filters, setFilters] = useState({ action: "", entity: "", from: "", to: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [settingKey, setSettingKey] = useState("retention.notifyAdmins");
  const [settingValue, setSettingValue] = useState("true");
  const [backups, setBackups] = useState<unknown[]>([]);
  const [hashChecks, setHashChecks] = useState<Array<{ id: string; status: string; note?: string | null; checkedAt: string }>>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => value && params.set(key, value));
      const [auditRows, settingsRows, backupRows, checkRows] = await Promise.all([
        api.operations.auditLogs(params.toString()),
        api.operations.settings(),
        api.operations.backups(),
        api.operations.hashChecks(),
      ]);
      setRows(auditRows as AuditRow[]);
      setSettings(settingsRows);
      setBackups(backupRows);
      setHashChecks(checkRows as Array<{ id: string; status: string; note?: string | null; checkedAt: string }>);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível carregar a auditoria.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  async function saveSetting() {
    try {
      let value: unknown = settingValue;
      try { value = JSON.parse(settingValue); } catch { /* texto simples */ }
      await api.operations.putSetting(settingKey, value);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao salvar configuração.");
    }
  }

  async function runHashes() {
    try {
      await api.operations.runHashCheck(20);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha na verificação de hash.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Auditoria, backup e configurações</h1>
          <p className="text-sm text-slate-500">Trilha auditável, manifesto de backup e checagem de integridade SHA-256.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => api.operations.downloadAuditCsv()}>Exportar CSV</Button>
          <Button variant="secondary" onClick={runHashes}>Checar amostra SHA-256</Button>
        </div>
      </div>

      <ErrorAlert message={error} />
      <div className="grid gap-2 md:grid-cols-4">
        <Input placeholder="Ação ex.: report_save" value={filters.action} onChange={(e) => setFilters({ ...filters, action: e.target.value })} />
        <Input placeholder="Entidade ex.: exams" value={filters.entity} onChange={(e) => setFilters({ ...filters, entity: e.target.value })} />
        <Input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
        <Input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
      </div>

      {loading ? <Spinner /> : (
        <>
          <section className="card overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className="table-th">Data</th><th className="table-th">Ação</th><th className="table-th">Entidade</th><th className="table-th">ID</th></tr></thead>
              <tbody>
                {rows.length === 0 ? <tr><td className="table-td"><EmptyState text="Nenhum evento no filtro atual." /></td></tr> : rows.map((row) => (
                  <tr key={row.id} className="border-t border-slate-100">
                    <td className="table-td">{new Date(row.createdAt).toLocaleString("pt-BR")}</td>
                    <td className="table-td font-medium">{row.action}</td>
                    <td className="table-td">{row.entity}</td>
                    <td className="table-td text-xs">{row.entityId ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="card space-y-2">
              <h2 className="font-semibold text-slate-800">Configurações da empresa</h2>
              <pre className="max-h-40 overflow-auto rounded bg-slate-50 p-2 text-xs">{JSON.stringify(settings, null, 2)}</pre>
              <Field label="Chave">
                <Input value={settingKey} onChange={(e) => setSettingKey(e.target.value)} />
              </Field>
              <Field label="Valor (JSON ou texto)">
                <Input value={settingValue} onChange={(e) => setSettingValue(e.target.value)} />
              </Field>
              <Button variant="secondary" onClick={saveSetting}>Salvar configuração</Button>
            </section>

            <section className="card space-y-2">
              <h2 className="font-semibold text-slate-800">Backups registrados</h2>
              {backups.length === 0 ? <EmptyState text="Use `npm run backup:db` e registre o manifesto pela rotina operacional." /> : (
                <ul className="space-y-1 text-sm">
                  {backups.map((backup, index) => {
                    const item = backup as Record<string, unknown>;
                    return <li key={index} className="flex justify-between gap-2 border-b border-slate-100 py-1"><span>{String(item.fileName ?? item.kind)}</span><Badge tone={item.status === "succeeded" ? "green" : "red"}>{String(item.status)}</Badge></li>;
                  })}
                </ul>
              )}
            </section>

            <section className="card lg:col-span-2">
              <h2 className="mb-2 font-semibold text-slate-800">Verificações de integridade</h2>
              {hashChecks.length === 0 ? <EmptyState text="Nenhuma amostra verificada ainda." /> : (
                <table className="w-full">
                  <thead><tr><th className="table-th">Data</th><th className="table-th">Status</th><th className="table-th">Observação</th></tr></thead>
                  <tbody>
                    {hashChecks.map((item) => (
                      <tr key={item.id} className="border-t border-slate-100">
                        <td className="table-td">{new Date(item.checkedAt).toLocaleString("pt-BR")}</td>
                        <td className="table-td"><Badge tone={item.status === "ok" ? "green" : "red"}>{item.status}</Badge></td>
                        <td className="table-td text-xs">{item.note ?? "hash conferido"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
