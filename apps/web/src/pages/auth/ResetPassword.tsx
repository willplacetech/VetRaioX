import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../../api/client";
import { Button, ErrorAlert, Field, Input } from "../../components/ui";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("As senhas não conferem.");
      return;
    }
    if (password.length < 8) {
      setError("A senha deve ter no mínimo 8 caracteres.");
      return;
    }
    setLoading(true);
    try {
      await api.auth.reset(token, password);
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível redefinir a senha.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-brand-50 p-4">
      <span className="logo-seal mb-4 h-16 w-16">
        <img src="/brand/vetview-mark.svg" alt="" aria-hidden="true" />
      </span>
      <div className="card w-full max-w-sm">
        <h1 className="text-lg font-semibold text-slate-800 mb-2">Nova senha</h1>
        {done ? (
          <p className="text-sm text-slate-600">
            Senha redefinida com sucesso.{" "}
            <Link to="/login" className="text-brand-600 hover:underline">
              Entrar
            </Link>
          </p>
        ) : (
          <form onSubmit={submit}>
            <ErrorAlert message={error} />
            <Field label="Nova senha">
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </Field>
            <Field label="Confirmar nova senha">
              <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
            </Field>
            <Button type="submit" disabled={loading || !token} className="w-full">
              {loading ? "Salvando..." : "Definir nova senha"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
