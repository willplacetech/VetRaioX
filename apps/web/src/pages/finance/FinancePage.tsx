import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../../api/client";
import { Button, EmptyState, ErrorAlert, Field, Input, MobileCard, Select, Spinner } from "../../components/ui";

interface ContractRow {
  id: string;
  clinicId: string;
  planName: string;
  monthlyFeeCents: number;
  perExamFeeCents: number;
  active: boolean;
}

interface BillingRow {
  id: string;
  periodMonth: string;
  kind: string;
  description?: string | null;
  amountCents: number;
  status: string;
}

function normalizeList<T>(response: unknown): T[] {
  const row = response as { data?: T[] };
  return Array.isArray(row.data) ? row.data : (response as unknown as T[]);
}

function money(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function FinancePage() {
  const [contracts, setContracts] = useState<ContractRow[]>([]);
  const [records, setRecords] = useState<BillingRow[]>([]);
  const [clinics, setClinics] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [form, setForm] = useState({ clinicId: "", planName: "", monthlyFeeCents: "0", perExamFeeCents: "0" });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [contractData, billingData, clinicData] = await Promise.all([
        api.finance.contracts(),
        api.finance.records(month),
        api.clinics.list(),
      ]);
      setContracts(contractData as ContractRow[]);
      setRecords(billingData as BillingRow[]);
      setClinics(normalizeList<{ id: string; name: string }>(clinicData));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível carregar o financeiro.");
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => { load(); }, [load]);

  async function createContract() {
    try {
      await api.finance.createContract({
        clinicId: form.clinicId,
        planName: form.planName,
        monthlyFeeCents: Number(form.monthlyFeeCents),
        perExamFeeCents: Number(form.perExamFeeCents),
      });
      setForm({ clinicId: "", planName: "", monthlyFeeCents: "0", perExamFeeCents: "0" });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao salvar contrato.");
    }
  }

  async function generate() {
    try {
      const result = await api.finance.generate(month);
      setError(null);
      window.alert(`${result.generated} registro(s) gerado(s) para ${result.month}. Este módulo não emite nota fiscal.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao gerar registros.");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-slate-800">Financeiro operacional</h1>
        <p className="text-sm text-slate-500">Contratos por clínica e produção por exame; não emite nota fiscal neste MVP.</p>
      </div>
      <ErrorAlert message={error} />

      <section className="card grid gap-3 md:grid-cols-5">
        <Field label="Clínica"><Select value={form.clinicId} onChange={(e) => setForm({ ...form, clinicId: e.target.value })}><option value="">Selecione</option>{clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="Plano"><Input value={form.planName} onChange={(e) => setForm({ ...form, planName: e.target.value })} placeholder="Mensalidade básica" /></Field>
        <Field label="Mensalidade (R$ centavos)"><Input type="number" value={form.monthlyFeeCents} onChange={(e) => setForm({ ...form, monthlyFeeCents: e.target.value })} /></Field>
        <Field label="Por exame (R$ centavos)"><Input type="number" value={form.perExamFeeCents} onChange={(e) => setForm({ ...form, perExamFeeCents: e.target.value })} /></Field>
        <div className="flex items-end"><Button className="w-full md:w-auto" onClick={createContract} disabled={!form.clinicId || !form.planName}>Salvar contrato</Button></div>
      </section>

      {loading ? <Spinner /> : (
        <>
          <section className="card">
            <h2 className="mb-2 font-semibold text-slate-800">Contratos</h2>
            {contracts.length === 0 ? <EmptyState text="Nenhum contrato cadastrado." /> : (
              <>
                <div className="space-y-2 md:hidden">
                  {contracts.map((contract) => (
                    <MobileCard
                      key={contract.id}
                      title={contract.planName}
                      badge={contract.active ? <span className="text-xs font-medium text-brand-700">Ativo</span> : <span className="text-xs font-medium text-slate-500">Inativo</span>}
                      meta={[
                        { label: 'Mensalidade', value: money(contract.monthlyFeeCents) },
                        { label: 'Por exame', value: money(contract.perExamFeeCents) },
                      ]}
                    />
                  ))}
                </div>
                <div className="hidden overflow-x-auto md:block">
              <table className="w-full">
                <thead><tr><th className="table-th">Plano</th><th className="table-th">Mensalidade</th><th className="table-th">Por exame</th><th className="table-th">Ativo</th></tr></thead>
                <tbody>
                  {contracts.map((contract) => (
                    <tr key={contract.id} className="border-t border-slate-100">
                      <td className="table-td">{contract.planName}</td>
                      <td className="table-td">{money(contract.monthlyFeeCents)}</td>
                      <td className="table-td">{money(contract.perExamFeeCents)}</td>
                      <td className="table-td">{contract.active ? "Sim" : "Não"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
                </div>
              </>
            )}
          </section>

          <section className="card">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-800">Registros de produção {month}</h2>
              <div className="flex w-full gap-2 sm:w-auto">
                <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mês de produção" />
                <Button variant="secondary" onClick={generate} className="shrink-0">Gerar mês</Button>
              </div>
            </div>
            {records.length === 0 ? <EmptyState text="Nenhum registro no mês selecionado." /> : (
              <>
                <div className="space-y-2 md:hidden">
                  {records.map((record) => (
                    <MobileCard
                      key={record.id}
                      title={record.description ?? record.kind}
                      subtitle={`${record.periodMonth} · ${record.kind}`}
                      badge={<span className="text-sm font-semibold text-slate-800">{money(record.amountCents)}</span>}
                      meta={[{ label: 'Status', value: record.status }]}
                    />
                  ))}
                </div>
                <div className="hidden overflow-x-auto md:block">
              <table className="w-full">
                <thead><tr><th className="table-th">Mês</th><th className="table-th">Tipo</th><th className="table-th">Descrição</th><th className="table-th">Valor</th><th className="table-th">Status</th></tr></thead>
                <tbody>
                  {records.map((record) => (
                    <tr key={record.id} className="border-t border-slate-100">
                      <td className="table-td">{record.periodMonth}</td>
                      <td className="table-td">{record.kind}</td>
                      <td className="table-td text-xs">{record.description ?? "—"}</td>
                      <td className="table-td">{money(record.amountCents)}</td>
                      <td className="table-td">{record.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
