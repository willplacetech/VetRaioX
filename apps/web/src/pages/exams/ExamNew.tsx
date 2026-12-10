import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, ApiError } from "../../api/client";
import { useOffline } from "../../context/OfflineContext";
import type { Clinic, Pet, Veterinarian } from "@vet/shared";
import { Badge, Button, ErrorAlert, Field, Input, Select, Spinner, Textarea } from "../../components/ui";

interface ExistingForm {
  clinicId: string;
  veterinarianId: string;
  petId: string;
  examAt: string;
  indication: string;
  bodyRegion: string;
  technicalNotes: string;
}

interface LocalTutorForm {
  name: string;
  phone: string;
  email: string;
}

interface LocalPetForm {
  name: string;
  species: string;
  breed: string;
  sex: string;
  weightKg: string;
}

function localNowInput(): string {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

export default function ExamNew() {
  const navigate = useNavigate();
  const { online, saveDraft, enqueueDraftFiles, syncNow } = useOffline();
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [vets, setVets] = useState<Veterinarian[]>([]);
  const [pets, setPets] = useState<Pet[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [compress, setCompress] = useState(true);
  const [files, setFiles] = useState<File[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<ExistingForm>({
    clinicId: "",
    veterinarianId: "",
    petId: "",
    examAt: localNowInput(),
    indication: "",
    bodyRegion: "",
    technicalNotes: "",
  });
  const [tutor, setTutor] = useState<LocalTutorForm>({ name: "", phone: "", email: "" });
  const [localPet, setLocalPet] = useState<LocalPetForm>({
    name: "",
    species: "",
    breed: "",
    sex: "desconhecido",
    weightKg: "",
  });

  useEffect(() => {
    (async () => {
      try {
        const [clinicRes, vetRes, petRes] = await Promise.all([
          api.clinics.list(),
          api.vets.list(),
          api.pets.list(),
        ]);
        setClinics(clinicRes.data);
        setVets(vetRes.data);
        setPets(petRes);
        setForm((f) => ({
          ...f,
          clinicId: clinicRes.data[0]?.id ?? "",
          veterinarianId: vetRes.data[0]?.id ?? "",
          petId: petRes[0]?.id ?? "",
        }));
        if (petRes.length === 0) setMode("new");
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Não foi possível carregar as opções.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const set =
    (k: keyof ExistingForm) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  const setTutorField =
    (k: keyof LocalTutorForm) => (e: ChangeEvent<HTMLInputElement>) =>
      setTutor((f) => ({ ...f, [k]: e.target.value }));

  const setPetField =
    (k: keyof LocalPetForm) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setLocalPet((f) => ({ ...f, [k]: e.target.value }));

  function handleFiles(e: ChangeEvent<HTMLInputElement>) {
    setFiles(Array.from(e.target.files ?? []));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setInfo(null);

    if (mode === "new" && (!tutor.name.trim() || !localPet.name.trim())) {
      setError("Informe o nome do tutor e do pet para o rascunho offline.");
      setSaving(false);
      return;
    }

    const base = {
      clinicId: form.clinicId,
      veterinarianId: form.veterinarianId,
      examAt: new Date(form.examAt).toISOString(),
      indication: form.indication || null,
      bodyRegion: form.bodyRegion || null,
      technicalNotes: form.technicalNotes || null,
    };

    try {
      const shouldQueue = !online || mode === "new" || files.length > 0;

      if (!shouldQueue) {
        const exam = await api.exams.create({ ...base, petId: form.petId });
        navigate(`/exames/${exam.id}`);
        return;
      }

      const localNew =
        mode === "new"
          ? {
              tutor: {
                name: tutor.name,
                phone: tutor.phone || undefined,
                email: tutor.email || undefined,
              },
              pet: {
                name: localPet.name,
                species: localPet.species || undefined,
                breed: localPet.breed || undefined,
                sex: localPet.sex,
                weightKg: localPet.weightKg ? Number(localPet.weightKg) : null,
              },
            }
          : undefined;

      const draftId = await saveDraft(
        mode === "existing" ? { ...base, petId: form.petId } : base,
        localNew
      );
      if (files.length > 0) await enqueueDraftFiles(draftId, files, compress);
      setInfo("Exame guardado neste dispositivo. As imagens seguem para a fila de sincronização.");
      if (online) await syncNow();
      navigate("/fila");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Não foi possível registrar o exame.");
      setSaving(false);
    }
  }

  if (loading) return <Spinner label="Carregando cadastros..." />;

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link to="/exames" className="text-sm text-brand-700 hover:underline">
            ← Exames
          </Link>
          <h1 className="text-lg font-semibold text-slate-800">Novo exame</h1>
        </div>
        <Badge tone={online ? "green" : "red"}>{online ? "Online" : "Offline — rascunho local"}</Badge>
      </div>

      <ErrorAlert message={error} />
      {info && <div className="rounded-md border border-brand-100 bg-brand-50 px-3 py-2 text-sm text-brand-800">{info}</div>}

      <form onSubmit={submit} className="card space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Clínica">
            <Select value={form.clinicId} onChange={set("clinicId")} required>
              <option value="">Selecione...</option>
              {clinics.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Veterinário solicitante">
            <Select value={form.veterinarianId} onChange={set("veterinarianId")} required>
              <option value="">Selecione...</option>
              {vets.map((v) => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Origem do pet">
          <Select value={mode} onChange={(e) => setMode(e.target.value as "existing" | "new")}>
            <option value="existing">Pet já cadastrado</option>
            <option value="new">Cadastrar tutor e pet no rascunho offline</option>
          </Select>
        </Field>

        {mode === "existing" ? (
          <Field label="Pet">
            <Select value={form.petId} onChange={set("petId")} required>
              <option value="">Selecione...</option>
              {pets.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </Select>
          </Field>
        ) : (
          <div className="rounded-md border border-slate-200 p-3">
            <div className="mb-2 text-sm font-medium text-slate-700">Cadastro local resolvido na sincronização</div>
            <div className="grid gap-3 md:grid-cols-3">
              <Field label="Tutor — nome">
                <Input value={tutor.name} onChange={setTutorField("name")} required />
              </Field>
              <Field label="Telefone">
                <Input value={tutor.phone} onChange={setTutorField("phone")} inputMode="tel" />
              </Field>
              <Field label="E-mail">
                <Input value={tutor.email} onChange={setTutorField("email")} type="email" />
              </Field>
              <Field label="Pet — nome">
                <Input value={localPet.name} onChange={setPetField("name")} required />
              </Field>
              <Field label="Espécie">
                <Input value={localPet.species} onChange={setPetField("species")} placeholder="Canina / Felina" />
              </Field>
              <Field label="Raça">
                <Input value={localPet.breed} onChange={setPetField("breed")} />
              </Field>
              <Field label="Sexo">
                <Select value={localPet.sex} onChange={setPetField("sex")}>
                  <option value="macho">Macho</option>
                  <option value="femea">Fêmea</option>
                  <option value="desconhecido">Não informado</option>
                </Select>
              </Field>
              <Field label="Peso (kg)">
                <Input type="number" step="0.01" min="0" value={localPet.weightKg} onChange={setPetField("weightKg")} />
              </Field>
            </div>
          </div>
        )}

        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Data e hora da captura">
            <Input type="datetime-local" value={form.examAt} onChange={set("examAt")} required />
          </Field>
          <Field label="Região anatômica">
            <Input value={form.bodyRegion} onChange={set("bodyRegion")} placeholder="Ex.: tórax lateral" />
          </Field>
        </div>
        <Field label="Indicação clínica">
          <Textarea value={form.indication} onChange={set("indication")} />
        </Field>
        <Field label="Observação técnica">
          <Textarea value={form.technicalNotes} onChange={set("technicalNotes")} />
        </Field>

        <Field label="Imagens JPEG/PNG (opcional; ficam na fila se houver rede instável)">
          <input
            ref={fileRef}
            type="file"
            multiple
            accept="image/jpeg,image/png"
            onChange={handleFiles}
            className="block text-sm text-slate-600 file:mr-3 file:rounded file:border-0 file:bg-brand-600 file:px-3 file:py-2 file:text-white hover:file:bg-brand-700"
          />
          {files.length > 0 && (
            <div className="mt-2 text-sm text-slate-600">
              {files.length} arquivo(s): {files.map((f) => f.name).join(", ")}
            </div>
          )}
          <label className="mt-2 flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={compress}
              onChange={(e) => setCompress(e.target.checked)}
            />
            Comprimir imagens no tablet antes do envio (JPEG até 1600 px)
          </label>
        </Field>

        <div className="flex justify-end gap-2 max-md:flex-col">
          <Button type="button" variant="secondary" onClick={() => navigate("/exames")} className="w-full md:w-auto">
            Cancelar
          </Button>
          <Button type="submit" disabled={saving} className="w-full md:w-auto">
            {saving ? "Salvando..." : online && mode === "existing" && files.length === 0 ? "Registrar exame" : "Guardar e sincronizar depois"}
          </Button>
        </div>
      </form>
    </div>
  );
}
