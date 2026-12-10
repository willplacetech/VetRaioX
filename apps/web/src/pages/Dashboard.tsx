import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { ROLE_LABELS } from "@vet/shared";
import { Badge, ErrorAlert } from "../components/ui";
import { formatBytes } from "../lib/format";

interface DashboardData {
  examSeries: Array<{ month: string; count: number }>;
  imageSeries: Array<{ month: string; count: number; bytes: number }>;
  activeBytes: number;
  activeFiles: number;
  monthlyBytes: number;
  projectedFiveYearBytes: number;
  quotaBytes: number;
  usagePct: number;
  quotaAlert: boolean;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.operations
      .dashboard()
      .then((result) => setData(result as unknown as DashboardData))
      .catch(() => setError("Dashboard operacional indisponível sem banco/storage neste ambiente."));
  }, []);

  const maxBytes = Math.max(1, ...(data?.imageSeries.map((row) => row.bytes) ?? [1]));
  const lastExams = data?.examSeries.at(-1)?.count ?? 0;
  const lastImages = data?.imageSeries.at(-1)?.count ?? 0;

  return (
    <div className="space-y-4">
      <div className="card">
        <h1 className="text-lg font-semibold text-slate-800">Bem-vindo, {user?.name ?? ""}</h1>
        <p className="text-sm text-slate-500 mt-1">Papel: {user ? ROLE_LABELS[user.role] : "—"} · Gestão de exames de raio-x veterinário com retenção de 5 anos.</p>
      </div>

      <ErrorAlert message={error} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="card"><div className="label">Exames no mês recente</div><div className="truncate text-2xl font-semibold">{lastExams}</div></div>
        <div className="card"><div className="label">Imagens no mês recente</div><div className="truncate text-2xl font-semibold">{lastImages}</div></div>
        <div className="card"><div className="label">Storage ativo</div><div className="truncate text-2xl font-semibold">{data ? formatBytes(data.activeBytes) : "—"}</div><div className="text-xs text-slate-500">{data?.activeFiles ?? 0} arquivos</div></div>
        <div className="card">
          <div className="label">Uso da cota</div>
          <div className="truncate text-2xl font-semibold">{data ? `${data.usagePct}%` : "—"}</div>
          {data?.quotaAlert && <Badge tone="red">Alerta: acima de 80%</Badge>}
        </div>
      </div>

      <div className="card">
        <h2 className="mb-3 font-semibold text-slate-800">Volume mensal projetado</h2>
        {!data ? <p className="text-sm text-slate-500">Dados aparecerão quando o banco estiver conectado.</p> : (
          <>
            <div className="space-y-2">
              {data.imageSeries.map((row) => (
                <div key={row.month} className="grid grid-cols-[minmax(64px,90px)_minmax(0,1fr)_auto] items-center gap-2 text-xs">
                  <span className="truncate text-slate-500">{row.month}</span>
                  <div className="h-3 rounded bg-slate-100"><div className="h-3 rounded bg-brand-600" style={{ width: `${Math.max(2, (row.bytes / maxBytes) * 100)}%` }} /></div>
                  <span className="whitespace-nowrap text-right text-slate-600">{formatBytes(row.bytes)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 grid gap-2 text-sm md:grid-cols-2">
              <div>Média mensal: <strong>{formatBytes(data.monthlyBytes)}</strong></div>
              <div>Projeção simples para 5 anos: <strong>{formatBytes(data.projectedFiveYearBytes)}</strong></div>
            </div>
          </>
        )}
      </div>

      <div className="card text-sm text-slate-600">
        <strong className="text-slate-800">Fluxo operacional:</strong>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Agendar</li>
          <li>Capturar / upload</li>
          <li>Laudo versionado com hash</li>
          <li>PDF de atendimento</li>
          <li>Backup e auditoria</li>
          <li>Retenção legal até o vencimento, com hold antes de qualquer descarte</li>
        </ol>
      </div>
    </div>
  );
}
