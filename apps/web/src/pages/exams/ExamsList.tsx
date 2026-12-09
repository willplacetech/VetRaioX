import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { EXAM_STATUS_LABELS, type ExamStatus } from '@vet/shared';
import {
  Badge,
  Button,
  EmptyState,
  ErrorAlert,
  Input,
  Select,
  Spinner,
} from '../../components/ui';
import { formatDate, formatDateTime } from '../../lib/format';

interface ExamRow {
  id: string;
  protocol: string;
  examAt: string;
  status: ExamStatus;
  clinicName?: string | null;
  veterinarianName?: string | null;
  petName?: string | null;
  tutorName?: string | null;
  retentionDueOn?: string | null;
  legalHold: boolean;
}

export default function ExamsList() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<ExamRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');

  const canCreate = user?.role === 'admin' || user?.role === 'tecnico';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (status) params.set('status', status);
      const query = params.toString();
      const res = await api.exams.list(query);
      setRows(res.data as ExamRow[]);
    } catch (err) {
      //setError(err instanceof ApiError ? err.message : "Erro ao carregar exames.");
    } finally {
      setLoading(false);
    }
  }, [q, status]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">
            Exames de raio-x
          </h1>
          <p className="text-xs text-slate-500">
            Retenção legal das imagens por 5 anos após o exame.
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => navigate('/exames/novo')}>Novo exame</Button>
        )}
      </div>

      <div className="grid gap-2 md:grid-cols-2">
        <Input
          placeholder="Buscar protocolo (RX-2026-000001)"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Todos os status</option>
          {Object.entries(EXAM_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </div>

      <ErrorAlert message={error} />
      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState text="Nenhum exame encontrado. Use “Novo exame” para registrar a primeira captura." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="table-th">Protocolo</th>
                <th className="table-th">Data</th>
                <th className="table-th">Pet</th>
                <th className="table-th">Tutor</th>
                <th className="table-th">Clínica</th>
                <th className="table-th">Veterinário</th>
                <th className="table-th">Validade da guarda</th>
                <th className="table-th">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((exam) => (
                <tr key={exam.id} className="border-t border-slate-100">
                  <td className="table-td font-medium">
                    <Link
                      className="text-brand-700 hover:underline"
                      to={`/exames/${exam.id}`}
                    >
                      {exam.protocol}
                    </Link>
                  </td>
                  <td className="table-td">{formatDateTime(exam.examAt)}</td>
                  <td className="table-td">{exam.petName ?? '—'}</td>
                  <td className="table-td">{exam.tutorName ?? '—'}</td>
                  <td className="table-td">{exam.clinicName ?? '—'}</td>
                  <td className="table-td">{exam.veterinarianName ?? '—'}</td>
                  <td className="table-td">
                    {formatDate(exam.retentionDueOn)}
                    {exam.legalHold && (
                      <div>
                        <Badge tone="red">
                          Retenção judicial/administrativa
                        </Badge>
                      </div>
                    )}
                  </td>
                  <td className="table-td">
                    <Badge tone={exam.status === 'laudado' ? 'green' : 'slate'}>
                      {EXAM_STATUS_LABELS[exam.status]}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
