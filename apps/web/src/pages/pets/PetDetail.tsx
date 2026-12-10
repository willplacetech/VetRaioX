import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../../api/client';
import type { Pet } from '@vet/shared';
import { Badge, Button, EmptyState, ErrorAlert, MobileCard, Spinner } from '../../components/ui';
import { formatDate, formatDateTime } from '../../lib/format';

interface TimelineExam {
  id: string;
  protocol: string;
  examAt: string;
  status: string;
  clinicName?: string | null;
  veterinarianName?: string | null;
  indication?: string | null;
  retentionDueOn?: string | null;
  legalHold: boolean;
  imageCount: number;
}

export default function PetDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [pet, setPet] = useState<Pet | null>(null);
  const [timeline, setTimeline] = useState<TimelineExam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [petList, exams] = await Promise.all([
        api.pets.list(),
        api.exams.timelineByPet(id),
      ]);
      setPet(petList.find((p) => p.id === id) ?? null);
      setTimeline(exams as TimelineExam[]);
    } catch (err) {
      //setError(err instanceof ApiError ? err.message : "Erro ao carregar o pet.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <Spinner />;

  return (
    <div className="space-y-4">
      <Link to="/pets" className="text-sm text-brand-700 hover:underline">
        ← Pets
      </Link>
      <ErrorAlert message={error} />
      {!pet ? (
        <EmptyState text="Pet não encontrado." />
      ) : (
        <>
          <div className="card grid gap-3 md:grid-cols-4">
            <div>
              <div className="label">Nome</div>
              <div className="font-medium text-slate-800">{pet.name}</div>
            </div>
            <div>
              <div className="label">Espécie / raça</div>
              <div>
                {pet.species ?? '—'} {pet.breed ? `· ${pet.breed}` : ''}
              </div>
            </div>
            <div>
              <div className="label">Sexo</div>
              <div>{pet.sex ?? '—'}</div>
            </div>
            <div>
              <div className="label">Peso</div>
              <div>{pet.weightKg ? `${pet.weightKg} kg` : '—'}</div>
            </div>
          </div>

          <h2 className="text-base font-semibold text-slate-800">
            Timeline de exames
          </h2>
          {timeline.length === 0 ? (
            <EmptyState text="Este pet ainda não possui exames registrados." />
          ) : (
            <>
              <div className="space-y-2 md:hidden">
                {timeline.map((exam) => (
                  <MobileCard
                    key={exam.id}
                    title={
                      <Link className="text-brand-700 hover:underline" to={`/exames/${exam.id}`}>
                        {exam.protocol}
                      </Link>
                    }
                    subtitle={`${formatDateTime(exam.examAt)} · ${exam.imageCount} imagem(ns)`}
                    badge={<><Badge tone="slate">{exam.status}</Badge>{exam.legalHold && <Badge tone="red">Hold</Badge>}</>}
                    meta={[
                      { label: 'Clínica', value: exam.clinicName ?? '—' },
                      { label: 'Veterinário', value: exam.veterinarianName ?? '—' },
                      { label: 'Guarda até', value: formatDate(exam.retentionDueOn) },
                    ]}
                    actions={
                      <Button variant="secondary" className="w-full" onClick={() => navigate(`/exames/${exam.id}`)}>
                        Ver exame
                      </Button>
                    }
                  />
                ))}
              </div>
              <div className="card hidden overflow-x-auto md:block">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="table-th">Protocolo</th>
                    <th className="table-th">Data</th>
                    <th className="table-th">Clínica</th>
                    <th className="table-th">Veterinário</th>
                    <th className="table-th">Imagens</th>
                    <th className="table-th">Guarda até</th>
                    <th className="table-th">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {timeline.map((exam) => (
                    <tr key={exam.id} className="border-t border-slate-100">
                      <td className="table-td font-medium">
                        <Link
                          className="text-brand-700 hover:underline"
                          to={`/exames/${exam.id}`}
                        >
                          {exam.protocol}
                        </Link>
                      </td>
                      <td className="table-td">
                        {formatDateTime(exam.examAt)}
                      </td>
                      <td className="table-td">{exam.clinicName ?? '—'}</td>
                      <td className="table-td">
                        {exam.veterinarianName ?? '—'}
                      </td>
                      <td className="table-td">{exam.imageCount}</td>
                      <td className="table-td">
                        {formatDate(exam.retentionDueOn)}
                        {exam.legalHold && (
                          <div>
                            <Badge tone="red">Hold</Badge>
                          </div>
                        )}
                      </td>
                      <td className="table-td">
                        <Badge tone="slate">{exam.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
