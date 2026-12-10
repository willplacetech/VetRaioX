import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../../api/client";
import { Button, ErrorAlert, Field, Input } from "../../components/ui";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.auth.forgot(email.trim());
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível enviar a solicitação.");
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
        <h1 className="text-lg font-semibold text-slate-800 mb-2">Recuperar senha</h1>
        {done ? (
          <p className="text-sm text-slate-600">
            Se o e-mail estiver cadastrado, enviaremos as instruções de redefinição.
          </p>
        ) : (
          <form onSubmit={submit}>
            <ErrorAlert message={error} />
            <Field label="E-mail cadastrado">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </Field>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Enviando..." : "Solicitar recuperação"}
            </Button>
          </form>
        )}
        <div className="mt-3 text-sm">
          <Link to="/login" className="text-brand-600 hover:underline">
            Voltar para o login
          </Link>
        </div>
      </div>
    </div>
  );
}
