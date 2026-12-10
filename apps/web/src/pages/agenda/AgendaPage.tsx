import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../../api/client";
import { Badge, Button, EmptyState, ErrorAlert, Field, Input, MobileCard, Select, Spinner } from "../../components/ui";
import { formatDateTime } from "../../lib/format";

function normalizeList<T>(response: unknown): T[] {
  const row = response as { data?: T[] };
  return Array.isArray(row.data) ? row.data : (response as unknown as T[]);
}

interface AppointmentRow {
  id: string;
  clinicName?: string | null;
  veterinarianName?: string | null;
  tutorName?: string | null;
  petName?: string | null;
  scheduledAt: string;
  status: string;
  reason?: string | null;
  notes?: string | null;
}

const STATUS_TONE: Record<string, "slate" | "green" | "red" | "blue"> = {
  agendado: "blue",
  confirmado: "slate",
  realizado: "green",
  cancelado: "red",
  no_show: "red",
};

export default function AgendaPage() {
  const [rows, setRows] = useState<AppointmentRow[]>([]);
  const [clinics, setClinics] = useState<Array<{ id: string; name: string }>>([]);
  const [vets, setVets] = useState<Array<{ id: string; name: string }>>([]);
  const [tutors, setTutors] = useState<Array<{ id: string; name: string }>>([]);
  const [pets, setPets] = useState<Array<{ id: string; name: string; tutorId: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ clinicId: "", veterinarianId: "", tutorId: "", petId: "", scheduledAt: "", reason: "" });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [appointments, clinicRes, vetRes, tutorRes, petRes] = await Promise.all([
        api.agenda.list(),
        api.clinics.list(),
        api.vets.list(),
        api.tutors.list(),
        api.pets.list(),
      ]);
      setRows(appointments as AppointmentRow[]);
      setClinics(normalizeList<{ id: string; name: string }>(clinicRes));
      setVets(normalizeList<{ id: string; name: string }>(vetRes));
      setTutors(normalizeList<{ id: string; name: string }>(tutorRes));
      setPets(petRes as Array<{ id: string; name: string; tutorId: string }>);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível carregar a agenda.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function create() {
    try {
      await api.agenda.create({
        clinicId: form.clinicId,
        veterinarianId: form.veterinarianId || null,
        tutorId: form.tutorId,
        petId: form.petId,
        scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : "",
        reason: form.reason || null,
      });
      setForm({ clinicId: "", veterinarianId: "", tutorId: "", petId: "", scheduledAt: "", reason: "" });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao agendar.");
    }
  }

  async function changeStatus(id: string, status: string) {
    await api.agenda.update(id, { status });
    await load();
  }

  const availablePets = form.tutorId ? pets.filter((pet) => pet.tutorId === form.tutorId) : pets;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-slate-800">Agenda clínica</h1>
        <p className="text-sm text-slate-500">Agendamentos por clínica/veterinário; lembretes automáticos ficam para integração oficial de mensageria.</p>
      </div>
      <ErrorAlert message={error} />

      <section className="card grid gap-3 md:grid-cols-3">
        <Field label="Clínica"><Select value={form.clinicId} onChange={(e) => setForm({ ...form, clinicId: e.target.value })}><option value="">Selecione</option>{clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="Veterinário"><Select value={form.veterinarianId} onChange={(e) => setForm({ ...form, veterinarianId: e.target.value })}><option value="">Selecione</option>{vets.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</Select></Field>
        <Field label="Tutor"><Select value={form.tutorId} onChange={(e) => setForm({ ...form, tutorId: e.target.value, petId: "" })}><option value="">Selecione</option>{tutors.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
        <Field label="Pet"><Select value={form.petId} onChange={(e) => setForm({ ...form, petId: e.target.value })}><option value="">Selecione</option>{availablePets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
        <Field label="Data/hora"><Input type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} /></Field>
        <Field label="Motivo"><Input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Ex.: revisão pós-raio-x" /></Field>
        <div className="md:col-span-3"><Button className="w-full md:w-auto" onClick={create} disabled={!form.clinicId || !form.tutorId || !form.petId || !form.scheduledAt}>Agendar</Button></div>
      </section>

      {loading ? <Spinner /> : rows.length === 0 ? <EmptyState text="Nenhum agendamento registrado." /> : (
        <>
          <div className="space-y-2 md:hidden">
            {rows.map((row) => (
              <MobileCard
                key={row.id}
                title={`${row.petName} · ${formatDateTime(row.scheduledAt)}`}
                subtitle={`${row.tutorName} · ${row.clinicName}`}
                badge={<Badge tone={STATUS_TONE[row.status] ?? "slate"}>{row.status}</Badge>}
                meta={[
                  { label: 'Veterinário', value: row.veterinarianName ?? '—' },
                  { label: 'Motivo', value: row.reason ?? '—' },
                ]}
                actions={
                  <Select value={row.status} onChange={(e) => changeStatus(row.id, e.target.value)} aria-label={`Status do agendamento de ${row.petName}`}>
                    {Object.keys(STATUS_TONE).map((status) => <option key={status} value={status}>{status}</option>)}
                  </Select>
                }
              />
            ))}
          </div>
          <section className="card hidden overflow-x-auto md:block">
          <table className="w-full">
            <thead><tr><th className="table-th">Data</th><th className="table-th">Pet/Tutor</th><th className="table-th">Clínica/Veterinário</th><th className="table-th">Motivo</th><th className="table-th">Status</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-slate-100">
                  <td className="table-td">{formatDateTime(row.scheduledAt)}</td>
                  <td className="table-td">{row.petName} / {row.tutorName}</td>
                  <td className="table-td">{row.clinicName} / {row.veterinarianName ?? "—"}</td>
                  <td className="table-td text-xs">{row.reason ?? "—"}</td>
                  <td className="table-td">
                    <Select value={row.status} onChange={(e) => changeStatus(row.id, e.target.value)}>
                      {Object.keys(STATUS_TONE).map((status) => <option key={status} value={status}>{status}</option>)}
                    </Select>
                    <Badge tone={STATUS_TONE[row.status] ?? "slate"}>{row.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        </>
      )}
    </div>
  );
}
