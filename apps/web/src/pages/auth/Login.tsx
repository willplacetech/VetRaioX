import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Button, Field, Input } from "../../components/ui";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email.trim(), password);
      navigate("/", { replace: true });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-brand-50 p-4">
      <div className="text-center mb-6">
        <div className="logo-seal mx-auto mb-4 h-28 w-28 ring-4 ring-white">
          <img
            src="/WhatsApp-Image-2026-12-09-at-16.20.18.jpeg"
            alt="Selo VetView — Radiologia Veterinária, Gabriel P. Faez"
          />
        </div>
        <h1 className="text-2xl font-bold tracking-wide text-ink">
          VET<span className="text-brand-600">VIEW</span>
        </h1>
        <p className="mt-1 text-sm font-medium text-brand-700">
          Radiologia Veterinária — Gabriel P. Faez
        </p>
        <p className="mt-0.5 text-xs tracking-widest text-slate-500 uppercase">
          Precisão • Imagem • Confiança
        </p>
      </div>
      <div className="card mx-auto w-full max-w-sm px-6 py-8">
        <p className="text-sm text-slate-600 mb-4">Histórico de raio-x veterinário</p>
        <form onSubmit={submit} className="space-y-4">
          <Field label="E-mail">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@clinica.com.br"
              required
              autoComplete="username"
              autoFocus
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
        <div className="mt-3 text-sm">
          <Link to="/recuperar-senha" className="text-brand-600 hover:underline">
            Esqueci minha senha
          </Link>
        </div>
      </div>
    </div>
  );
}