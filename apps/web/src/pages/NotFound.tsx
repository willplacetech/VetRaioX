import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 text-center">
      <h1 className="text-xl font-semibold text-slate-800">Página não encontrada</h1>
      <p className="text-sm text-slate-500">O endereço acessado não existe neste sistema.</p>
      <Link to="/" className="text-brand-600 hover:underline text-sm">
        Voltar para o início
      </Link>
    </div>
  );
}
