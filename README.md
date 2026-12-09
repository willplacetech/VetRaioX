# VetX-Ray — PWA de Histórico de Raio-X Veterinário

Sistema para uma empresa de radiologia veterinária: técnico operador, múltiplas clínicas, veterinários, tutores e pets, com histórico de imagens/laudos e retenção legal de 5 anos.

**Fase atual: Fases 5 e 6 implementadas em código.**

## Escopo implementado

### Fase 5 — retenção, conformidade, backups e operação

- Fila de exames vencidos/vencendo em 90 dias, resumo de arquivos, bytes e holds.
- `legal_hold` para exames sob exigência judicial/administrativa e bloqueio de descarte.
- Solicitação, aprovação e execução de descarte/arquivamento em duas etapas.
- `destruction_records`, metadados dos arquivos, SHA-256 e certificado PDF de descarte.
- Script de backup do banco com `pg_dump -Fc`, SHA-256 e upload opcional ao bucket S3-compatível.
- Verificação amostral de SHA-256 de imagens no storage.
- Auditoria filtrável e exportação CSV.
- Dashboard operacional com exames/mês, imagens/mês, uso de storage, projeção de 5 anos e alerta de cota.
- Configurações administrativas por empresa.
- Documentos de runbook, LGPD e migração para infra paga.

### Fase 6 — evolução pós-MVP (estrutura operacional)

- Portal do tutor com convite temporário por token hash, aceite e consentimento.
- Agenda com clínica, veterinário, tutor, pet, data, status e observações.
- Financeiro operacional com contratos, preços e registros mensais de produção; **não emite nota fiscal**.
- Registro de webhooks e importações manuais de estudos PACS/DICOM.
- Preparação para Orthanc/SCP com documentação de mapeamento e homologação.
- Tela de integrações e checklist de evolução.

> Ainda não há recepção DICOM por SCP real, envio automático de e-mail/WhatsApp, nota fiscal, assinatura ICP-Brasil nem E2E automatizado. Esses itens ficam documentados como próximos passos.

## Stack

| Camada | Tecnologia |
|---|---|
| Backend | Node.js 22, Express 4, TypeScript strict, Drizzle ORM, PostgreSQL 16 |
| Frontend | React 18, Vite 5, TypeScript, Tailwind CSS 3, React Router 6, `vite-plugin-pwa`, IndexedDB (`idb`) |
| Autenticação | JWT access (15 min) + refresh (30 dias padrão), bcryptjs |
| Storage | MinIO local compatível com S3; SDK `@aws-sdk/client-s3`; presigned URLs; alternância para R2/Supabase por env |
| Imagens | Multer 2.x, validação por assinatura de bytes e prefixo `DICM`, Sharp no servidor; compressão Canvas no cliente |
| DICOM | `dicom-parser` no servidor; visualizador Canvas 2D no cliente com fallback de download |
| Laudos/PDF | Laudo versionado com SHA-256; PDFKit no servidor para laudo e certificado de descarte |
| Offline | Service Worker Workbox, fila IndexedDB, `Idempotency-Key`, rascunhos e retry |
| Compartilhado | `@vet/shared`: enums, tipos e schemas Zod usados por API e web |
| CI | GitHub Actions: typecheck, test, build |

## Modelo de dados principal

### Cadastro e exames

- `companies`, `users`, `refresh_tokens`, `password_resets`.
- `clinics`, `veterinarians`, `clinic_veterinarians`, `tutors`, `pets`.
- `audit_logs`, `settings`.
- `protocol_counters`, `exams`, `images`.
- `idempotency_keys`, `report_templates`.

### Retenção e operações (F5)

- `destruction_records`: solicitação, aprovação, execução, arquivos, bytes, hashes e certificado.
- `backup_jobs`: tentativas de dump, tamanho, SHA-256 e status.
- `storage_hash_checks`: resultado da conferência amostral de objetos.
- `notifications`: avisos internos de retenção e operação.

### Portal, agenda, financeiro e integrações (F6)

- `portal_invitations`: tutor, hash do token, expiração, aceite, consentimento e versão do termo.
- `appointments`: agenda com status, veterinário, clínica, tutor, pet e lembrete pendente de envio.
- `service_contracts`: plano, mensalidade, valor por exame e vigência.
- `billing_records`: registro operacional mensal de produção/cobrança, sem emissão fiscal.
- `webhook_deliveries`: provider, URL, evento, payload, status e resposta.
- `pacs_imports`: estudo manual/PACS com UIDs, tags básicas, contagem de imagens, tamanho e vínculo com exame.

O banco guarda metadados, hashes e trilha operacional; imagens e dumps ficam em storage S3-compatível, não no PostgreSQL.

## Pré-requisitos

- Node.js 22+ e npm 10+.
- PostgreSQL 16 local, Docker, **ou** URL free do Neon/Supabase em `DATABASE_URL`.
- Storage S3-compatível: MinIO local via Compose, **ou** Cloudflare R2, **ou** Supabase Storage/S3-compatível com `S3_*`.
- Para backup real: cliente `pg_dump` e `pg_restore` compatível com o servidor.

## Setup rápido

```powershell
# 1. Instalar dependências (raiz do monorepo)
npm install

# 2. Variáveis de ambiente
copy .env.example .env

# 3. Ícones PWA (uma vez por instalação)
npm -w @vet/web run icons

# 4. Subir Postgres e MinIO (se usar Docker)
docker compose up -d postgres minio

# 5. Criar tabelas e popular demonstração
npm run db:push
npm run db:seed

# 6. Rodar API e Web (dois terminais)
npm run dev:api
npm run dev:web
```

API: `http://localhost:3001`; web: `http://localhost:5173`. Console do MinIO local: `http://localhost:9001` (`minioadmin` / `minioadmin`).

## Variáveis de ambiente principais

| Variável | Padrão | Finalidade |
|---|---|---|
| `DATABASE_URL` | `postgres://vet:vetdev@localhost:5432/vetxray` | Conexão PostgreSQL |
| `S3_ENDPOINT` | `http://localhost:9000` | Endpoint S3/MinIO |
| `S3_BUCKET` | `vetxray` | Bucket dos objetos |
| `S3_FORCE_PATH_STYLE` | `true` | Compatibilidade com MinIO local |
| `UPLOAD_IMAGE_MAX_MB` | `10` | Limite JPEG/PNG por arquivo |
| `UPLOAD_DICOM_MAX_MB` | `25` | Limite por arquivo `.dcm` |
| `RETENTION_YEARS` | `5` | Prazo legal padrão de guarda |
| `STORAGE_QUOTA_BYTES` | `53687091200` | Cota visível de 50 GiB para alertas |
| `S3_BACKUP_ENABLED` | `false` | Envia dump para bucket quando `true` |
| `JWT_ACCESS_SECRET` | dev | Segredo do token de acesso |
| `JWT_REFRESH_SECRET` | dev | Segredo do refresh token |
| `WEB_ORIGIN` | `http://localhost:5173` | Origem permitida em CORS |

## Contas de demonstração (seed)

| Papel | E-mail | Senha |
|---|---|---|
| Administrador | admin@vet.app | Senha@1234 |
| Técnico | tecnico@vet.app | Senha@1234 |
| Veterinário | vet@vet.app | Senha@1234 |

## Scripts

| Comando | Função |
|---|---|
| `npm run dev:api` | API em desenvolvimento (`tsx watch`) |
| `npm run dev:web` | PWA em desenvolvimento (Vite) |
| `npm run typecheck` | Checagem de tipos em shared, API e web |
| `npm test` | Testes unitários existentes da API |
| `npm run build` | Build do shared, API e web; gera manifesto e service worker PWA |
| `npm -w @vet/web run icons` | Regenera ícones PNG do PWA |
| `npm run db:push` | Sincroniza schema no Postgres |
| `npm run db:seed` | Dados fictícios, incluindo exame demo do Rex |
| `npm -w @vet/api run backup:db` | Gera dump `pg_dump -Fc`, SHA-256 e upload opcional S3 |

## Estrutura principal

```text
vetx-ray/
├─ apps/
│  ├─ api/src/
│  │  ├─ modules/
│  │  │  ├─ auth, users, clinics, vets, tutors, pets, exams
│  │  │  ├─ retention/          # fila, hold, destruição e certificado
│  │  │  ├─ operations/         # dashboard, auditoria, settings, backups, hash checks
│  │  │  ├─ portal/             # convite e aceite do tutor
│  │  │  ├─ scheduling/         # agenda
│  │  │  ├─ finance/            # contratos e registros operacionais
│  │  │  └─ integrations/       # webhooks e PACS imports
│  │  ├─ services/               # storage, imagens, DICOM, PDF, certificado
│  │  └─ scripts/backup-db.mjs
│  └─ web/src/
│     ├─ pages/
│     │  ├─ retention/          # RetentionPage
│     │  ├─ admin/               # auditoria, settings, backups e hash checks
│     │  ├─ agenda/              # AgendaPage
│     │  ├─ finance/             # FinancePage
│     │  ├─ integrations/        # IntegrationsPage
│     │  └─ portal/              # página pública de convite
│     └─ offline/                # IndexedDB, fila e sincronização
├─ docs/
│  ├─ operacional/
│  │  ├─ retencao-backup-runbook.md
│  │  ├─ lgpd-privacidade.md
│  │  ├─ pacs-integracao.md
│  │  └─ migracao-infra-paga.md
│  └─ testes/
│     ├─ f3-checklist.md
│     ├─ f4-checklist.md
│     ├─ f5-checklist.md
│     └─ f6-checklist.md
├─ packages/shared/
└─ docker-compose.yml
```

## API — principais rotas (`/api/v1`)

### Cadastro, exames e laudos

- Autenticação: `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/me`.
- Cadastros: `/users`, `/clinics`, `/vets`, `/tutors`, `/pets`.
- Exames: `GET/POST /exams`, `GET/PATCH /exams/:id`, `POST /exams/:id/images`, `GET /exams/:id/images`, `PATCH /exams/images/:id`, `DELETE /exams/images/:id`, `GET /exams/by-pet/:petId/timeline`.
- Laudo: `PATCH /exams/:id/report`, `GET/POST /exams/report/templates`, `GET /exams/:id/pdf`.
- DICOM: `GET /exams/:id/images/:imageId/dicom`.

### Retenção (F5, admin)

- `GET /retention/queue`
- `GET /retention/summary`
- `POST /retention/scan`
- `POST /retention/exams/:examId/hold`
- `GET /retention/destructions`
- `POST /retention/exams/:examId/destructions`
- `POST /retention/destructions/:id/approve`
- `POST /retention/destructions/:id/execute`
- `GET /retention/destructions/:id/certificate`

### Operações (F5, admin em geral)

- `GET /operations/dashboard`
- `GET /operations/audit`
- `GET /operations/audit/export.csv`
- `GET/PUT /operations/settings`
- `GET/POST /operations/backups`
- `POST /operations/hash-checks/run`
- `GET /operations/hash-checks`

### Portal, agenda, financeiro e integrações (F6)

- `POST /portal/invitations`, `GET /portal/invitations`
- `GET /portal/public/invitations/:token`
- `POST /portal/public/invitations/:token/accept`
- `GET/POST /agenda`, `PATCH /agenda/:id`
- `GET/POST /finance/contracts`, `PATCH /finance/contracts/:id`
- `GET /finance/records`, `POST /finance/records/generate`
- `GET/POST /integrations/webhooks`
- `GET/POST /integrations/pacs/imports`

## Permissões

- `admin`: todas as operações administrativas, retenção, auditoria, configurações, financeiro, convites e integrações.
- `tecnico`: cadastro/criação de exames, upload, dados técnicos e registro de importação PACS manual; não assina laudo.
- `veterinario`: consulta, timeline e laudos; pode assinar laudo conforme fluxo clínico.
- Tutor: acesso exclusivo por convite temporário aos dados dos próprios pets, após consentimento.

## Decisões de arquitetura

- PostgreSQL relacional foi escolhido em vez de MongoDB por volume transacional, integridade, joins e ecossistema free compatível.
- Imagens originais em storage S3-compatível; banco apenas com metadados, hashes e referências.
- O `.dcm` original nunca deve ser convertido para JPG para fins legais; JPEG/PNG derivadas são de visualização.
- `retention_due_on = examAt + RETENTION_YEARS`; `legal_hold` bloqueia descarte.
- A destruição/arquivamento exige solicitação, aprovação, hash e certificado antes da conclusão.
- O visualizador DICOM é Canvas 2D leve com fallback; Cornerstone/OHIF ficam para avaliação após arquivos reais.
- O hash do laudo é trilha simplificada de auditoria; não substitui assinatura ICP-Brasil exigida pela jurídica.
- O financeiro gera controle operacional, mas não emite nota fiscal, Danfe, boleto ou cobrança automática.

## Validação atual

No ambiente de desenvolvimento, a última checagem executada após os reparos da F5/F6 resultou em `npm run typecheck` com código 0. Os testes e build finais desta fase devem ser rerodados junto ao banco/storage. Os testes existentes cobrem rotinas puras, schemas, protocolos, magic bytes e parser DICOM; ainda não há cobertura automatizada dos novos módulos de retenção, operações, portal, agenda, financeiro e integrações.

## Pendências e bloqueios

- `db:push` e `db:seed` exigem PostgreSQL em execução.
- Upload real, URLs assinadas, remoção de objetos, backup S3 e verificação SHA-256 exigem MinIO/R2/Supabase.
- Homologar pelo menos um `.dcm` real por equipamento das clínicas.
- Decidir com advogado/CFMV: prazo exato de guarda, DICOM original vs. comprimido, consentimento do portal e assinatura certificada.
- Implementar recepção SCP/Orthanc real, e-mail oficial, E2E, acessibilidade e testes dos novos serviços.
- Consultar os checklists `docs/testes/f5-checklist.md` e `docs/testes/f6-checklist.md` antes do go-live.
