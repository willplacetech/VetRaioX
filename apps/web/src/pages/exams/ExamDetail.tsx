import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useOffline } from '../../context/OfflineContext';
import {
  EXAM_STATUS_LABELS,
  type ExamDetail,
  type ImageAsset,
} from '@vet/shared';
import {
  Badge,
  Button,
  EmptyState,
  ErrorAlert,
  Field,
  Spinner,
} from '../../components/ui';
import { DicomViewer } from '../../components/dicom/DicomViewer';
import { ReportEditor } from '../../components/report/ReportEditor';
import { formatBytes, formatDateTime, formatDate } from '../../lib/format';

export default function ExamDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const { online, enqueueExamFiles } = useOffline();
  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [images, setImages] = useState<ImageAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [dicomBuffer, setDicomBuffer] = useState<ArrayBuffer | null>(null);
  const [dicomError, setDicomError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const canEdit = user?.role === 'admin' || user?.role === 'tecnico';
  const canReport = user?.role === 'admin' || user?.role === 'veterinario';
  const canDelete = user?.role === 'admin';
  const selectedImage =
    images.find((image) => image.id === selectedImageId) ?? images[0] ?? null;

  useEffect(() => {
    let cancelled = false;
    setDicomBuffer(null);
    setDicomError(null);
    if (selectedImage?.format !== 'dicom' || !exam?.id) return;
    api.exams
      .dicomData(exam.id, selectedImage.id)
      .then((buffer) => {
        if (!cancelled) setDicomBuffer(buffer);
      })
      .catch(() => {
        if (!cancelled)
          setDicomError(
            'Não foi possível carregar o byte original do DICOM pela API.'
          );
      });
    return () => {
      cancelled = true;
    };
  }, [exam?.id, selectedImage?.format, selectedImage?.id]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [detail, imageList] = await Promise.all([
        api.exams.get(id),
        api.exams.listImages(id),
      ]);
      setExam(detail);
      setImages(imageList);
    } catch (err) {
      //setError(err instanceof ApiError ? err.message : "Erro ao carregar exame.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0 || !exam) return;
    setUploading(true);
    setError(null);
    setInfo(null);
    try {
      if (!online) {
        await enqueueExamFiles(exam.id, files, true);
        setInfo(
          `${files.length} imagem(ns) guardadas offline; a fila enviará quando a rede voltar.`
        );
      } else {
        await api.exams.uploadImages(exam.id, files);
        await load();
      }
      if (inputRef.current) inputRef.current.value = '';
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível enviar as imagens.'
      );
    } finally {
      setUploading(false);
    }
  }

  async function removeImage(image: ImageAsset) {
    if (
      !confirm(
        `Remover a imagem ${image.originalFilename}? O original permanece guardado por retenção.`
      )
    )
      return;
    try {
      await api.exams.removeImage(image.id);
      await load();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível remover a imagem.'
      );
    }
  }

  if (loading) return <Spinner />;
  if (!exam) return <EmptyState text="Exame não encontrado." />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link to="/exames" className="text-sm text-brand-700 hover:underline">
            ← Exames
          </Link>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold text-slate-800">
              {exam.protocol}
            </h1>
            <Badge tone={exam.status === 'laudado' ? 'green' : 'slate'}>
              {EXAM_STATUS_LABELS[exam.status]}
            </Badge>
            {exam.legalHold && <Badge tone="red">Retenção legal</Badge>}
          </div>
        </div>
        {exam.petId && (
          <Link to={`/pets/${exam.petId}`} className="btn-secondary text-sm">
            Ver timeline do pet
          </Link>
        )}
      </div>

      <ErrorAlert message={error} />
      {info && (
        <div className="rounded-md border border-brand-100 bg-brand-50 px-3 py-2 text-sm text-brand-800">
          {info}
        </div>
      )}

      <div className="card grid gap-3 sm:grid-cols-2 md:grid-cols-3">
        <div>
          <div className="label">Pet</div>
          <div className="font-medium">{exam.petName ?? '—'}</div>
          <div className="text-sm text-slate-500">
            Tutor: {exam.tutorName ?? '—'}
          </div>
        </div>
        <div>
          <div className="label">Clínica / Veterinário</div>
          <div>{exam.clinicName ?? '—'}</div>
          <div className="text-sm text-slate-500">
            {exam.veterinarianName ?? '—'}
          </div>
        </div>
        <div>
          <div className="label">Captura / guarda</div>
          <div>{formatDateTime(exam.examAt)}</div>
          <div className="text-sm text-slate-500">
            Guardado até {formatDate(exam.retentionDueOn)} (mínimo legal de 5
            anos)
          </div>
        </div>
        <div>
          <div className="label">Região anatômica</div>
          <div>{exam.bodyRegion ?? '—'}</div>
        </div>
        <div>
          <div className="label">Indicação</div>
          <div className="text-sm">{exam.indication ?? '—'}</div>
        </div>
        <div>
          <div className="label">Observação técnica</div>
          <div className="text-sm">{exam.technicalNotes ?? '—'}</div>
        </div>
      </div>

      <ReportEditor exam={exam} canEdit={canReport} onSaved={setExam} />

      {canEdit && (
        <div className="card space-y-2">
          <Field label="Enviar imagens JPEG, PNG ou DICOM (.dcm; máx. 10 arquivos)">
            <input
              ref={inputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,.dcm,application/dicom,application/octet-stream"
              onChange={handleFiles}
              disabled={uploading}
              className="block text-sm text-slate-600 file:mr-3 file:rounded file:border-0 file:bg-brand-600 file:px-3 file:py-2 file:text-white hover:file:bg-brand-700"
            />
          </Field>
          {uploading && (
            <p className="text-sm text-slate-500">
              Processando e enviando imagens...
            </p>
          )}
        </div>
      )}

      {images.length === 0 ? (
        <EmptyState text="Nenhuma imagem enviada neste exame." />
      ) : (
        <div className="space-y-3">
          {selectedImage && (
            <div className="card space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div
                    className="font-medium"
                    title={selectedImage.originalFilename}
                  >
                    {selectedImage.originalFilename}
                  </div>
                  <div className="text-sm text-slate-500">
                    {selectedImage.format.toUpperCase()} ·{' '}
                    {formatBytes(selectedImage.sizeBytes)}
                    {selectedImage.width
                      ? ` · ${selectedImage.width}×${selectedImage.height}`
                      : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    tone={selectedImage.status === 'pronta' ? 'green' : 'slate'}
                  >
                    {selectedImage.status}
                  </Badge>
                  {selectedImage.urls?.original && (
                    <a
                      className="btn-secondary min-h-[44px] text-sm"
                      href={selectedImage.urls.original}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Abrir original
                    </a>
                  )}
                  {canDelete && (
                    <Button
                      variant="danger"
                      onClick={() => removeImage(selectedImage)}
                    >
                      Remover
                    </Button>
                  )}
                </div>
              </div>

              {selectedImage.format === 'dicom' ? (
                <>
                  {dicomError ? (
                    <div className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                      {dicomError}
                      {selectedImage.urls?.original && (
                        <a
                          className="ml-2 underline"
                          href={selectedImage.urls.original}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Baixar original
                        </a>
                      )}
                    </div>
                  ) : (
                    <DicomViewer
                      buffer={dicomBuffer}
                      fallbackUrl={selectedImage.urls?.original}
                    />
                  )}
                  {selectedImage.dicomTags &&
                    Object.keys(selectedImage.dicomTags).length > 0 && (
                      <details className="rounded border border-slate-200 p-3">
                        <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-medium text-slate-700">
                          Metadados DICOM
                        </summary>
                        <dl className="mt-2 grid gap-1 text-xs md:grid-cols-3">
                          {Object.entries(selectedImage.dicomTags).map(
                            ([label, value]) => (
                              <div
                                key={label}
                                className="flex justify-between gap-2 border-b border-slate-100 py-1"
                              >
                                <dt className="text-slate-500">{label}</dt>
                                <dd
                                  className="truncate font-medium text-slate-800"
                                  title={String(value)}
                                >
                                  {String(value)}
                                </dd>
                              </div>
                            )
                          )}
                        </dl>
                      </details>
                    )}
                </>
              ) : (
                <img
                  src={
                    selectedImage.urls?.web ??
                    selectedImage.urls?.original ??
                    ''
                  }
                  alt={selectedImage.originalFilename}
                  className="max-h-[52svh] w-full rounded bg-slate-900 object-contain md:max-h-[520px]"
                />
              )}
            </div>
          )}

          {/* Thumbnails: scroll horizontal com snap, alvo ≥64px (leis 21, 26) */}
          <div className="snap-x-scroll gap-2 pb-1 md:grid md:grid-cols-6 md:overflow-visible">
            {images.map((image, index) => (
              <button
                key={image.id}
                type="button"
                onClick={() => setSelectedImageId(image.id)}
                aria-label={`Ver imagem ${index + 1}: ${image.originalFilename}`}
                aria-pressed={selectedImage?.id === image.id}
                className={`card w-24 shrink-0 overflow-hidden p-0 text-left md:w-auto ${selectedImage?.id === image.id ? 'ring-2 ring-brand-600' : ''}`}
              >
                {image.format === 'dicom' ? (
                  <div className="flex h-24 items-center justify-center bg-slate-900 text-xs font-medium text-white">
                    DICOM {index + 1}
                  </div>
                ) : (
                  <img
                    src={
                      image.urls?.thumb ??
                      image.urls?.web ??
                      image.urls?.original ??
                      ''
                    }
                    alt={image.originalFilename}
                    className="h-24 w-full object-cover"
                  />
                )}
                <div
                  className="truncate p-1 text-xs text-slate-600"
                  title={image.originalFilename}
                >
                  {image.originalFilename}
                </div>
              </button>
            ))}
          </div>

          {/* Barra de ações sticky no mobile, acima da bottom nav (leis 2, 25) */}
          <div className="sticky bottom-[calc(4.5rem+var(--safe-bottom)+0.5rem)] z-30 flex gap-2 rounded-lg border border-slate-200 bg-white/95 p-2 shadow-lg backdrop-blur md:hidden">
            {canEdit && (
              <Button className="flex-1" onClick={() => inputRef.current?.click()} disabled={uploading}>
                {uploading ? 'Enviando…' : 'Enviar imagens'}
              </Button>
            )}
            {selectedImage.urls?.original && (
              <a
                className="btn-secondary flex-1 text-sm"
                href={selectedImage.urls.original}
                target="_blank"
                rel="noreferrer"
              >
                Abrir original
              </a>
            )}
            {canDelete && (
              <Button variant="danger" className="flex-1" onClick={() => removeImage(selectedImage)}>
                Remover
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
