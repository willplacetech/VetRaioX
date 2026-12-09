import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api, ApiError } from "../../api/client";
import { Badge, Button, ErrorAlert, Spinner } from "../../components/ui";

interface PortalExam {
  id: string;
  protocol: string;
  examAt: string;
  status: string;
  reportImpression?: string | null;
  retentionDueOn?: string | null;
  images: Array<{ id: string; filename: string; format: string; url?: string | null }>;
}

interface PortalPet {
  id: string;
  name: string;
  species?: string | null;
  breed?: string | null;
  exams: PortalExam[];
}

interface PortalData {
  invitation: { id: string; expiresAt: string; acceptedAt?: string | null; consentTermVersion?: string | null };
  tutor: { name: string; phone?: string | null; email?: string | null } | null;
  pets: PortalPet[];
}

export default function PortalInvitePage() {
  const { token = "" } = useParams();
  const [data, setData] = useState<PortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const result = await api.portal.publicInvitation(token);
      setData(result as unknown as PortalData);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Convite indisponível.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [token]);

  async function accept() {
    if (!consent) return;
    setBusy(true);
    try {
      await api.portal.acceptInvitation(token, true);
      setAccepted(true);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível registrar o consentimento.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner label="Carregando convite do tutor..." />;

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <div className="card">
        <h1 className="text-lg font-semibold text-slate-800">Portal do tutor — acesso restrito</h1>
        <p className="text-sm text-slate-500">Visualização dos pets e exames vinculados a este convite. O link expira e não substitui o prontuário clínico interno.</p>
      </div>
      <ErrorAlert message={error} />

      {data && (
        <>
          <section className="card">
            <div className="font-medium">{data.tutor?.name ?? "Tutor"}</div>
            <div className="text-sm text-slate-500">{data.tutor?.email ?? ""} · {data.tutor?.phone ?? ""}</div>
            <div className="mt-2 text-sm">Validade do convite: {new Date(data.invitation.expiresAt).toLocaleString("pt-BR")}</div>
            {data.invitation.acceptedAt && <Badge tone="green">Consentimento registrado em {new Date(data.invitation.acceptedAt).toLocaleString("pt-BR")}</Badge>}
          </section>

          {!data.invitation.acceptedAt && (
            <section className="card space-y-2">
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                Li e concordo com a visualização dos resultados dos meus pets para acompanhamento clínico, conforme termo {data.invitation.consentTermVersion ?? "interno"}.
              </label>
              <Button onClick={accept} disabled={!consent || busy}>{busy ? "Registrando..." : "Aceitar termo e ver resultados"}</Button>
            </section>
          )}

          {(accepted || data.invitation.acceptedAt) && data.pets.map((pet) => (
            <section key={pet.id} className="card space-y-3">
              <div>
                <h2 className="font-semibold text-slate-800">{pet.name}</h2>
                <div className="text-sm text-slate-500">{pet.species ?? ""} · {pet.breed ?? ""}</div>
              </div>
              {pet.exams.length === 0 ? <p className="text-sm text-slate-500">Nenhum exame liberado neste vínculo.</p> : pet.exams.map((exam) => (
                <article key={exam.id} className="rounded border border-slate-200 p-3">
                  <div className="flex justify-between gap-2">
                    <strong className="text-sm">{exam.protocol}</strong>
                    <Badge tone="slate">{exam.status}</Badge>
                  </div>
                  <div className="text-xs text-slate-500">{new Date(exam.examAt).toLocaleString("pt-BR")} · guarda até {exam.retentionDueOn ? new Date(exam.retentionDueOn).toLocaleDateString("pt-BR") : "—"}</div>
                  {exam.reportImpression && <p className="mt-2 text-sm text-slate-700">{exam.reportImpression}</p>}
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    {exam.images.map((image) => (
                      <div key={image.id} className="rounded bg-slate-50 p-2 text-xs">
                        {image.url ? <img src={image.url} alt={image.filename} className="mb-1 h-20 w-full object-cover" /> : <div className="mb-1 flex h-20 items-center justify-center bg-slate-200 text-slate-500">{image.format.toUpperCase()}</div>}
                        <div className="truncate">{image.filename}</div>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </section>
          ))}
        </>
      )}
    </div>
  );
}
