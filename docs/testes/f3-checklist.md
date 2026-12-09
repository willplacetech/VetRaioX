# Checklist manual — Fase 3: PWA offline em campo

## Pré-condições

- [ ] API e web executando com Postgres e MinIO disponíveis.
- [ ] Seed aplicado (`npm run db:seed`).
- [ ] Login com `tecnico@vet.app` / `Senha@1234`.
- [ ] Build de produção servido (`npm run build` + `npm run preview`) ou dispositivo na mesma rede.

## Casos de aceite

| # | Caso | Ação | Resultado esperado | OK |
|---|---|---|---|---|
| 1 | App shell instalável | Abrir `chrome://web-app-internals` ou menu Instalar | Manifesto válido, ícones 192/512, display `standalone` | [ ] |
| 2 | Cadastro online básico | Criar exame com pet existente e 2 imagens | Exame recebe protocolo e imagens aparecem na galeria | [ ] |
| 3 | Exame offline com 5 imagens | Desligar rede; novo exame; anexar 5 JPEG/PNG; salvar | 1 rascunho e 5 itens na Fila offline; contagem no menu | [ ] |
| 4 | Persistência ao fechar | Fechar navegador/app e reabrir | Rascunhos e imagens continuam na fila (IndexedDB) | [ ] |
| 5 | Cadastro local de tutor/pet | Offline; criar novo tutor e pet; salvar exame | Rascunho guardado sem exigir IDs do servidor | [ ] |
| 6 | Sincronização com rede restaurada | Ligar rede; agendar auto-sync ou clicar “Sincronizar agora” | Tutor, pet, exame e imagens enviam sem duplicatas | [ ] |
| 7 | Idempotência | Repetir envio de um item com erro intermitente | Servidor retorna resposta equivalente; sem exame/imagem duplicada | [ ] |
| 8 | Arquivo grande inválido | Anexar arquivo acima do limite ou formato não JPEG/PNG | Item falha com motivo; demais itens continuam na fila | [ ] |
| 9 | Compressão local | Anexar JPEG grande com compressão ativada | Blob armazenado com flag comprimido e tamanho reduzido quando vantajoso | [ ] |
| 10 | Badge de rede e pendentes | Alternar online/offline e manter itens pendentes | Header mostra Offline/Online e contador de pendentes | [ ] |
| 11 | Notificação local | Permitir notificações e concluir sincronização | Aviso de sucesso/falha no sistema operacional | [ ] |
| 12 | Tablet 10" | Testar navegação com toque em layout responsivo | Botões com alvo mínimo 44 px; tabelas e grades sem sobreposição | [ ] |
| 13 | Persistência legal | Conferir data `retention_due_on` em exame sincronizado | Data corresponde a captura + 5 anos | [ ] |

## Comandos de verificação automática

```powershell
npm run typecheck
npm test
npm run build
```

## Evidências a registrar em campo

- [ ] Dispositivo e navegador utilizados:
- [ ] Tamanho médio dos arquivos enviados:
- [ ] Tempo médio de sincronização em 4G/Wi-Fi:
- [ ] Quantidade máxima de imagens guardadas offline com cota livre:
- [ ] Erros observados e tratativa:

## Limite conhecido da fase

- DICOM e visualizador Cornerstone ficam na F4. A fila atual aceita JPEG/PNG; arquivos `.dcm` devem ser guardados manualmente até a implementação do parser e viewer.
