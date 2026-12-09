import { useState, type FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import { api, ApiError } from "../api/client";
import { Button, ErrorAlert, Field, Input } from "../components/ui";
import { SuccessInline } from "../components/profileBits";

export default function Profile() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSaved, setPwSaved] = useState(false);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    try {
      const updated = await api.auth.updateMe({ name, phone: phone || null });
      setUser(updated);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível salvar.");
    }
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    setPwError(null);
    setPwSaved(false);
    if (newPassword.length < 8) {
      setPwError("A nova senha deve ter no mínimo 8 caracteres.");
      return;
    }
    try {
      await api.auth.changePassword({ currentPassword, newPassword });
      setPwSaved(true);
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      setPwError(err instanceof ApiError ? err.message : "Não foi possível alterar a senha.");
    }
  }

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="card">
        <h2 className="font-semibold text-slate-800 mb-3">Meus dados</h2>
        <ErrorAlert message={error} />
        <SuccessInline show={saved} text="Dados atualizados." />
        <form onSubmit={saveProfile}>
          <Field label="Nome completo">
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </Field>
          <Field label="Telefone">
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(00) 00000-0000"
            />
          </Field>
          <Button type="submit">Salvar dados</Button>
        </form>
      </div>

      <div className="card">
        <h2 className="font-semibold text-slate-800 mb-3">Alterar senha</h2>
        <ErrorAlert message={pwError} />
        <SuccessInline show={pwSaved} text="Senha alterada com sucesso." />
        <form onSubmit={changePassword}>
          <Field label="Senha atual">
            <Input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </Field>
          <Field label="Nova senha (mínimo 8 caracteres)">
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </Field>
          <Button type="submit">Alterar senha</Button>
        </form>
      </div>
    </div>
  );
}
