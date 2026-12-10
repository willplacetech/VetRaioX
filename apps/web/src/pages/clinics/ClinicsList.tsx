import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { api, ApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type { Clinic } from '@vet/shared';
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
  cnpj: string;
  phone: string;
  email: string;
  responsible: string;
}

const emptyForm: FormState = {
  name: '',
  cnpj: '',
  phone: '',
  email: '',
  responsible: '',
};

export default function ClinicsList() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Clinic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Clinic | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.clinics.list();
      setRows(res.data);
    } catch (err) {
      //setError(err instanceof ApiError ? err.message : "Erro ao carregar clínicas.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const isAdmin = user?.role === 'admin';

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(c: Clinic) {
    setEditing(c);
    setForm({
      name: c.name,
      cnpj: c.cnpj ?? '',
      phone: c.phone ?? '',
      email: c.email ?? '',
      responsible: (c as unknown as { responsible?: string }).responsible ?? '',
    });
    setModalOpen(true);
  }

  const set = (k: keyof FormState) => (e: ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      if (editing) {
        await api.clinics.update(editing.id, form);
      } else {
        await api.clinics.create(form);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível salvar a clínica.'
      );
    }
  }

  async function remove(c: Clinic) {
    if (!confirm(`Inativar a clínica ${c.name}?`)) return;
    try {
      await api.clinics.remove(c.id);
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
        <h1 className="text-lg font-semibold text-slate-800">Clínicas</h1>
        {isAdmin && <Button onClick={openCreate} className="w-full sm:w-auto">Nova clínica</Button>}
      </div>
      <ErrorAlert message={error} />
      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState text="Nenhuma clínica cadastrada." />
      ) : (
        <>
          <div className="space-y-2 md:hidden">
            {rows.map((c) => (
              <MobileCard
                key={c.id}
                title={c.name}
                subtitle={c.email ?? '—'}
                badge={c.active ? <Badge tone="green">Ativa</Badge> : <Badge tone="red">Inativa</Badge>}
                meta={[
                  { label: 'CNPJ', value: c.cnpj ?? '—' },
                  { label: 'Telefone', value: c.phone ?? '—' },
                ]}
                actions={isAdmin ? (
                  <>
                    <Button variant="secondary" onClick={() => openEdit(c)}>Editar</Button>
                    <Button variant="danger" onClick={() => remove(c)}>Inativar</Button>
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
                <th className="table-th">CNPJ</th>
                <th className="table-th">Telefone</th>
                <th className="table-th">E-mail</th>
                <th className="table-th">Status</th>
                {isAdmin && <th className="table-th">Ações</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-t border-slate-100">
                  <td className="table-td">{c.name}</td>
                  <td className="table-td">{c.cnpj ?? '—'}</td>
                  <td className="table-td">{c.phone ?? '—'}</td>
                  <td className="table-td">{c.email ?? '—'}</td>
                  <td className="table-td">
                    {c.active ? (
                      <Badge tone="green">Ativa</Badge>
                    ) : (
                      <Badge tone="red">Inativa</Badge>
                    )}
                  </td>
                  {isAdmin && (
                    <td className="table-td">
                      <div className="flex gap-2">
                        <Button variant="secondary" onClick={() => openEdit(c)}>
                          Editar
                        </Button>
                        <Button variant="danger" onClick={() => remove(c)}>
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
        title={editing ? 'Editar clínica' : 'Nova clínica'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button form="clinic-form" type="submit">
              Salvar
            </Button>
          </>
        }
      >
        <form id="clinic-form" onSubmit={submit}>
          <Field label="Nome da clínica">
            <Input value={form.name} onChange={set('name')} required />
          </Field>
          <Field label="CNPJ">
            <Input
              value={form.cnpj}
              onChange={set('cnpj')}
              placeholder="00.000.000/0001-00"
            />
          </Field>
          <Field label="Telefone">
            <Input value={form.phone} onChange={set('phone')} />
          </Field>
          <Field label="E-mail">
            <Input type="email" value={form.email} onChange={set('email')} />
          </Field>
          <Field label="Responsável">
            <Input value={form.responsible} onChange={set('responsible')} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
