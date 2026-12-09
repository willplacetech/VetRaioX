# Checklist manual — Fase 5: retenção, conformidade, backups e operação

## Pré-requisitos de ambiente

- [ ] PostgreSQL 16 disponível e `DATABASE_URL` válida.
- [ ] `npm run db:push` executado sem erro.
- [ ] `npm run db:seed` executado.
- [ ] Storage S3-compatível (MinIO/R2/Supabase) configurado com bucket privado.
- [ ] `RETENTION_YEARS=5` e `STORAGE_QUOTA_BYTES` definidos.
- [ ] API em `http://localhost:3001`; web em `http://localhost:5173`.
- [ ] Login com `admin@vet.app` e senha de seed.

## Build e qualidade

- [ ] `npm run typecheck` encerra com código 0.
- [ ] `npm test` passa sem falha.
- [ ] `npm run build` gera `dist/manifest.webmanifest`, `dist/sw.js` e bundle web.
- [ ] `npm -w @vet/api run build` compila a API.

## F5-T01 Fila mensal de vencimentos

- [ ] `GET /api/v1/retention/summary` retorna vencidos, holds, arquivos e bytes.
- [ ] `GET /api/v1/retention/queue` lista exames vencidos com clínica, pet, tutor, arquivos e bytes.
- [ ] `POST /api/v1/retention/scan` cria notificações para exames vencidos/vencendo em 90 dias.
- [ ] Exames em `legal_hold` não aparecem na fila de descarte comum.
- [ ] Tela **Retenção** exige permissão admin.

## F5-T02 Legal hold

- [ ] `POST /retention/exams/:examId/hold` cria `legal_hold=true` com motivo e autor.
- [ ] Exame com hold não aceita solicitação de destruição.
- [ ] `GET /retention/holds` lista exames com `legal_hold=true`, motivo, pet e tutor.
- [ ] Tela permite aplicar e remover hold com registro em auditoria.
- [ ] Resumo mostra quantidade de exames em hold.

## F5-T03 Aprovação em duas etapas

- [ ] `POST /retention/exams/:examId/destructions` cria registro `pending_approval`.
- [ ] Conferência visual mostra arquivos, bytes, protocolo, pet e tutor.
- [ ] `POST /retention/destructions/:id/approve` muda para `approved`.
- [ ] Usuário sem admin não consegue aprovar.
- [ ] Registro preserva solicitante e aprovador.

## F5-T04 Arquivamento/descarte e certificado

- [ ] `POST /retention/destructions/:id/execute` muda para `executed` somente após aprovação.
- [ ] Exame passa para `archived` quando aplicável.
- [ ] `GET /retention/destructions/:id/certificate` gera PDF com motivo, data, arquivos e SHA-256.
- [ ] `GET /retention/destructions` lista histórico com status.
- [ ] Nenhum DICOM original é convertido para JPG no processo legal.
- [ ] Sem storage, a remoção de objeto não é reportada como concluída por engano.

## F5-T05 Backup do banco

- [ ] `npm -w @vet/api run backup:db` gera dump `.dump` e `.sha256`.
- [ ] Hash do arquivo bate com conteúdo gerado.
- [ ] Com `S3_BACKUP_ENABLED=true`, backup é enviado ao bucket.
- [ ] Restore em staging é executado uma vez no mês corrente.
- [ ] Contagem de usuários, exames e imagens é conferida no restore.
- [ ] `GET /api/v1/operations/backups` registra a tentativa e resultado.

## F5-T06 Verificação SHA-256

- [ ] `POST /api/v1/operations/hash-checks/run?limit=20` executa amostra.
- [ ] `GET /api/v1/operations/hash-checks` mostra `ok`, `mismatch` ou `missing`.
- [ ] Resultado inconsistente gera destaque e ação de contenção.
- [ ] Imagem sem objeto não é tratada como integridade válida.

## F5-T07 Auditoria e configurações

- [ ] `GET /api/v1/operations/audit` filtra por ação, entidade, usuário, data inicial e final.
- [ ] `GET /api/v1/operations/audit/export.csv` baixa CSV com cabeçalhos e linhas válidas.
- [ ] Login, upload, laudo, hold, aprovação e backup aparecem na auditoria.
- [ ] `GET /api/v1/operations/settings` retorna configurações da empresa.
- [ ] `PUT /api/v1/operations/settings` salva chave/valor e grava auditoria.
- [ ] Segredos não são armazenados em `settings`.

## F5-T08 Dashboard operacional

- [ ] `GET /api/v1/operations/dashboard` retorna exames/mês, imagens/mês, bytes, projeção e cota.
- [ ] Tela dashboard exibe uso percentual e aviso ao atingir 80%.
- [ ] Projeção de 5 anos considera média mensal com arredondamento seguro.
- [ ] Card recente distingue exames e imagens processadas.

## F5-T09 LGPD e governança

- [ ] Documento `docs/operacional/lgpd-privacidade.md` revisado pelo responsável jurídico.
- [ ] Inventário de dados cobre usuários, clínicas, tutores, pets, exames, imagens e auditoria.
- [ ] Termo de consentimento do tutor tem versão e data.
- [ ] Lista de subprocessadores mantida antes do go-live.
- [ ] Rotina de solicitação do titular documentada e com canal de contato.

## F5-T10 Runbook

- [ ] `docs/operacional/retencao-backup-runbook.md` cobre backup, restore, hash, hold e destruição.
- [ ] `docs/operacional/migracao-infra-paga.md` cobre banco, objetos, deploy e rollback.
- [ ] Responsável operacional identificado para backup mensal.
- [ ] Teste de restore tem data agendada no primeiro mês.

## Não conforme / pendências externas

- [ ] Assinatura certificada ICP-Brasil: aguardar decisão jurídica.
- [ ] Prazo/norma exata de guarda DICOM vs. comprimido: aguardar parecer CFMV/advogado.
- [ ] Execução real com PostgreSQL e bucket: exigir ambiente de homologação.
- [ ] Teste E2E automatizado: não implementado nesta fase; manter checklist manual.
