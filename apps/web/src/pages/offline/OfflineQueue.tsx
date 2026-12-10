import { Badge, Button, EmptyState, MobileCard, Spinner } from "../../components/ui";
import { useOffline } from "../../context/OfflineContext";
import { draftLabel, queueLabel } from "../../offline/utils";
import { formatBytes } from "../../lib/format";

export default function OfflineQueue() {
  const {
    online,
    syncing,
    drafts,
    items,
    pendingCount,
    storage,
    lastSummary,
    syncNow,
    retryItem,
    discardDraft,
    discardItem,
  } = useOffline();

  const storagePercent = Math.round(storage.ratio * 100);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-slate-800">Fila de sincronização offline</h1>
          <p className="text-sm text-slate-500">
            Rascunhos e imagens guardados no IndexedDB do dispositivo antes do envio.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={online ? "green" : "red"}>{online ? "Conectado" : "Sem conexão"}</Badge>
          <Badge tone={pendingCount > 0 ? "blue" : "slate"}>{pendingCount} pendente(s)</Badge>
          <Button onClick={syncNow} disabled={syncing || pendingCount === 0 || !online}>
            {syncing ? "Sincronizando..." : "Sincronizar agora"}
          </Button>
        </div>
      </div>

      {lastSummary && (
        <div className="card grid gap-2 text-sm md:grid-cols-4">
          <div>Exames enviados: <strong>{lastSummary.syncedDrafts}</strong></div>
          <div>Imagens enviadas: <strong>{lastSummary.syncedImages}</strong></div>
          <div>Exames com erro: <strong>{lastSummary.failedDrafts}</strong></div>
          <div>Imagens com erro: <strong>{lastSummary.failedImages}</strong></div>
        </div>
      )}

      <div className="card text-sm text-slate-600">
        Armazenamento local estimado: {formatBytes(storage.usage)} de{" "}
        {formatBytes(storage.quota)} ({storagePercent}%).
        {storagePercent > 80 && (
          <p className="mt-1 text-red-700">Cota alta: sincronize os pendentes e evite capturas extras sem rede.</p>
        )}
      </div>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-800">Rascunhos de exame</h2>
        {drafts.length === 0 ? (
          <EmptyState text="Nenhum rascunho de exame armazenado." />
        ) : (
          drafts.map((draft) => (
            <div key={draft.id} className="card flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="font-medium text-slate-800">
                  {draft.localNew ? `Novo tutor/pet: ${draft.localNew.pet.name}` : "Pet existente"}
                </div>
                <div className="text-sm text-slate-500">
                  {draft.payload.bodyRegion || "Região não informada"} · criado em{" "}
                  {new Date(draft.createdAt).toLocaleString("pt-BR")} · tentativas: {draft.attempts}
                </div>
                {draft.error && <div className="text-sm text-red-700">{draft.error}</div>}
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={draft.status === "synced" ? "green" : draft.status === "error" ? "red" : "blue"}>
                  {draftLabel(draft.status)}
                </Badge>
                <Button variant="secondary" onClick={() => discardDraft(draft.id)}>Descartar</Button>
              </div>
            </div>
          ))
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold text-slate-800">Imagens na fila</h2>
        {items.length === 0 ? (
          <EmptyState text="Nenhuma imagem pendente." />
        ) : (
          <>
            <div className="space-y-2 md:hidden">
              {items.map((item) => (
                <MobileCard
                  key={item.id}
                  title={item.fileName}
                  subtitle={`${formatBytes(item.sizeBytes)}${item.compressed ? ' · comprimido' : ''} · ${item.attempts} tentativa(s)`}
                  badge={
                    <Badge tone={item.status === "synced" ? "green" : item.status === "error" ? "red" : "blue"}>
                      {queueLabel(item.status)}
                    </Badge>
                  }
                  meta={item.lastError ? [{ label: 'Erro', value: item.lastError }] : undefined}
                  actions={
                    <>
                      {item.status === "error" && (
                        <Button variant="secondary" onClick={() => retryItem(item)}>
                          Tentar novamente
                        </Button>
                      )}
                      <Button variant="danger" onClick={() => discardItem(item.id)}>
                        Descartar
                      </Button>
                    </>
                  }
                />
              ))}
            </div>
            <div className="card hidden overflow-x-auto md:block">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-th">Arquivo</th>
                  <th className="table-th">Tamanho</th>
                  <th className="table-th">Estado</th>
                  <th className="table-th">Tentativas</th>
                  <th className="table-th">Erro</th>
                  <th className="table-th">Ações</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="table-td font-medium">
                      {item.fileName}
                      {item.compressed && <span className="ml-2 text-xs text-slate-500">comprimido</span>}
                    </td>
                    <td className="table-td">{formatBytes(item.sizeBytes)}</td>
                    <td className="table-td">
                      <Badge tone={item.status === "synced" ? "green" : item.status === "error" ? "red" : "blue"}>
                        {queueLabel(item.status)}
                      </Badge>
                    </td>
                    <td className="table-td">{item.attempts}</td>
                    <td className="table-td text-xs text-red-700">{item.lastError ?? "—"}</td>
                    <td className="table-td">
                      <div className="flex gap-2">
                        {item.status === "error" && (
                          <Button variant="secondary" onClick={() => retryItem(item)}>
                            Tentar novamente
                          </Button>
                        )}
                        <Button variant="danger" onClick={() => discardItem(item.id)}>
                          Descartar
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </>
        )}
      </section>

      {syncing && <Spinner label="Processando fila..." />}
    </div>
  );
}
