import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { api, ApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type { Tutor } from '@vet/shared';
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
  Textarea,
} from '../../components/ui';

interface FormState {
  name: string;
  cpfCnpj: string;
  phone: string;
  email: string;
  notes: string;
}

const emptyForm: FormState = {
  name: '',
  cpfCnpj: '',
  phone: '',
  email: '',
  notes: '',
};

export default function TutorsList() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Tutor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Tutor | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);

  const canEdit = user?.role === 'admin' || user?.role === 'tecnico';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.tutors.list();
      setRows(res.data);
    } catch (err) {
      //setError(err instanceof ApiError ? err.message : "Erro ao carregar tutores.");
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

  function openEdit(t: Tutor) {
    setEditing(t);
    setForm({
      name: t.name,
      cpfCnpj: t.cpfCnpj ?? '',
      phone: t.phone ?? '',
      email: t.email ?? '',
      notes: t.notes ?? '',
    });
    setModalOpen(true);
  }

  const set =
    (k: keyof FormState) =>
    (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      if (editing) {
        await api.tutors.update(editing.id, form);
      } else {
        await api.tutors.create(form);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível salvar o tutor.'
      );
    }
  }

  async function remove(t: Tutor) {
    if (!confirm(`Inativar o tutor ${t.name}?`)) return;
    try {
      await api.tutors.remove(t.id);
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Não foi possível remover.'
      );
    }
  }

  async function invite(t: Tutor) {
    try {
      const result = await api.portal.createInvitation({
        tutorId: t.id,
        expiresDays: 7,
      });
      const url = `${window.location.origin}${result.inviteUrl}`;
      window.prompt(
        'Link temporário do portal do tutor (copie e envie pelo canal escolhido):',
        url
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível criar convite.'
      );
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-lg font-semibold text-slate-800">
          Tutores (clientes)
        </h1>
        {canEdit && <Button onClick={openCreate} className="w-full sm:w-auto">Novo tutor</Button>}
      </div>
      <ErrorAlert message={error} />
      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState text="Nenhum tutor cadastrado." />
      ) : (
        <>
          <div className="space-y-2 md:hidden">
            {rows.map((t) => (
              <MobileCard
                key={t.id}
                title={t.name}
                subtitle={t.email ?? '—'}
                badge={t.active ? <Badge tone="green">Ativo</Badge> : <Badge tone="red">Inativo</Badge>}
                meta={[
                  { label: 'Documento', value: t.cpfCnpj ?? '—' },
                  { label: 'Telefone', value: t.phone ?? '—' },
                ]}
                actions={canEdit ? (
                  <>
                    <Button variant="secondary" onClick={() => openEdit(t)}>Editar</Button>
                    {user?.role === 'admin' && (
                      <Button variant="secondary" onClick={() => invite(t)}>Convite portal</Button>
                    )}
                    {user?.role === 'admin' && (
                      <Button variant="danger" onClick={() => remove(t)}>Inativar</Button>
                    )}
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
                <th className="table-th">Documento</th>
                <th className="table-th">Telefone</th>
                <th className="table-th">E-mail</th>
                <th className="table-th">Status</th>
                {canEdit && <th className="table-th">Ações</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className="border-t border-slate-100">
                  <td className="table-td">{t.name}</td>
                  <td className="table-td">{t.cpfCnpj ?? '—'}</td>
                  <td className="table-td">{t.phone ?? '—'}</td>
                  <td className="table-td">{t.email ?? '—'}</td>
                  <td className="table-td">
                    {t.active ? (
                      <Badge tone="green">Ativo</Badge>
                    ) : (
                      <Badge tone="red">Inativo</Badge>
                    )}
                  </td>
                  {canEdit && (
                    <td className="table-td">
                      <div className="flex gap-2">
                        <Button variant="secondary" onClick={() => openEdit(t)}>
                          Editar
                        </Button>
                        {user?.role === 'admin' && (
                          <Button variant="secondary" onClick={() => invite(t)}>
                            Convite portal
                          </Button>
                        )}
                        {user?.role === 'admin' && (
                          <Button variant="danger" onClick={() => remove(t)}>
                            Inativar
                          </Button>
                        )}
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
        title={editing ? 'Editar tutor' : 'Novo tutor'}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button form="tutor-form" type="submit">
              Salvar
            </Button>
          </>
        }
      >
        <form id="tutor-form" onSubmit={submit}>
          <Field label="Nome completo">
            <Input value={form.name} onChange={set('name')} required />
          </Field>
          <Field label="CPF ou CNPJ">
            <Input value={form.cpfCnpj} onChange={set('cpfCnpj')} />
          </Field>
          <Field label="Telefone / WhatsApp">
            <Input value={form.phone} onChange={set('phone')} />
          </Field>
          <Field label="E-mail">
            <Input type="email" value={form.email} onChange={set('email')} />
          </Field>
          <Field label="Observações">
            <Textarea value={form.notes} onChange={set('notes')} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
