import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { api, ApiError } from "../../api/client";
import { ROLE_LABELS, USER_ROLES, type SessionUser } from "@vet/shared";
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
} from "../../components/ui";

interface FormState {
  name: string;
  email: string;
  password: string;
  role: string;
  phone: string;
  active: string;
}

const emptyForm: FormState = {
  name: "",
  email: "",
  password: "",
  role: "tecnico",
  phone: "",
  active: "true",
};

export default function UsersList() {
  const [rows, setRows] = useState<SessionUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SessionUser | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.users.list();
      setRows(res.data);
    } catch (err) {
      //setError(err instanceof ApiError ? err.message : "Erro ao carregar usuários.");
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

  function openEdit(u: SessionUser) {
    setEditing(u);
    setForm({
      name: u.name,
      email: u.email,
      password: "",
      role: u.role,
      phone: u.phone ?? "",
      active: u.active ? "true" : "false",
    });
    setModalOpen(true);
  }

  const set = (k: keyof FormState) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      if (editing) {
        await api.users.update(editing.id, {
          name: form.name,
          phone: form.phone || null,
          role: form.role,
          active: form.active === "true",
        });
      } else {
        await api.users.create({
          name: form.name,
          email: form.email,
          password: form.password,
          role: form.role,
          phone: form.phone || null,
        });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível salvar o usuário.");
    }
  }

  async function remove(u: SessionUser) {
    if (!confirm(`Inativar o usuário ${u.name}?`)) return;
    try {
      await api.users.remove(u.id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível remover.");
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-lg font-semibold text-slate-800">Usuários</h1>
        <Button onClick={openCreate} className="w-full sm:w-auto">Novo usuário</Button>
      </div>
      <ErrorAlert message={error} />
      {loading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <EmptyState text="Nenhum usuário cadastrado." />
      ) : (
        <>
          <div className="space-y-2 md:hidden">
            {rows.map((u) => (
              <MobileCard
                key={u.id}
                title={u.name}
                subtitle={u.email}
                badge={<Badge>{ROLE_LABELS[u.role]}</Badge>}
                meta={[
                  { label: 'Telefone', value: u.phone ?? '—' },
                  { label: 'Status', value: u.active ? 'Ativo' : 'Inativo' },
                ]}
                actions={
                  <>
                    <Button variant="secondary" onClick={() => openEdit(u)}>Editar</Button>
                    <Button variant="danger" onClick={() => remove(u)}>Inativar</Button>
                  </>
                }
              />
            ))}
          </div>
          <div className="card hidden overflow-x-auto md:block">
          <table className="w-full">
            <thead>
              <tr>
                <th className="table-th">Nome</th>
                <th className="table-th">E-mail</th>
                <th className="table-th">Papel</th>
                <th className="table-th">Telefone</th>
                <th className="table-th">Status</th>
                <th className="table-th">Ações</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id} className="border-t border-slate-100">
                  <td className="table-td">{u.name}</td>
                  <td className="table-td">{u.email}</td>
                  <td className="table-td">
                    <Badge>{ROLE_LABELS[u.role]}</Badge>
                  </td>
                  <td className="table-td">{u.phone ?? "—"}</td>
                  <td className="table-td">
                    {u.active ? <Badge tone="green">Ativo</Badge> : <Badge tone="red">Inativo</Badge>}
                  </td>
                  <td className="table-td">
                    <div className="flex gap-2">
                      <Button variant="secondary" onClick={() => openEdit(u)}>
                        Editar
                      </Button>
                      <Button variant="danger" onClick={() => remove(u)}>
                        Inativar
                      </Button>
                    </div>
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
        title={editing ? "Editar usuário" : "Novo usuário"}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button form="user-form" type="submit">
              Salvar
            </Button>
          </>
        }
      >
        <form id="user-form" onSubmit={submit}>
          <Field label="Nome completo">
            <Input value={form.name} onChange={set("name")} required />
          </Field>
          <Field label="E-mail">
            <Input type="email" value={form.email} onChange={set("email")} required disabled={!!editing} />
          </Field>
          {!editing && (
            <Field label="Senha (mínimo 8 caracteres)">
              <Input type="password" value={form.password} onChange={set("password")} required minLength={8} />
            </Field>
          )}
          <Field label="Papel">
            <Select value={form.role} onChange={set("role")}>
              {USER_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Telefone">
            <Input value={form.phone} onChange={set("phone")} />
          </Field>
          {editing && (
            <Field label="Status">
              <Select value={form.active} onChange={set("active")}>
                <option value="true">Ativo</option>
                <option value="false">Inativo</option>
              </Select>
            </Field>
          )}
        </form>
      </Modal>
    </div>
  );
}
