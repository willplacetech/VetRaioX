# Migração para infraestrutura paga (Fase 6)

## 1. Princípios

- O código usa PostgreSQL, driver `pg`, Drizzle ORM e SDK S3-compatível; a troca de provedor deve exigir apenas variáveis de ambiente.
- Começar em free/trial para homologação; migrar antes do crescimento real, não após indisponibilidade.
- Manter dados e imagens imutáveis: hash SHA-256, cópia verificada, cutoff de leitura e janela de rollback.
- Não usar `localhost`, IP de máquina, credenciais no código e CORS aberto em produção.

## 2. Stack gratuita/hospedagem possível

| Camada | Free/baixo custo | Alternativa paga | Observação |
|---|---|---|---|
| Banco | Neon free, Supabase free, PostgreSQL local/Turbo | Neon/Supabase paid, Render Postgres, Fly, Railway | Free pode ter sleep/limite de uso; verificar política |
| API | Render free, Fly, Railway, VPS small, Cloudflare Worker fora do modelo atual | Render paid, Fly, VPS | API Express stateful; free pode suspender |
| PWA/Vite | Vercel/Netlify/Cloudflare Pages | Vercel Pro/Netlify Pro | Build estático; roteamento público do portal |
| Objetos | Cloudflare R2, Supabase Storage, MinIO | R2 paid, S3, Backblaze B2 | R2 não cobra egress; compatível com S3 |
| Backups | Dump local + R2/Supabase | Managed Postgres backup + replicação | Testar restore mensal |
| E-mail | Brevo/Resend trial (quando implementado) | Provedor transacional | Obriga SPF/DKIM/DMARC |
| Monitoramento | Uptime gratuíto, logs nativos | Sentry/Better Stack etc. | Evitar envio de imagens sensíveis |

## 3. Variáveis de ambiente de produção

```env
NODE_ENV=production
PORT=3001
DATABASE_URL=postgres://...
JWT_ACCESS_SECRET=trocar
JWT_REFRESH_SECRET=trocar
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL=7d
S3_ENDPOINT=https://...
S3_REGION=auto
S3_ACCESS_KEY=...
S3_SECRET_KEY=...
S3_BUCKET=vetxray-prod
S3_FORCE_PATH_STYLE=false
S3_BACKUP_ENABLED=true
UPLOAD_IMAGE_MAX_MB=10
UPLOAD_DICOM_MAX_MB=25
RETENTION_YEARS=5
STORAGE_QUOTA_BYTES=...
WEB_ORIGIN=https://seu-dominio.example
```

## 4. Procedimento de migração de banco

1. Liberar maintenance no PWA (banner operacional).
2. Gerar dump da origem: `npm -w @vet/api run backup:db`.
3. Restaurar em banco destino em staging.
4. Rodar `db:push`/migrations e conferir versões do Drizzle.
5. Comparar contagens e hashes de amostras.
6. Trocar `DATABASE_URL` no destino.
7. Deploy da API com variáveis validadas.
8. Smoke test: login, lista de exames, upload pequeno, laudo, auditoria e backup.
9. Manter banco anterior somente como rollback até auditoria do primeiro dia.
10. Documentar dump, horário, responsável e contagens.

## 5. Procedimento de migração de objetos

1. Criar bucket destino com versão e criptografia em repouso.
2. Listar objetos e SHA-256 da origem.
3. Copiar com ferramenta S3 compatível (rclone/aws CLI) mantendo prefixos.
4. Conferir total de bytes e contagem; validar amostra SHA-256.
5. Trocar `S3_ENDPOINT`, credenciais e bucket.
6. Verificar URLs assinadas de JPEG, thumbnail e DICOM original.
7. Conservar origem como versão/backup por um ciclo antes de excluir.

## 6. Deploy recomendado da API

Build:

```powershell
npm ci
npm run build
npm -w @vet/api run start
```

Em produção:
- Process manager `pm2` ou serviço do plataforma.
- HTTPS encerrado pelo provedor/reverse proxy.
- Variáveis injetadas pelo painel, nunca no repositório.
- Healthcheck `/health`.
- Restart automático e log estruturado.

## 7. Deploy do web

```powershell
npm run build
```

Publicar `apps/web/dist` em CDN estático. Atualizar:
- `VITE_API_BASE_URL`.
- CORS `WEB_ORIGIN` na API.
- Rotas públicas `/convite/:token`.
- Manifesto, ícones e `sw.js`; invalidar cache somente quando necessário.

## 8. Segurança antes do go-live

- Segredos longos e exclusivos; rotina de rotação.
- CORS restrito ao domínio do PWA.
- Buckets privados; apenas URLs assinadas.
- Política de bloqueio/versionamento contra exclusão acidental.
- Rate limit em login e convite.
- Verificação de CSP/headers de segurança.
- Backup automático e restore testado.
- Registro de responsável por backup e retenção.

## 9. Critérios de escala

Migrar antes quando ocorrer um destes:
- Média superior a 20 exames/dia por 30 dias.
- Storage próximo de 80% da cota.
- DICOMs frequentes acima de 10–25 MB.
- Necessidade de horário comercial, SLA ou múltiplos operadores simultâneos.
- Free tier suspende em horário de expediente.
- Exigência clínica de redundância/rápida restauração.

## 10. Rollback

- Manter dump e objetos da origem intactos.
- Registrar versão de deploy anterior.
- Reverter variáveis e versão da API/PWA se o smoke test falhar.
- Investigar falha sem excluir dados de retenção.
- Reabrir incidente no runbook operacional.
