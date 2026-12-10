import { Badge, Button, Field } from "../../components/ui";
import { useOffline } from "../../context/OfflineContext";
import { useInstallPrompt } from "../../hooks/useInstallPrompt";
import { formatBytes } from "../../lib/format";

export default function InstallApp() {
  const { canInstall, installed, prompt } = useInstallPrompt();
  const { storage, requestNotificationPermission, online, pendingCount } = useOffline();

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="card flex items-center gap-3">
        <span className="logo-seal h-14 w-14 shrink-0">
          <img src="/WhatsApp-Image-2026-12-09-at-16.20.18.jpeg" alt="Selo VetView" />
        </span>
        <span>
          <span className="block text-lg font-bold tracking-wide text-ink">
            VET<span className="text-brand-600">VIEW</span>
          </span>
          <span className="block text-xs text-slate-500">
            Radiologia Veterinária — Gabriel P. Faez · Precisão • Imagem • Confiança
          </span>
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-semibold text-slate-800">Instalar o VetView no tablet</h1>
        <Badge tone={online ? "green" : "red"}>{online ? "Online" : "Offline"}</Badge>
      </div>

      <div className="card space-y-3">
        <p className="text-sm text-slate-600">
          O PWA funciona em tela cheia, guarda exames e imagens quando a conexão cai e envia a fila
          automaticamente quando o sinal retorna.
        </p>
        {installed ? (
          <Badge tone="green">Aplicativo já instalado ou aberto em modo standalone</Badge>
        ) : canInstall ? (
          <Button onClick={prompt}>Instalar aplicativo</Button>
        ) : (
          <div className="rounded-md border border-slate-200 p-3 text-sm text-slate-600">
            <strong>No Android (Chrome):</strong> use o menu do navegador (três pontos) e escolha
            “Adicionar à tela inicial” ou “Instalar aplicativo”.
          </div>
        )}
        <div className="rounded-md border border-slate-200 p-3 text-sm text-slate-600">
          <strong>No iPad/iPhone (Safari):</strong> toque em compartilhar e depois “Adicionar à Tela
          de Início”. O acesso offline depende de abrir o app pelo ícone após o primeiro carregamento.
        </div>
      </div>

      <div className="card grid gap-3 md:grid-cols-2">
        <div>
          <div className="label">Armazenamento local estimado</div>
          <div className="text-sm">
            {formatBytes(storage.usage)} usado(s) de {formatBytes(storage.quota)}.
          </div>
        </div>
        <div>
          <div className="label">Fila atual</div>
          <div className="text-sm">{pendingCount} item(ns) pendente(s).</div>
        </div>
      </div>

      <div className="card space-y-3">
        <h2 className="font-semibold text-slate-800">Permissão de avisos locais</h2>
        <p className="text-sm text-slate-600">
          Receba um aviso quando a sincronização concluir ou quando houver itens com erro.
        </p>
        <Field label="Permissão do navegador para notificações locais">
          <Button variant="secondary" onClick={() => void requestNotificationPermission()}>
            Solicitar permissão
          </Button>
        </Field>
      </div>

      <div className="card">
        <h2 className="mb-2 font-semibold text-slate-800">Checklist de uso em campo</h2>
        <ul className="list-inside list-disc space-y-1 text-sm text-slate-600">
          <li>Abra o app online uma vez para carregar o shell e atualizar cadastros.</li>
          <li>Desligue a rede e crie um exame com imagens; confira a contagem na “Fila offline”.</li>
          <li>Feche e reabra o app; os rascunhos e imagens devem permanecer.</li>
          <li>Restaure a rede; os itens devem ser enviados sem duplicar exames ou imagens.</li>
          <li>Toque nos itens para tablets de 10 polegadas: os controles usam alvo de 44 px.</li>
        </ul>
      </div>
    </div>
  );
}
