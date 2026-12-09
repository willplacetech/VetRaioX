# Plano de Desenvolvimento — PWA de Histórico de Raio-X Veterinário

> Documento de escopo e roteiro por fases. Nesta etapa: **sem código**, apenas planejamento técnico.
> Empresa de serviços de raio-x veterinário: **1 técnico (equipe interna) + múltiplas clínicas parceiras + múltiplos veterinários por clínica + múltiplos tutores (clientes) + múltiplos pets por tutor**.
> Objetivo central: **manter o histórico de imagens de raio-x por 5 anos (retenção legal obrigatória)**, com demanda mínima de **10 novas imagens por dia, de segunda a sábado**.

---

## 1. Decisões registradas nesta etapa

| Decisão | Escolha | Justificativa |
|---|---|---|
| Banco de dados | **PostgreSQL 16** (relacional) | Relações fortes e exigência de integridade referencial, auditoria e histórico legal; melhor que MongoDB para este domínio. |
| Imagens | **Storage de objetos (MinIO local / S3 compatível em nuvem)**; **nunca dentro do banco** | Arquivos pesados e voláteis; banco guarda apenas metadados, referências (chaves) e checksums. |
| Formatos aceitos | **JPEG/PNG e DICOM (.dcm)** | Equipamentos podem exportar ambos; sistema trata os dois fluxos. |
| Entrega atual | **Plano por fases e escopo** | Validação do escopo antes de iniciar o código. |
| Infraestrutura | **Preferência por camadas gratuitas / open source**, com arquitetura portável (mudança para pago por configuração) | Orçamento inicial zero; crescimento com troca de provedor sem reescrita. |
| Frontend | **PWA (React + Vite + service worker)** | Uso em tablets/celulares nas clínicas, suporte offline e instalação sem loja de aplicativos. |
| Premissa de acesso | MVP interno: admin da empresa, técnico, veterinários. Portal do tutor fica em fase futura. | Reduz escopo inicial; dados legais sensíveis não são expostos prematuramente. |

---

## 2. Requisitos

### 2.1 Funcionais (resumo)

1. **Gestão de cadastros**
   - Empresa (tenant), clínicas parceiras, veterinários (vínculo N–N com clínicas), tutores (clientes), pets (vínculo N–1 com tutor).
   - Técnico e administradores com perfil, telefone, e-mail e status ativo/inativo.
2. **Exames de raio-x**
   - Registro do exame vinculado a: clínica, veterinário solicitante/responsável, pet, técnico que realizou, data e hora.
   - Motivo do exame, indicação clínica, notas do técnico, laudo/impressão diagnóstica do veterinário, status do exame.
   - Número de protocolo sequencial para consulta rápida.
3. **Upload e visualização de imagens**
   - Upload de JPEG/PNG e DICOM; múltiplas imagens por exame; ordem e lado do corpo (ex.: esquerdo/direito, vista/dorsal) quando aplicável.
   - Visualizador de galeria para JPEG/PNG; visualizador DICOM com zoom/pan.
   - Miniaturas e versão web otimizada; original preservado.
4. **Histórico e busca**
   - Timeline do pet (todos os exames anteriores com imagens e laudos).
   - Busca por tutor, pet, clínica, veterinário, período, protocolo e palavra no laudo.
5. **Retenção legal de 5 anos**
   - Data de vencimento calculada automaticamente (data do exame + 5 anos, configurável).
   - Lista de exames próximos do vencimento; eliminação formal só com aprovação, registro de auditoria e (quando aplicável) arquivo frio.
6. **Auditoria e permissões**
   - Controle por papel (RBAC); trilha de ações (criar, editar, visualizar imagem, eliminar).
7. **PWA offline (campo)**
   - Funciona em tablets com internet instável nas clínicas: fila de upload local, sincronização quando a conexão retorna.

### 2.2 Não funcionais

- **Segurança:** HTTPS em todo o tráfego; senhas com hash (argon2/bcrypt); JWT com refresh; CORS restrito; rate limit; validação estrita de entrada; CSP básica no PWA.
- **Privacidade (LGPD):** coleta mínima de dados; controle de quem acessa dados do tutor; registro de finalidade; campo de consentimento; fluxo de solicitação do titular (observar: retenção legal pode prevalecer sobre pedido de exclusão de prontuário).
- **Desempenho:** abertura de histórico do pet em ~2 s (conexão média); upload com fila e retry; imagens com thumbnails.
- **Portabilidade:** todas as credenciais e endpoints via variáveis de ambiente; troca entre MinIO local, R2 e Supabase Storage sem mudança de código.
- **Disponibilidade no MVP:** aceitável inicialização lenta (cold start) em tier gratuito fora do horário comercial.
- **Compatibilidade:** foco em Android (tablets/celulares) e navegadores desktop modernos; iOS como compatível.

### 2.3 Estimativa de volume

- Demanda: 10 imagens/dia × ~6 dias/semana ≈ **260 imagens/mês** ≈ **3.100 imagens/ano**.
- Em 5 anos: **~15,6 mil imagens**.
- Tamanho médio estimado: JPEG/PNG 0,5–2 MB; DICOM 5–25 MB. Mistura realista: **1–5 GB/mês** → **40–120 GB em 5 anos** se tudo for mantido quente.
- Consequência de arquitetura: **armazenamento quente (acesso frequente) para período recente + arquivo frio/comprimido para exames antigos** (ver Seção 8).

---

## 3. Modelo de dados (PostgreSQL)

### 3.1 Entidades e relacionamentos

```mermaid
erDiagram
    COMPANIES ||--o{ USERS : owns
    COMPANIES ||--o{ CLINICS : owns
    USERS ||--o{ EXAMS : performs_as_technician
    CLINICS ||--o{ CLINIC_VETS : has
    VETERINARIANS ||--o{ CLINIC_VETS : linked
    CLINICS ||--o{ EXAMS : requested_at
    VETERINARIANS ||--o{ EXAMS : responsible
    TUTORS ||--o{ PETS : owns
    PETS ||--o{ EXAMS : subject
    EXAMS ||--o{ IMAGES : contains
    USERS ||--o{ AUDIT_LOGS : actor

    COMPANIES {
        uuid id PK
        string name
        string cnpj
        string plan
    }
    USERS {
        uuid id PK
        uuid company_id FK
        string name
        string email UK
        string password_hash
        string role "admin|tecnico|veterinario"
        boolean active
    }
    CLINICS {
        uuid id PK
        uuid company_id FK
        string name
        string cnpj
        string phone
        string address
        boolean active
    }
    VETERINARIANS {
        uuid id PK
        uuid user_id FK "nullable"
        string name
        string crmv UK
        string specialty
        string phone
    }
    CLINIC_VETS {
        uuid clinic_id FK
        uuid veterinarian_id FK
        boolean active
    }
    TUTORS {
        uuid id PK
        uuid company_id FK
        string name
        string cpf_cnpj
        string phone
        string email
        string address
        text notes
    }
    PETS {
        uuid id PK
        uuid tutor_id FK
        string name
        string species
        string breed
        string sex
        date birth_date
        decimal weight_kg
        string microchip
        boolean active
    }
    EXAMS {
        uuid id PK
        string protocol UK
        uuid company_id FK
        uuid clinic_id FK
        uuid veterinarian_id FK
        uuid pet_id FK
        uuid technician_id FK
        timestamptz exam_date
        string indication
        text technical_notes
        text report "laudo"
        string impression
        string status "agendado|realizado|laudado|arquivado|vencido"
        date retention_due_on
        boolean legal_hold
    }
    IMAGES {
        uuid id PK
        uuid exam_id FK
        string original_key
        string web_key
        string thumb_key
        string format "jpeg|png|dicom"
        bigint size_bytes
        int width
        int height
        string sha256
        jsonb dicom_tags
        string body_side
        string view_name
        timestamptz uploaded_at
        uuid uploaded_by FK
    }
    AUDIT_LOGS {
        bigserial id PK
        uuid user_id FK
        string action
        string entity
        uuid entity_id
        jsonb changes
        string ip
        string user_agent
        timestamptz created_at
    }
```

### 3.2 Regras e constraints importantes

- `exams.retention_due_on` = `exam_date + interval '5 years'` (parâmetro em tabela de configuração; default 5).
- `exams.protocol` único e sequencial (ex.: `RX-2026-000123`).
- FKs com `ON DELETE RESTRICT` para histórico; exclusão lógica (soft delete) em cadastros.
- `audit_logs` **append-only**: a aplicação não tem permissão de UPDATE/DELETE na tabela.
- Índices: `exams(pet_id, exam_date)`, `exams(clinic_id, exam_date)`, `exams(retention_due_on)`, `images(exam_id)`, `pets(tutor_id)`, buscas por trigram em nome de tutor/pet.
- `images.dicom_tags` (JSONB): data do estudo, modalidade, kVp, mAs, SOP Instance UID, lateraldade, equipamento, quando presentes.

### 3.3 Permissões por papel (RBAC)

| Recurso | admin | técnico | veterinário |
|---|---|---|---|
| Gestão de usuários e clínicas | total | — | — |
| Cadastro de tutores e pets | total | criar/editar básico | visualizar |
| Registrar exame e upload de imagens | total | **total (rota principal)** | — |
| Laudo/impressão diagnóstica | visualizar | não edita | **edita seus exames** |
| Histórico e imagens | total | clínicas atendidas | sua(s) clínica(s) |
| Eliminação por retenção | aprovar e executar | solicitar | — |
| Configurações (prazo, storage) | total | — | — |

---

## 4. Arquitetura e stack (toda gratuita / open source)

### 4.1 Componentes

```mermaid
flowchart LR
    subgraph Cliente[PWA - tablets/desktop]
        UI[React + Vite + Tailwind]
        SW[Service Worker + fila IndexedDB]
        VD[Visualizador: galeria + Cornerstone DICOM]
    end
    subgraph Nuvem[Hospedagem gratuita]
        API[Node.js + Express + TypeScript]
        AUTH[JWT + refresh + RBAC]
        QUEUE[node-cron / fila simples]
        DB[(PostgreSQL)]
        OBJ[Storage de objetos S3-compativel: R2 / Supabase / MinIO]
    end
    UI -->|HTTPS multipart/JSON| API
    SW -->|Background Sync| API
    API --> DB
    API --> OBJ
    API --> QUEUE
    QUEUE -->|retencao e backup| DB
    QUEUE -->|dump + versões| OBJ
    VD -->|stream DICOM/JPEG| API
```

### 4.2 Stack e escolhas

| Camada | Tecnologia | Por quê |
|---|---|---|
| Frontend PWA | React 18 + Vite + TypeScript + Tailwind CSS | Ecossistema grande; build estático que hospeda em qualquer CDN gratuito. |
| PWA | `vite-plugin-pwa`, Workbox, IndexedDB (localForage) | Manifesto, cache de app shell, fila de upload offline, Background Sync. |
| Visualizador DICOM | Cornerstone.js (open source) | Leitura de `.dcm` no navegador; zoom/pan/windowing sem servidor PACS pesado. |
| Visualizador comum | Galeria própria + Lightbox | JPEG/PNG com thumbs gerados no backend. |
| Backend | Node.js 20 + Express + TypeScript | Equivalente MERN (frontend React, runtime Node), com banco relacional. |
| ORM | Prisma ou Drizzle ORM | Schema declarativo, migrations, produtividade; ambos gratuitos. |
| Validação | Zod | Schemas compartilhados entre API e frontend. |
| Banco | PostgreSQL 16 | Relacional, JSONB para tags DICOM, locks e integridade. |
| Objetos | S3 SDK (`@aws-sdk/client-s3`) contra MinIO local / R2 / Supabase | Uma única interface; troca de provedor por env vars. |
| Processamento de imagem | Sharp (JPEG/PNG: thumb/web) | Rápido, maduro. |
| DICOM no backend | `dcmjs` / `dicom-parser` (extração de tags) | Sem parser DICOM pesado no MVP. |
| Autenticação | JWT access (curta) + refresh; argon2/bcrypt | Robusto e sem serviço pago de auth no MVP. |
| Tarefas agendadas | `node-cron` na MVP; Upstash/BullMQ depois | Retenção, backups, avisos. |
| Testes | Vitest + Supertest; Cypress (e2e) na fase de PWA | Qualidade sem custo. |
| Conteinerização | Docker + Docker Compose (Postgres + MinIO + API + web) | Desenvolvimento local reproduzível e gratuito. |
| Repo/CI | GitHub (repositório privado gratuito) + GitHub Actions | CI gratuito para projetos pequenos. |

> Observação: o backend mantém a stack Node/React (a porção "MERN" do objetivo original); o banco relacional substitui o MongoDB por ser mais adequado ao histórico médico.

---

## 5. Infraestrutura gratuita (MVP)

> Cotas dos provedores mudam com frequência; **confirmar o limite atual no momento da implantação**. A arquitetura usa apenas variáveis de ambiente, então qualquer troca é rápida.

| Camada | Opção gratuita recomendada | Limite típico (verificar) | Atenção / risco |
|---|---|---|---|
| API (Node) | Render free ou Koyeb free | Instância pequena; sleep/cold start no Render | Cold start fora do expediente; usar ping externo se necessário. |
| PostgreSQL | Neon free ou Supabase free | ~0,5 GB (Neon) / 500 MB (Supabase) | Supabase pausa após inatividade; dados pequenos no MVP cabem. |
| Imagens (objetos) | **Cloudflare R2 free** (10 GB, egress grátis) | 10 GB armazenados | DICOM grande enche rápido; necessidade de arquivo frio (Seção 8). |
| Alternativa de objetos | Supabase Storage free (~1 GB) / MinIO no próprio servidor local | 1 GB | Só para JPEG/PNG ou homologação. |
| Frontend PWA | Cloudflare Pages / Netlify / Vercel free | Builds e banda generosos | Conteúdo estático; API em domínio separado. |
| Redis/fila | Upstash free | ~10k comandos/dia | Só se fila assíncrona crescer; MVP usa cron em processo. |
| E-mail (avisos) | Resend free ou Brevo free | 100–300 envios/dia | Avisos de vencimento e recuperação de senha. |
| Erros e uptime | Sentry free + UptimeRobot free | Cota inicial suficiente | Monitoramento básico. |
| Desenvolvimento local | Docker Desktop + Compose (gratuito para uso comercial individual/pequena equipe) | Ilimitado na máquina | Reprodutibilidade antes da nuvem. |

### 5.1 Estratégia de crescimento sem lock-in

1. **Local primeiro:** Compose com Postgres + MinIO; mesma SDK e URLs usadas em produção.
2. **Homologação em nuvem free:** API no Render/Koyeb, DB no Neon/Supabase, imagens no R2.
3. **Transição paga suave** (quando o volume ou a necessidade de disponibilidade exigir): R2 pago por GB, banco pequeno pago (ex.: Neon/Supabase Pro), API em plano sem sleep. Nenhuma troca de código: apenas `DATABASE_URL`, `S3_ENDPOINT`, `S3_BUCKET`, chaves.
4. **Respaldo portável:** dumps SQL e arquivos no bucket podem ser baixados integralmente a qualquer momento.

---

## 6. Fluxos principais

### 6.1 Registro de exame com upload (técnico, na clínica)

1. Abrir PWA → logar → **Novo exame**.
2. Selecionar clínica, veterinário, tutor e pet (com busca rápida; cadastro de tutor/pet novo em poucos campos).
3. Informar data, motivo/indicação, notas do técnico.
4. Anexar arquivos: JPEG/PNG ou `.dcm`; ordenar; marcar lado/vista quando houver.
5. **Offline:** arquivos vão para fila local (IndexedDB); app exibe "pendente de envio"; com conexão, Background Sync faz upload com retry e progresso.
6. API valida tipo/tamanho, grava metadados, gera thumb e versão web (JPEG/PNG); para DICOM, armazena original e extrai tags; calcula SHA-256; registra em `images`.
7. Exame recebe protocolo e fica visível no histórico do pet.

### 6.2 Laudo (veterinário)

1. Acessa exame da sua clínica; visualiza imagens (DICOM com Cornerstone).
2. Redige laudo/impressão em campos estruturados + observações; salva.
3. Mudança de status para `laudado`; edição posterior gera entrada de auditoria.

### 6.3 Histórico do pet

1. Busca tutor/pet → ficha com dados, peso/idade, e timeline cronológica de exames com miniaturas, datas, clínica, veterinário e resumo do laudo.
2. Clique no exame abre detalhe + visualizador; auditoria de acesso às imagens.

### 6.4 Retenção de 5 anos (cron mensal)

1. Job lista exames com `retention_due_on` nos próximos 90/180 dias e já vencidos.
2. Admin revisa; registra decisão (manter com `legal_hold`, ou aprovar eliminação).
3. Eliminação aprovada: remove arquivos do storage quente após migração para arquivo frio (se configurado), registra certificado de eliminação (data, usuário, protocolo, quantidade de arquivos) no `audit_logs`.
4. Nenhuma eliminação sem registro; tabela de auditoria jamais é alterada.

---

## 7. Segurança, LGPD e retenção legal

- **Autenticação:** senhas com hash resistente; access token curto + refresh; encerramento de sessão; bloqueio após tentativas (rate limit).
- **Autorização:** middleware RBAC em todas as rotas; dados filtrados pelo escopo do usuário (clínicas atendidas).
- **Validação:** Zod em toda entrada; upload restrito por extensão/MIME e tamanho (ex.: até 25 MB por DICOM, 10 MB por JPEG/PNG); varredura de nome de arquivo.
- **Transport e storage:** HTTPS/HSTS; bucket privado com URLs assinadas temporárias para visualização; senhas e chaves em variáveis de ambiente; segredos nunca no repositório.
- **Auditoria:** ações de criação, edição, visualização de imagem e eliminação registradas com usuário, data/hora, IP e entidade; logs append-only.
- **LGPD:** coleta mínima; dados de contato do tutor usados exclusivamente para o serviço; campo de consentimento; política de privacidade; processo de atendimento ao titular; retenção legal prevalece sobre exclusão de prontuário (documentar no termo de uso com as clínicas).
- **Conformidade veterinária (a validar):** consultar norma do **CFMV** aplicável e o contrato com cada clínica para confirmar prazo aceito e formato de guarda; o sistema permite prazo configurável (default 5 anos) e `legal_hold` para decisões judiciais/éticas.
- **Integridade:** SHA-256 de cada imagem; backups com verificação periódica de restauração.

---

## 8. Backup, arquivamento e capacidade

- **Banco:** `pg_dump` diário, compactado e criptografado, enviado ao bucket; retenção de dumps (7 diários, 4 semanais, 12 mensais) enquanto houver espaço; teste de restauração mensal documentado.
- **Imagens:** versionamento no bucket quando suportado; arquivos originais não são substituídos; cópia de segurança em bucket/conta diferente no plano pago.
- **Estratégia quente × fria (essencial para 5 anos):**
  - **Quente:** últimos 12–18 meses, thumbs + web + originais para exames recentes (visualização rápida).
  - **Frio:** exames antigos com imagens compactadas (PDF/zip com JPEG de alta resolução + tags DICOM extraídas em JSON/CSV) e, quando legalmente aceito, original `.dcm` em camada de baixo custo; consulta sob demanda.
  - Decisão sobre formato de arquivo aceito para guarda legal deve ser validada com o responsável técnico/advogado das clínicas.
- **Monitoramento de capacidade:** dashboard simples com uso do bucket, contagem de imagens/mês e projeção para os 5 anos.

---

## 9. Requisitos do PWA offline

- Manifesto com nome, ícones (192/512), `display: standalone`, tema; app instalável em Android e desktop.
- Service worker com cache do app shell (estáticos e framework); navegação básica disponível offline.
- **Fila de upload:** cada arquivo pendente com status (`pendente`, `enviando`, `erro`), tentativas com backoff, dedup por exame + hash local; lista visível para o técnico com retry manual.
- Sincronização de cadastros locais (tutor/pet novo criado offline) ao voltar a conectar, com regras de conflito simples (servidor é fonte da verdade).
- Compactação prévia no dispositivo para JPEG/PNG antes do envio (reduz tráfego em clínica com internet fraca).
- Permissões e armazenamento seguro do refresh token; expiração e re-login tratados na fila.

---

## 10. Tratamento de DICOM e JPEG/PNG

| Aspecto | JPEG/PNG | DICOM (.dcm) |
|---|---|---|
| Armazenamento | Original + web + thumb | Original preservado; preview JPEG quando gerado; tags extraídas |
| Visualização | Galeria/lightbox com zoom | Cornerstone.js: pan, zoom, window/level; metadados em painel |
| Processamento no backend | Sharp (redimensiona/comprime) | `dicom-parser` extrai tags; render de preview quando viável |
| Metadados no banco | largura/altura/tamanho | JSONB com data, kVp, mAs, UIDs, lateraldade, equipamento |
| Tamanho e quota | Leve | Pesado → priorizar arquivo frio e compactação de preview |
| Risco | Baixo | Curva de aprendizado do viewer; homologar com um equipamento real cedo (Fase 2–4) |

---

## 11. Plano por fases

> Esforço estimado em semanas de desenvolvimento por uma pessoa, em tempo parcial ou integral; ajustar conforme disponibilidade. Critérios de aceite são a "definition of done" de cada fase.

### Fase 0 — Preparação e requisitos (0,5–1 semana)
**Escopo:** criar repositório e padrões; definir wireframes das telas-chave; confirmar equipamentos (formatos exportados, modelo das máquinas); validar prazo e formato de guarda com CFMV/advogado e contratos; montar Compose local (Postgres + MinIO).
**Entregáveis:** README com setup, documento de requisitos aprovado, diagrama de arquitetura, wireframes baixos-fidelidade, ambiente local rodando.
**Aceite:** um desenvolvedor sobe o projeto localmente com `docker compose up`; requisitos assinados pela parte interessada.

### Fase 1 — Fundação, auth e cadastros (2–3 semanas)
**Escopo:** monorepo; API Express+TS com ORM; auth (login, hash, JWT refresh, RBAC); CRUD de empresas/clínicas/veterinários/tutores/pets; schemas Zod; testes de API; frontend com layout base, login e páginas de cadastro; deploy free da API e do PWA estático.
**Entregáveis:** usuários entram; papéis aplicados; cadastros completos com vínculo tutor→pet e clínica→veterinário; CI com testes e lint.
**Aceite:** admin cria clínica e veterinários; técnico cadastra tutor e pet; veterinário acessa apenas sua clínica; não há rota acessível sem permissão.

### Fase 2 — Exames e upload JPEG/PNG (2–3 semanas)
**Escopo:** formulário de exame vinculado a todas as entidades; upload multipart com validação; processamento Sharp (thumb/web); armazenamento no MinIO/R2; listagem, detalhe e galeria do exame; timeline do pet; busca por protocolo/tutor/pet/período; auditoria básica.
**Entregáveis:** fluxo completo de exame com 10+ imagens de teste por dia; histórico do pet funcional.
**Aceite:** upload de múltiplas imagens por exame; busca retorna resultados em menos de 2 s; dados de exemplo migram/demonstram retenção calculada.

### Fase 3 — PWA offline e experiência em campo (1–2 semanas)
**Escopo:** manifesto e ícones; service worker; fila IndexedDB + Background Sync; compactação local; tela "pendentes de envio"; instalação no tablet; ajustes de layout mobile/tablet.
**Entregáveis:** uso offline com fila confiável; app instalável.
**Aceite:** com Wi-Fi desligado, técnico registra exame e anexa imagens; ao reconectar, todos os arquivos sobem sem duplicatas; indicador de status visível.

### Fase 4 — DICOM e laudo (2–3 semanas)
**Escopo:** extração de tags DICOM; viewer Cornerstone; envio e armazenamento de `.dcm`; editor de laudo com status; templates de texto; exportação de exame para PDF/JPEG; auditoria completa de leitura/edição.
**Entregáveis:** exames DICOM visualizados com ferramentas de zoom/window; laudos assinados eletronicamente (hash + data + usuário) e vinculados ao exame.
**Aceite:** um `.dcm` real de equipamento da clínica abre no viewer; laudo editado gera registro de auditoria; PDF do prontuário exportado.

### Fase 5 — Retenção, conformidade e operação (1–2 semanas)
**Escopo:** job de vencimentos; fluxo de aprovação de eliminação; certificado de eliminação; backups automáticos com dump diário; dashboard de uso (imagens/mês, storage); configuração de prazo e usuários; testes de restauração.
**Entregáveis:** política de 5 anos operacional; backups agendados; visão de capacidade.
**Aceite:** exame com data de vencimento simulada aparece na lista; eliminação aprovada gera log imutável; dump restaurado em banco de teste com sucesso.

### Fase 6 — Evolução pós-MVP (conforme demanda/orçamento)
**Escopo opcional:** portal do tutor com link de acesso temporário aos laudos; agendamentos; controle financeiro/contratos com clínicas; recepção DICOM por STORE SCP (PACS leve); integração de prancheta e assinatura; plano pago e migração; SSO; multi-tenant avançado.
**Critério de entrada:** MVP em uso real e dados de uso que justifiquem o custo.

---

## 12. Estrutura de pastas proposta (quando o código iniciar)

```
vetx-ray/
├─ apps/
│  ├─ api/                 # Express + TypeScript
│  │  ├─ src/
│  │  │  ├─ modules/       # auth, users, clinics, vets, tutors, pets, exams, images, audit, retention
│  │  │  ├─ middlewares/  # rbac, error, upload, auth
│  │  │  ├─ services/     # storage(S3), image processing, dicom, mail
│  │  │  ├─ routes/
│  │  │  └─ infra/         # db client, env, logger
│  │  └─ prisma|drizzle/   # schema e migrations
│  └─ web/                 # Vite + React + Tailwind + PWA
│     ├─ src/
│     │  ├─ pages/
│     │  ├─ components/
│     │  ├─ hooks/
│     │  ├─ services/     # api client, fila offline (IndexedDB)
│     │  └─ viewers/       # galeria e Cornerstone
├─ packages/shared/        # tipos, schemas Zod, constantes
├─ docker-compose.yml       # postgres, minio, api, web
├─ docs/                    # ER, especificação da API, decisões de arquitetura
└─ README.md
```

---

## 13. Riscos e mitigações

| Risco | Impacto | Mitigação |
|---|---|---|
| Cota gratuita estoura com DICOM (5 anos de imagem) | Alto | Estratégia quente/fria; pré-compressão; monitoramento; plano de transição paga pré-definido. |
| Provedor free pausa/dorme a API | Médio | Aceitar cold start no MVP; ping externo; escolher Koyeb/Fly se indisponibilidade for problema real. |
| DICOM de fabricantes variados não abre | Médio | Homologar equipamento real na Fase 2/4; usar Cornerstone; manter JPEG compatível como fallback. |
| Perda de prontuário (exigência legal) | Crítico | Backups criptografados, versionamento, teste de restore, checksums. |
| Acesso indevido de dados de tutores | Alto | RBAC estrito, auditoria, URLs assinadas, validação periódica de permissões. |
| Escopo cresce (portal do tutor, financeiro) e atrasa o MVP | Médio | Fases com cortes claros; Fase 6 só após uso real. |
| Incerteza normativa sobre prazo/formato de guarda | Médio | Prazo configurável; `legal_hold`; validação jurídica na Fase 0. |

---

## 14. Definição de pronto (válida para toda fase)

- Código versionado em Git com mensagens claras; lint e testes verdes no CI.
- Variáveis de ambiente documentadas em `.env.example`; nenhum segredo no repo.
- Funcionalidade coberta por teste de API principal (e2e quando UI crítica).
- Setup local documentado; Docker Compose sobe o ambiente.
- Backend responde com erros tratados e logs; frontend valida e exibe mensagens em português.
- Dados sensáveis tratados conforme seção de segurança; ação principal registrada em auditoria.

## 15. Próximos passos sugeridos

1. **Ajustar este plano** conforme observações do usuário (papéis adicionais, campos de cadastro, regras de negócio das clínicas).
2. **Fase 0:** coletar modelos dos aparelhos de imagem e os formatos realmente exportados; confirmar exigência legal (CFMV/contrato); criar repositório e Compose local.
3. **Fase 1:** scaffold técnico (monorepo, auth, cadastros) — iniciar somente após aprovação deste plano.
