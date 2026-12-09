## Pasta do projeto

```
C:\Users\user\Dola\chats\2026-12-09\new-chat\vetx-ray
```

Estrutura principal:

```
vetx-ray/
├─ apps/
│  ├─api/          # API Express + PostgreSQL + Drizzle
│  └─web/          # PWA React + Vite + Tailwind
├─ packages/shared/ # tipos, enums e schemas compartilhados
├─ docs/           # runbooks, LGPD, PACS e checklists
├─ docker-compose.yml # PostgreSQL + MinIO (não sobe a aplicação)
└─ .env.example
```

> No ambiente atual, PostgreSQL e MinIO não estão em execução. Os comandos de banco e upload só funcionarão depois de subir esses serviços ou usar Neon/Supabase + R2/Supabase Storage.

---

## 1. Pré-requisitos para rodar localmente

Instale:

- Node.js 22+
- npm 10+
- Docker Desktop **ou** PostgreSQL 16 local + MinIO
- Para backups: cliente `pg_dump` compatível com PostgreSQL

Confira:

```
cd "C:\Users\user\Dola\chats\2026-12-09\new-chat\vetx-ray"
node -v
npm -v
```

---

## 2. Rodar em desenvolvimento

### Passo 1 — Instalar dependências

```
cd "C:\Users\user\Dola\chats\2026-12-09\new-chat\vetx-ray"
npm install
```

### Passo 2 — Criar arquivo de ambiente

```
Copy-Item .env.example .env
```

Abra `.env` e confira:

```
DATABASE_URL=postgres://vet:vetdev@localhost:5432/vetxray
S3_ENDPOINT=http://localhost:9000
S3_ACCESS_KEY=minioadmin
S3_SECRET_KEY=minioadmin
S3_BUCKET=vetxray
VITE_API_BASE_URL=http://localhost:3001/api/v1
```

### Passo 3 — Subir PostgreSQL e MinIO

Se estiver usando Docker:

```
docker compose up -d postgres minio
```

Serviços locais:

Tabela

| Serviço       | URL                            |
| ------------- | ------------------------------ |
| API           | `http://localhost:3001`        |
| Health check  | `http://localhost:3001/health` |
| PWA           | `http://localhost:5173`        |
| Console MinIO | `http://localhost:9001`        |

Usuário/senha padrão do MinIO: `minioadmin / minioadmin`.

### Passo 4 — Criar tabelas e dados de demonstração

```
npm run db:push
npm run db:seed
```

O `seed` cria:

Tabela

| Perfil      | E-mail            | Senha        |
| ----------- | ----------------- | ------------ |
| Admin       | `admin@vet.app`   | `Senha@1234` |
| Técnico     | `tecnico@vet.app` | `Senha@1234` |
| Veterinário | `vet@vet.app`     | `Senha@1234` |

### Passo 5 — Rodar API e PWA

Abra dois terminais na pasta `vetx-ray`.

Terminal 1 — API:

```
npm run dev:api
```

Terminal 2 — PWA:

```
npm run dev:web
```

Acesse:

```
http://localhost:5173
```

### Passo 6 — Validar build local

```
npm run typecheck
npm test
npm run build
```

Resultados esperados:

- TypeScript sem erros.
- 16 testes passando.
- Build web gerando `dist/manifest.webmanifest` e `dist/sw.js`.

Build de produção da API:

```
npm -w @vet/api run build
npm -w @vet/api run start
```

Build/preview do web:

```
npm -w @vet/web run build
npm -w @vet/web run preview
```

---

## 3. Deploy em infraestrutura gratuita

### Arquitetura recomendada

```
PWA estático
Vercel / Netlify / Cloudflare Pages
        ↓
API Express
Render free / Railway / Fly / VPS pequena
        ↓
PostgreSQL: Neon free ou Supabase free
Storage: Cloudflare R2 ou Supabase Storage compatível com S3
```

Tabela

| Camada        | Opção gratuita recomendada                    |
| ------------- | --------------------------------------------- |
| Banco         | Neon free ou Supabase free                    |
| API           | Render free, Railway trial ou Fly small       |
| PWA           | Vercel, Netlify ou Cloudflare Pages           |
| Imagens/DICOM | Cloudflare R2 ou Supabase Storage             |
| Backup        | Backup managed do banco + cópia `.dump` no R2 |

> Free tiers podem ter sleep, limite de armazenamento e política de inatividade. Para uso clínico real, o ideal é migrar para um plano pequeno pago antes da entrada em operação.

---

## 4. Deploy do banco PostgreSQL

### Opção Neon ou Supabase

1. Crie um projeto PostgreSQL free.
2. Copie a connection string.
3. Ela deve ficar mais ou menos assim:

```
DATABASE_URL=postgresql://USUARIO:SENHA@HOST/DATABASE?sslmode=require
```

4. Da sua máquina, aponte a variável e crie as tabelas:

```
cd "C:\Users\user\Dola\chats\2026-12-09\new-chat\vetx-ray"
$env:DATABASE_URL="postgresql://USUARIO:SENHA@HOST/DATABASE?sslmode=require"
npm run db:push
```

### Atenção ao seed

- Use `npm run db:seed` apenas em homologação ou demonstração.
- Não use os usuários demo em produção.
- Hoje o sistema não tem tela pública de criação de admin; antes do go-live real é necessário criar um provisionamento seguro da empresa e do primeiro administrador.

---

## 5. Deploy do storage S3-compatível

### Cloudflare R2

Crie um bucket privado, por exemplo: `vetxray-prod`.

Variáveis da API:

```
S3_ENDPOINT=https://CONTA.r2.cloudflarestorage.com
S3_REGION=auto
S3_ACCESS_KEY=CHAVE_R2_ACCESS
S3_SECRET_KEY=CHAVE_R2_SECRET
S3_BUCKET=vetxray-prod
S3_FORCE_PATH_STYLE=false
S3_BACKUP_ENABLED=true
```

### Supabase Storage

Use as credenciais S3 compatíveis fornecidas pelo Supabase e ajuste:

```
S3_ENDPOINT=https://PROJECT_ID.supabase.co/storage/v1/s3
S3_BUCKET=vetxray-prod
S3_FORCE_PATH_STYLE=true
```

### Configuração importante

- O bucket deve ser **privado**.
- As imagens são acessadas por URLs assinadas, não por link público.
- Configure CORS no bucket para permitir `GET` da origem do PWA.
- Habilite versionamento ou replicação quando o plano permitir.
- Mantenha os arquivos `.dcm` originais preservados.

---

## 6. Deploy da API

### Build local antes de configurar a plataforma

```
npm install
npm -w @vet/shared run build
npm -w @vet/api run build
```

Saída principal:

```
apps/api/dist/main.js
```

### Configuração sugerida no Render/Railway

Build command:

```
npm ci && npm -w @vet/shared run build && npm -w @vet/api run build
```

Start command:

```
node apps/api/dist/main.js
```

Em plataformas que usam porta própria, defina também:

```
API_PORT=10000
```

### Variáveis obrigatórias da API

```
NODE_ENV=production
API_PORT=10000
DATABASE_URL=postgresql://USUARIO:SENHA@HOST/DATABASE?sslmode=require

JWT_ACCESS_SECRET=trocar_por_um_segredo_longo_e_aleatorio
JWT_ACCESS_TTL_MIN=15
JWT_REFRESH_TTL_DAYS=30

CORS_ORIGIN=https://seu-pwa-dominio

S3_ENDPOINT=https://...
S3_REGION=auto
S3_ACCESS_KEY=...
S3_SECRET_KEY=...
S3_BUCKET=vetxray-prod
S3_FORCE_PATH_STYLE=false

UPLOAD_IMAGE_MAX_MB=10
UPLOAD_DICOM_MAX_MB=25
RETENTION_YEARS=5
STORAGE_QUOTA_BYTES=53687091200
S3_BACKUP_ENABLED=true
```

### Health check

Use:

```
/health
```

Exemplo esperado:

```
{ "status": "ok" }
```

---

## 7. Deploy do PWA

### Build

```
npm -w @vet/shared run build
npm -w @vet/web run build
```

Saída:

```
apps/web/dist
```

### Configuração Vercel/Netlify/Cloudflare Pages

Build command:

```
npm ci && npm -w @vet/shared run build && npm -w @vet/web run build
```

Output directory:

```
apps/web/dist
```

Variável pública:

```
VITE_API_BASE_URL=https://api.seu-dominio.com/api/v1
```

A URL do PWA também deve ser colocada na API:

```
CORS_ORIGIN=https://seu-pwa.vercel.app
```

### Observação importante

PWA com service worker e instalação exige **HTTPS em produção**. Em `localhost`, o navegador libera exceção; fora de [localhost](https://localhost), use HTTPS do Vercel, Netlify, Cloudflare Pages ou domínio próprio.

---

## 8. Backups

Script local/VPS:

```
npm -w @vet/api run backup:db
```

O script gera:

- Dump `pg_dump -Fc`
- Arquivo `.sha256`
- Upload opcional para o bucket quando `S3_BACKUP_ENABLED=true`

Restauração de teste em banco staging:

```
createdb -U vet staging_vetxray
pg_restore -c -U vet -d staging_vetxray backups/vetxray-AAAAMMDD-HHMMSS.dump
```

Antes de executar descarte aprovado, o sistema exige um backup bem-sucedido registrado nos últimos 7 dias.

> Em free tiers como Render, o disco é efêmero. Por isso, os dumps devem ser enviados para R2/Supabase Storage ou usar backup managed do Neon/Supabase.

---

## 9. Checklist antes do uso real

### Ambiente

- `db:push` executado no banco de produção/homologação.
- Bucket privado criado e testado.
- Upload de JPEG/PNG funcionando.
- Upload de pelo menos um `.dcm` real funcionando.
- URLs assinadas abrem no navegador.
- CORS do PWA e do storage configurado.
- API acessível em HTTPS.
- PWA acessível em HTTPS.

### Segurança

- `JWT_ACCESS_SECRET` trocado por segredo longo e aleatório.
- Credenciais de banco e storage não ficam no código.
- Bucket não é público.
- Sem contas demo em produção.
- Rotas privadas protegidas por login e função.

### Operação e retenção

- Backup diário configurado ou managed backup ativado.
- Restauração de teste realizada.
- Verificação SHA-256 testada.
- Aprovação em duas etapas de descarte testada.
- Certificado PDF de descarte gerado.
- Dashboard mostra uso e projeção de storage.
- LGPD e consentimento do tutor revisados juridicamente.

### Pendências jurídicas/técnicas

- Confirmar prazo exato de guarda aplicável.
- Confirmar se DICOM original é exigido ou se há aceite de metadados + cópia.
- Avaliar assinatura certificada ICP-Brasil nos laudos.
- Homologar cada marca/modelo de equipamento veterinário.
- Definir se Orthanc/SCP real será instalado nas clínicas.
- Implementar E2E, envio de e-mail/WhatsApp e provisionamento seguro do primeiro admin.

## Resumo rápido

1. Pasta: `C:\Users\user\Dola\chats\2026-12-09\new-chat\vetx-ray`
2. Local: `npm install` → `.env` → `docker compose up -d postgres minio` → `npm run db:push` → `npm run db:seed` → `npm run dev:api` → `npm run dev:web`
3. Deploy: Neon/Supabase para o banco, R2/Supabase Storage para os arquivos, API na Render/Railway/VPS, PWA na Vercel/Netlify/Cloudflare Pages.
4. Antes do go-live: trocar segredos, testar backup/restore, homologar `.dcm` reais e revisar LGPD/retensão com advogado.

quanto vale um sistema desse?

Trabalhou por 2m 14s

Estimate System Value Based on Existing Code

## Resumo direto

Este sistema, como **software clínico profissional com PWA offline, DICOM, retenção de 5 anos, laudos, auditoria e múltiplos papéis**, costuma valer:

Tabela

| Modelo                                                                                       | Faixa estimada                                                          |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| MVP interno/homologação                                                                      | **R$ 18 mil – R$ 35 mil**                                               |
| MVP clínico profissional, com backup, permissões, auditoria e retenção                       | **R$ 45 mil – R$ 90 mil**                                               |
| Versão completa com portal do tutor, agenda, financeiro, webhooks e PACS leve                | **R$ 90 mil – R$ 160 mil**                                              |
| Versão pesada com Orthanc/SCP, assinatura ICP-Brasil, SLA, E2E e homologação de equipamentos | **R$ 160 mil – R$ 350 mil+**                                            |
| SaaS por clínica                                                                             | **R$ 199 – R$ 599 por clínica/mês**                                     |
| Plano empresarial pequeno                                                                    | **R$ 990 – R$ 3.500/mês**                                               |
| Implantação/configuração                                                                     | **R$ 5 mil – R$ 25 mil**                                                |
| Manutenção mensal recomendada                                                                | **R$ 1,5 mil – R$ 6 mil/mês** ou 15–20% ao ano sobre o valor de licença |

Esses são intervalos de mercado para projeto customizado no Brasil, não um orçamento fechado. O código já gerado reduz bastante o custo comparado a um projeto do zero, mas ainda falta validação em banco/storage real, testes E2E, provisionamento de admin em produção, homologação DICOM e ajustes de segurança antes de tratar como produto clínico pronto.

---

## 1. O que está incluído no valor

O escopo atual cobre:

- Autenticação JWT e RBAC: admin, técnico e veterinário.
- Cadastro de empresa, clínicas, veterinários, tutores e pets.
- Exames com protocolo único.
- Upload JPEG/PNG e `.dcm`.
- Storage compatível com S3, thumbnails, imagens web e presigned URLs.
- PWA offline com fila de upload e idempotência.
- Laudo versionado com hash, histórico e PDF.
- Retenção legal de 5 anos, `legal_hold`, aprovação em duas etapas, registro de descarte e certificado PDF.
- Backup de banco, verificação SHA-256, auditoria filtrável e exportação CSV.
- Dashboard com volume, projeção e cota.
- Portal do tutor com convite temporário e consentimento.
- Agenda, controle financeiro operacional e registro de integrações/PACS.

Faltam, entre outros:

- Recepção DICOM real por Orthanc/SCP.
- Assinatura digital certificada ICP-Brasil.
- E2E automatizados e testes dos novos módulos.
- Envio real de e-mail/WhatsApp.
- Nota fiscal/faturamento contábil.
- Provisionamento seguro do primeiro administrador em produção.
- Homologação com arquivos reais dos equipamentos das clínicas.

---

## 2. Estimativa de armazenamento por causa da retenção de 5 anos

Segunda a sábado equivalem a cerca de **26 dias/mês**. Com 10 imagens/dia, são aproximadamente **260 imagens/mês**.

Tabela

| Perfil médio por imagem | Volume mensal | Volume em 5 anos | Custo aproximado R2 depois do free |
| ----------------------- | ------------- | ---------------- | ---------------------------------- |
| JPEG/PNG 2 MB           | 0,52 GB       | ~30,5 GB         | ~US$ 0,31/mês                      |
| DICOM 10 MB             | 2,6 GB        | ~152 GB          | ~US$ 2,14/mês                      |
| DICOM 25 MB             | 6,5 GB        | ~381 GB          | ~US$ 5,56/mês                      |

O R2 oferece 10 GB-mês gratuitos, armazenagem padrão a US$ 0,015 por GB-mês e egresso de internet gratuito.[Cloudflare](https://developers.cloudflare.com/r2/pricing/?cf_page=moltworker-self-hosted-ai-agent)

O banco de dados não guarda as imagens; ele guarda metadados, hashes, laudos e registros operacionais. Por isso o Postgres costuma ter custo menor que o storage de objetos.

---

## 3. Custos recorrentes de infraestrutura

### Homologação/free

Tabela

| Item                 | Custo estimado    | Observação                                                                                                                                                                                                            |
| -------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PWA estático         | R$ 0 – R$ 40/mês  | Vercel, Netlify ou Cloudflare Pages                                                                                                                                                                                   |
| PostgreSQL           | R$ 0 – R$ 100/mês | Neon free tem 1 GB por projeto; Supabase free tem 500 MB de banco e 1 GB de arquivo, mas projeta pausa após inatividade.[Neon](https://neon.com/docs/introduction/plans)[Supabase](https://supabase.com/pricing?pp=1) |
| Storage de imagens   | R$ 0 – R$ 30/mês  | R2 nos volumes iniciais; egresso grátis                                                                                                                                                                               |
| API                  | R$ 0 – R$ 150/mês | Render free dorme ociosamente e não é recomendado para produção; instância paga começa em cerca de US$ 7/mês.[Render](https://render.com/hosting/docker)                                                              |
| Backup/monitoramento | R$ 0 – R$ 150/mês | Depende da estratégia adotada                                                                                                                                                                                         |

**Homologação realista: R$ 0 – R$ 300/mês**, sem contar trabalho humano de manutenção.

### Produção pequena

Tabela

| Item                     | Faixa                                                                       |
| ------------------------ | --------------------------------------------------------------------------- |
| Banco PostgreSQL         | US$ 10 – US$ 50/mês                                                         |
| API sempre ativa         | US$ 7 – US$ 25/mês no mínimo; o ideal costuma ser 1 CPU/2 GB ou equivalente |
| Storage R2/Supabase      | US$ 5 – US$ 30/mês no início                                                |
| E-mail/notificações      | R$ 0 – R$ 300/mês quando implementado                                       |
| Monitoramento e backup   | R$ 0 – R$ 200/mês                                                           |
| **Total infraestrutura** | **R$ 150 – R$ 400/mês**                                                     |

O Supabase Pro parte de US$ 25/mês e inclui 100 GB de storage, mas o uso de egress e armazenagem adicional pode mudar a conta.[Supabase](https://supabase.com/pricing?pp=1)

### Produção com DICOM pesado e múltiplas clínicas

Para muitas clínicas, vários `.dcm` grandes, backup testado, monitoramento e suporte:

- **R$ 600 – R$ 2.000/mês** em infraestrutura.
- **R$ 2.000 – R$ 6.000/mês** com suporte técnico, atendimento, correções e operação.

Se houver exigência de SLA, backup de ponto de recuperação, auditoria avançada e homologação de equipamentos, o valor tende a subir.

---

## 4. Formas comerciais possíveis

### A) Projeto sob encomenda com código fonte

Indicado se a empresa ou fornecedor quer ser dono do sistema.

Tabela

| Pacote                    | Valor estimado           | Conteúdo                                                                    |
| ------------------------- | ------------------------ | --------------------------------------------------------------------------- |
| MVP enxuto                | R$ 18 mil – R$ 35 mil    | Cadastro, exames, upload básico, usuário e dashboard simples                |
| MVP clínico profissional  | R$ 45 mil – R$ 90 mil    | F1–F5, PWA offline, DICOM simplificado, laudo, backup, retenção e auditoria |
| Versão completa F6        | R$ 90 mil – R$ 160 mil   | Portal, agenda, financeiro, webhooks, documentação PACS e mais testes       |
| Produção clínica avançada | R$ 160 mil – R$ 350 mil+ | Orthanc/SCP, visualizador DICOM robusto, ICP-Brasil, E2E, segurança e SLA   |

Manutenção típica: **15–20% do valor do projeto por ano**, ou contrato mensal de **R$ 1,5 mil – R$ 6 mil**.

### B) SaaS mensal por clínica

Modelo mais interessante se houver várias clínicas atendidas pela mesma empresa de radiologia:

Tabela

| Pacote                                   | Preço sugerido                           |
| ---------------------------------------- | ---------------------------------------- |
| Até 100 exames/mês por clínica, JPEG/PNG | R$ 199 – R$ 299/clínica/mês              |
| Até 300 exames/mês, com DICOM básico     | R$ 299 – R$ 599/clínica/mês              |
| Plano empresa com 3–10 clínicas          | R$ 990 – R$ 3.500/mês                    |
| Volume excedente de DICOM                | Cobrar por exame, GB ou pacote adicional |
| Implantação inicial                      | R$ 5 mil – R$ 25 mil                     |

Nesse modelo, o fornecedor assume hospedagem, backup, atualização e suporte, e o cliente paga mensalidade.

### C) Licença para revenda/OEM

Se o sistema for vendido para outra marca ou rede:

- Licença de uso e adaptação: **R$ 50 mil – R$ 200 mil**.
- Royalty adicional: **5% – 15% da mensalidade** ou valor fixo por clínica.
- Treinamento e documentação técnica à parte.

---

## 5. O que aumenta o preço

- Recepção DICOM por SCP/Orthanc.
- Visualização avançada com séries, window/level multi-frame, MPR ou OHIF/Cornerstone.
- Assinatura digital certificada ICP-Brasil nos laudos.
- Criptografia, 2FA, logs reforçados, recuperação de desastres e SLA.
- Homologação de vários modelos de aparelho de raio-x.
- Uso offline o expediente inteiro em tablets Android.
- WhatsApp oficial, e-mail transacional e integração com sistemas das clínicas.
- Nota fiscal, contabilidade e emissão de cobrança.
- Testes E2E, acessibilidade, múltiplos ambientes e CI/CD robusto.

## 6. O que reduz o preço

- Aproveitar o código já desenvolvido das fases F1–F6.
- Usar infra free/trial na homologação.
- Começar com JPEG/PNG e só depois ampliar DICOM pesado.
- Não emitir nota fiscal dentro do sistema nesta etapa.
- Deixar PACS SCP e WhatsApp para depois do MVP.
- Reusar tabelas, schemas, componentes e documentação já criados.

---

## Recomendação prática

Para essa empresa, eu precificaria em duas etapas:

1. **Homologação profissional:** R$ 25 mil – R$ 40 mil de implementação, com R$ 300 – R$ 800/mês de hospedagem e suporte inicial.
2. **Produção clínica:** R$ 70 mil – R$ 120 mil para deixar F1–F5 seguro e testado, mais R$ 1,5 mil – R$ 4 mil/mês de operação e suporte.

A F6, portal, agenda, financeiro e integrações, deve ser cobrada como evolução sob demanda, principalmente até que haja uso real e volume confirmado.

Se você quiser, posso transformar isso em uma proposta comercial em `.md`, com custo por fase, premissas, exclusões, cronograma e três planos: MVP, profissional e SaaS.
