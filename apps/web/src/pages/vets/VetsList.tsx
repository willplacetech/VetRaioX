import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { api, ApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type { Veterinarian } from '@vet/shared';
import {
  Badge,
  Button,
  EmptyState,
  ErrorAlert,
  Field,
  Input,
  MobileCard,
  Modal,
  Spinner,
} from '../../components/ui';

interface FormState {
  name: string;
  crmv: string;
  specialty: string;
  phone: string;
  email: string;
}

const emptyForm: FormState = {
  name: '',
  crmv: '',
  specialty: '',
  phone: '',
  email: '',
};

export default function VetsList() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Veterinarian[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Veterinarian | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);

  const canCreate = user?.role === 'admin' || user?.role === 'tecnico';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.vets.list();
      setRows(res.data);
    } catch (err) {
      //setError(err instanceof ApiError ? err.message : "Erro ao carregar veterinários.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(v: Veterinarian) {
    setEditing(v);
    setForm({
      name: v.name,
      crmv: v.crmv ?? '',
      specialty: v.specialty ?? '',
      phone: v.phone ?? '',
      email: v.email ?? '',
    });
    setModalOpen(true);
  }

  const set = (k: keyof FormState) => (e: ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      if (editing) {
        await api.vets.update(editing.id, form);
      } else {
        await api.vets.create(form);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível salvar o veterinário.'
      );
    }
  }

  async function remove(v: Veterinarian) {
    if (!confirm(`Inativar o veterinário ${v.name}?`)) return;
    try {
      await api.vets.remove(v.id);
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
        <h1 className="text-lg font-semibold text-slate-800">Veterinários</h1>
        {canCreate && <Button onClick={openCreate} className="w-full sm:w-auto">Novo veterinário</Button>}
      </div>
      <ErrorAlert message={error} />
      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState text="Nenhum veterinário cadastrado." />
      ) : (
        <>
          <div className="space-y-2 md:hidden">
            {rows.map((v) => (
              <MobileCard
                key={v.id}
                title={v.name}
                subtitle={v.specialty ?? '—'}
                badge={v.active ? <Badge tone="green">Ativo</Badge> : <Badge tone="red">Inativo</Badge>}
                meta={[
                  { label: 'CRMV', value: v.crmv ?? '—' },
                  { label: 'Telefone', value: v.phone ?? '—' },
                ]}
                actions={user?.role === 'admin' ? (
                  <>
                    <Button variant="secondary" onClick={() => openEdit(v)}>Editar</Button>
                    <Button variant="danger" onClick={() => remove(v)}>Inativar</Button>
                  </>
                ) : undefined}
              />
            ))}
          </div>
          <div className="card hidden overflow-x-auto md:block">
          <table className="w-full">
            <thead>
              <tr>
                <th className="table-th">Nome</th>
                <th className="table-th">CRMV</th>
                <th className="table-th">Especialidade</th>
                <th className="table-th">Telefone</th>
                <th className="table-th">Status</th>
                {user?.role === 'admin' && <th className="table-th">Ações</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => (
                <tr key={v.id} className="border-t border-slate-100">
                  <td className="table-td">{v.name}</td>
                  <td className="table-td">{v.crmv ?? '—'}</td>
                  <td className="table-td">{v.specialty ?? '—'}</td>
                  <td className="table-td">{v.phone ?? '—'}</td>
                  <td className="table-td">
                    {v.active ? (
                      <Badge tone="green">Ativo</Badge>
                    ) : (
                      <Badge tone="red">Inativo</Badge>
                    )}
                  </td>
                  {user?.role === 'admin' && (
                    <td className="table-td">
                      <div className="flex gap-2">
                        <Button variant="secondary" onClick={() => openEdit(v)}>
                          Editar
                        </Button>
                        <Button variant="danger" onClick={() => remove(v)}>
                          Inativar
                        </Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Editar veterinário' : 'Novo veterinário'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button form="vet-form" type="submit">
              Salvar
            </Button>
          </>
        }
      >
        <form id="vet-form" onSubmit={submit}>
          <Field label="Nome completo">
            <Input value={form.name} onChange={set('name')} required />
          </Field>
          <Field label="CRMV">
            <Input
              value={form.crmv}
              onChange={set('crmv')}
              placeholder="CRMV-SP 00000"
            />
          </Field>
          <Field label="Especialidade">
            <Input value={form.specialty} onChange={set('specialty')} />
          </Field>
          <Field label="Telefone">
            <Input value={form.phone} onChange={set('phone')} />
          </Field>
          <Field label="E-mail">
            <Input type="email" value={form.email} onChange={set('email')} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
