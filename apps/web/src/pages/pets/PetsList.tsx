import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type { Pet, Tutor } from '@vet/shared';
import {
  Badge,
  Button,
  EmptyState,
  ErrorAlert,
  Field,
  Input,
  MobileCard,
  Modal,
  Select,
  Spinner,
} from '../../components/ui';

interface FormState {
  tutorId: string;
  name: string;
  species: string;
  breed: string;
  sex: string;
  weightKg: string;
}

const emptyForm: FormState = {
  tutorId: '',
  name: '',
  species: '',
  breed: '',
  sex: 'desconhecido',
  weightKg: '',
};

export default function PetsList() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Pet[]>([]);
  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);

  const canCreate = user?.role === 'admin' || user?.role === 'tecnico';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [petsRes, tutorsRes] = await Promise.all([
        api.pets.list(),
        api.tutors.list(),
      ]);
      setRows(petsRes);
      setTutors(tutorsRes.data);
    } catch (err) {
      //setError(err instanceof ApiError ? err.message : "Erro ao carregar pets.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const tutorName = (id: string) =>
    tutors.find((t) => t.id === id)?.name ?? '—';

  const set =
    (k: keyof FormState) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  function openCreate() {
    setForm({ ...emptyForm, tutorId: tutors[0]?.id ?? '' });
    setModalOpen(true);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.tutorId) {
      setError('Selecione o tutor responsável.');
      return;
    }
    try {
      await api.tutors.createPet(form.tutorId, {
        tutorId: form.tutorId,
        name: form.name,
        species: form.species || null,
        breed: form.breed || null,
        sex: form.sex,
        weightKg: form.weightKg ? Number(form.weightKg) : null,
      });
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Não foi possível salvar o pet.'
      );
    }
  }

  async function remove(p: Pet) {
    if (!confirm(`Inativar o pet ${p.name}?`)) return;
    try {
      await api.pets.remove(p.id);
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Não foi possível remover.'
      );
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-lg font-semibold text-slate-800">Pets</h1>
        {canCreate && <Button onClick={openCreate} className="w-full sm:w-auto">Novo pet</Button>}
      </div>
      <ErrorAlert message={error} />
      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState text="Nenhum pet cadastrado. Cadastre um tutor antes do pet." />
      ) : (
        <>
          <div className="space-y-2 md:hidden">
            {rows.map((p) => (
              <MobileCard
                key={p.id}
                title={
                  <Link className="text-brand-700 hover:underline" to={`/pets/${p.id}`}>
                    {p.name}
                  </Link>
                }
                subtitle={`${p.species ?? '—'}${p.breed ? ` · ${p.breed}` : ''}`}
                badge={p.active ? <Badge tone="green">Ativo</Badge> : <Badge tone="red">Inativo</Badge>}
                meta={[
                  { label: 'Tutor', value: tutorName(p.tutorId) },
                  { label: 'Sexo', value: p.sex ?? '—' },
                  { label: 'Peso', value: p.weightKg ? `${p.weightKg} kg` : '—' },
                ]}
              />
            ))}
          </div>
          <div className="card hidden overflow-x-auto md:block">
          <table className="w-full">
            <thead>
              <tr>
                <th className="table-th">Nome</th>
                <th className="table-th">Tutor</th>
                <th className="table-th">Espécie</th>
                <th className="table-th">Raça</th>
                <th className="table-th">Sexo</th>
                <th className="table-th">Peso (kg)</th>
                <th className="table-th">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="table-td font-medium">
                    <Link
                      className="text-brand-700 hover:underline"
                      to={`/pets/${p.id}`}
                    >
                      {p.name}
                    </Link>
                  </td>
                  <td className="table-td">{tutorName(p.tutorId)}</td>
                  <td className="table-td">{p.species ?? '—'}</td>
                  <td className="table-td">{p.breed ?? '—'}</td>
                  <td className="table-td">{p.sex ?? '—'}</td>
                  <td className="table-td">{p.weightKg ?? '—'}</td>
                  <td className="table-td">
                    {p.active ? (
                      <Badge tone="green">Ativo</Badge>
                    ) : (
                      <Badge tone="red">Inativo</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}

      <Modal
        open={modalOpen}
        title="Novo pet"
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button form="pet-form" type="submit">
              Salvar
            </Button>
          </>
        }
      >
        <form id="pet-form" onSubmit={submit}>
          <Field label="Tutor responsável">
            <Select value={form.tutorId} onChange={set('tutorId')} required>
              <option value="">Selecione...</option>
              {tutors.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Nome do pet">
            <Input value={form.name} onChange={set('name')} required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Espécie">
              <Input
                value={form.species}
                onChange={set('species')}
                placeholder="Canina / Felina"
              />
            </Field>
            <Field label="Raça">
              <Input value={form.breed} onChange={set('breed')} />
            </Field>
            <Field label="Sexo">
              <Select value={form.sex} onChange={set('sex')}>
                <option value="macho">Macho</option>
                <option value="femea">Fêmea</option>
                <option value="desconhecido">Não informado</option>
              </Select>
            </Field>
            <Field label="Peso (kg)">
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.weightKg}
                onChange={set('weightKg')}
              />
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
}
