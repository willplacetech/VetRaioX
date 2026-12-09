import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ApiError } from "../../api/client";
import { Button, ErrorAlert, Field, Input } from "../../components/ui";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao entrar. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 p-4">
      <div className="text-center mb-6">
        <img
          src="/WhatsApp-Image-2026-12-09-at-16.20.18.jpeg"
          alt="VetX-Ray"
          className="h-24 w-auto max-w-full mb-4"
        />
      </div>
      <div className="card w-full max-sm:max-w-sm">
        <h1 className="text-xl font-semibold text-slate-800 mb-1">VetX-Ray</h1>
        <p className="text-sm text-slate-500 mb-4">Histórico de raio-x veterinário</p>
        <ErrorAlert message={error} />
        <form onSubmit={submit}>
          <Field label="E-mail">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@clinica.com.br"
              required
              autoComplete="username"
            />
          </Field>
          <Field label="Senha">
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Senha"
              required
              autoComplete="current-password"
            />
          </Field>
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? "Entrando..." : "Entrar"}
          </Button>
        </form>
        <div className="mt-3 text-sm text-slate-500">
          <Link to="/recuperar-senha" className="text-brand-600 hover:underline">
            Esqueci minha senha
          </Link>
        </div>
      </div>
    </div>
  );
}
