# Especificação Detalhada — PWA de Histórico de Raio-X Veterinário

> Documento técnico de referência para todas as fases do projeto. Complementa o `plano-raiox-veterinario.md` (visão de alto nível).
> Projeto: sistema PWA para empresa de serviços de raio-x veterinário, com retenção legal de imagens por **5 anos**, demanda mínima de **10 novas imagens/dia (segunda a sábado)**.
> Stack definida: **React + Vite (PWA) / Node.js + Express + TypeScript / PostgreSQL 16 / Storage de objetos S3-compatível (MinIO local, R2/Supabase na nuvem)**; suporte a **JPEG/PNG e DICOM (.dcm)**; infra preferencialmente gratuita.
> Status: especificação para execução. Revisão: responsável técnico do projeto.

---

## Índice

1. Visão geral e escopo
2. Glossário
3. Requisitos funcionais detalhados
4. Requisitos não funcionais
5. Modelo de dados completo
6. Arquitetura técnica e estrutura de código
7. Infraestrutura gratuita e ambientes
8. Segurança, autenticação e LGPD
9. Especificação da API
10. Frontend PWA: telas, componentes e modo offline
11. Pipeline de imagens e tratamento DICOM
12. Retenção legal de 5 anos, arquivamento e backups
13. Fases detalhadas (F0 a F6) com tarefas, critérios e testes
14. Estimativas consolidadas
15. Estratégia de testes
16. Pendências e decisões em aberto
17. Anexos (setup, env, checklists)

---

## 1. Visão geral e escopo

### 1.1 Negócio

Uma empresa de radiologia veterinária possui **um técnico** que atende **diversas clínicas veterinárias parceiras**. Cada clínica possui **diversos veterinários**. Os tutores (clientes/proprietários dos animais) podem ter **um ou mais pets**. O sistema deve manter, para cada pet, o histórico dos exames de raio-x com suas imagens e laudos, respeitando a guarda mínima de 5 anos exigida legalmente/contratualmente.

### 1.2 Atores e papéis

| Papel | Descrição | Acesso principal |
|---|---|---|
| `admin` | Administrador da empresa de radiologia (gestão do sistema) | Todas as funcionalidades, configurações, auditoria, eliminação de retenção |
| `tecnico` | Responsável pela captura/registro dos exames nas clínicas | Cadastro simplificado, novo exame, upload de imagens, consulta do histórico |
| `veterinario` | Profissional das clínicas parceiras | Visualização de exames da(s) sua(s) clínica(s), emissão/edição de laudo |
| `tutor` (futuro) | Proprietário do animal | Portal opcional: visualização de laudos e imagens próprias por link temporário (Fase 6) |
| `sistema` | Jobs automáticos (retenção, backup, processamento) | Acesso interno à API e ao storage |

### 1.3 Objetivo central

- Registrar exames com vínculo completo (clínica, veterinário, pet, tutor, técnico, data).
- Armazenar imagens (JPEG/PNG e DICOM) de forma íntegra e auditável por, no mínimo, 5 anos.
- Consultar o histórico do pet por qualquer pessoa autorizada, com busca rápida.
- Funcionar em campo (tablet/celular), inclusive com conexão instável, por meio de PWA offline.

### 1.4 Fora de escopo no MVP

- Portal público do tutor, agendamento online, faturamento/nota fiscal, mensagens internas, aplicativo nativo (loja), PACS completo com recepção DICOM por SCP, prontuário clínico amplo do pet (vacinas, cirurgias, etc.), integração com sistemas das clínicas (Milite, VetSmart, etc.).
- Itens acima entram na Fase 6 somente após uso real do MVP.

### 1.5 Premissas e restrições

1. Técnico pode atender múltiplas clínicas; veterinário pode estar vinculado a uma ou mais clínicas (relação N–N).
2. Uma imagem pertence a um exame; um exame possui uma ou mais imagens.
3. O prazo de retenção é **configurável**, com padrão de 5 anos (o valor exato e o formato aceito para guarda devem ser validados juridicamente — ver Seção 16).
4. Imagens nunca são armazenadas dentro do PostgreSQL; o banco guarda metadados e referências do objeto no bucket.
5. Toda a infraestrutura de desenvolvimento e homologação usa camadas gratuitas/open source; a mudança para pago é feita por configuração, sem reescrita.
6. O idioma da interface e das mensagens é **português (Brasil)**.
7. O MVP não exige multilocalidade de fuso-horário; datas de exame usam o fuso do servidor/UTC com conversão no frontend.

---

## 2. Glossário

| Termo | Significado |
|---|---|
| PWA | Progressive Web App: site instalável com service worker e suporte offline. |
| RBAC | Role-Based Access Control: controle de permissões por função. |
| DICOM | Padrão de imagens médicas (extensão `.dcm`); inclui metadados estruturados. |
| SOP UID / Study UID | Identificadores únicos das instâncias/estudos DICOM. |
| CR / DR | Equipamentos de radiografia (Processamento/Detecção Direta). |
| SCP | Protocolo DICOM de transferência entre equipamentos (recepção PACS). |
| S3-compatível | API de armazenamento de objetos compatível com a AWS S3 (MinIO, R2, Supabase Storage, B2). |
| R2 | Cloudflare R2, armazenamento de objetos com egress gratuito. |
| MinIO | Storage de objetos S3-compatível self-hosted, usado no desenvolvimento local. |
| Bucket | Repositório de objetos no storage. |
| URL assinada | Link temporário e autenticado para baixar/ver um objeto privado. |
| Sharp | Biblioteca Node.js de processamento de imagens (redimensiona, comprime). |
| Cornerstone.js | Biblioteca open source para visualização de imagens DICOM no navegador. |
| LGPD | Lei Geral de Proteção de Dados (Lei 13.709/2018). |
| CFMV | Conselho Federal de Medicina Veterinária. |
| `legal_hold` | Bloqueio de retenção: imagem/exame não pode ser eliminado enquanto marcado. |
| Arquivo frio | Armazenamento de baixo custo para exames antigos, com consulta sob demanda. |
| Background Sync | API de service worker que executa upload quando a rede volta. |
| IndexedDB | Banco de dados local do navegador usado na fila offline. |
| Trigger | Regra automática no banco de dados (ex.: cálculo da data de vencimento). |
| Migration | Arquivo versionado que altera o schema do banco. |

---

## 3. Requisitos funcionais detalhados

### 3.1 Convencções

- IDs de usuário story: `US-<módulo>-<número>`.
- Cada requisito traz regra de negócio e critério de aceite numerado.
- Módulos: AUT (autenticação), CAD (cadastros), EXA (exames), IMG (imagens), HIS (histórico/busca), PWA (offline), DIC (DICOM), LAU (laudo), RET (retenção), AUD (auditoria), DSH (dashboards/config), FUT (Fase 6).

### 3.2 Módulo AUT — Autenticação e perfil

| ID | Requisito | Regras / critérios |
|---|---|---|
| US-AUT-01 | Login por e-mail e senha | R1: e-mail válido e senha com mínimo 8 caracteres. R2: resposta com access token (curta duração) e refresh token (armazenado de forma segura no cliente). R3: falha de login retorna mensagem genérica (não revela se e-mail existe). R4: bloqueio temporário após 5 falhas em 10 min (rate limit). R5: grava `last_login_at` e registro de auditoria. |
| US-AUT-02 | Logout | Revoga o refresh token; encerra sessão no app; auditoria registrada. |
| US-AUT-03 | Renovação de sessão | Access token expira; refresh token trocado por novo par; refresh inválido/expirado força login novamente. |
| US-AUT-04 | Perfil do usuário | Visualização e edição de nome, telefone, e-mail; troca de senha (senha atual obrigatória). |
| US-AUT-05 | Recuperação de senha | Fluxo por e-mail com token de uso único e expiração (ex.: 60 min); nova senha com política de força; revoga todos os refresh tokens. |
| US-AUT-06 | Gerenciamento de usuários (admin) | Criação de usuário com papel ativo; desativação (soft) sem excluir vínculos históricos; reenvio de credenciais por e-mail quando suportado. |
| US-AUT-07 | Sessão por papel | Rotas e botões renderizados conforme RBAC; usuário sem acesso recebe tela de "sem permissão". |

### 3.3 Módulo CAD — Cadastros

**Clínicas (`clinics`)**

| ID | Requisito | Regras / critérios |
|---|---|---|
| US-CAD-01 | Cadastro de clínica | Campos: nome fantasia/razão, CNPJ, telefone, e-mail, endereço (logradouro, número, complemento, bairro, cidade, UF, CEP), responsável, observações, status ativo/inativo. CNPJ validado por dígito verificador (formato; não consulta SEFAZ no MVP). |
| US-CAD-02 | Edição e inativação | Inativação impede vínculo em novos exames, preserva histórico; auditoria de alteração. |
| US-CAD-03 | Vinculação de veterinários | Tela de gestão da clínica com lista de veterinários; adicionar/remover vínculo (tabela N–N); veterinário pode estar em várias clínicas. |

**Veterinários (`veterinarians` + vínculo opcional a `users`)**

| ID | Requisito | Regras / critérios |
|---|---|---|
| US-CAD-04 | Cadastro de veterinário | Nome, CRMV (único, com UF), especialidade, telefone, e-mail, status; vincular opcionalmente a conta de usuário quando o profissional acessa o sistema. |
| US-CAD-05 | Consulta | Busca por nome, CRMV e clínica associada. |

**Tutores (`tutors`)**

| ID | Requisito | Regras / critérios |
|---|---|---|
| US-CAD-06 | Cadastro de tutor | Nome, CPF/CNPJ, telefone (WhatsApp), e-mail, endereço, consentimento LGPD (data e versão do termo), observações; status ativo. |
| US-CAD-07 | Busca | Por nome, CPF/CNPJ, telefone; resultado mostra quantidade de pets e último exame. |
| US-CAD-08 | Edição/consentimento | Alterações de contato registradas em auditoria; termo de consentimento atualizável com histórico da versão aceita. |

**Pets (`pets`)**

| ID | Requisito | Regras / critérios |
|---|---|---|
| US-CAD-09 | Cadastro de pet vinculado ao tutor | Nome, espécie (canina/felina/avíade/etc. com lista editável), raça, sexo (macho/fêmea/desconhecido), data de nascimento ou idade estimada, peso (kg), microchip, pelagem/cor, castrado, observações; status ativo. |
| US-CAD-10 | Vínculos | Um tutor pode ter vários pets; um pet pertence a um tutor no MVP (tutor anterior exige transferência futura). |
| US-CAD-11 | Ficha do pet | Resumo: dados, tutor, últimos exames, total de imagens, próxima data de vencimento legal mais antiga. |

### 3.4 Módulo EXA — Exames

| ID | Requisito | Regras / critérios |
|---|---|---|
| US-EXA-01 | Registro de novo exame | Campos: clínica, veterinário responsável, tutor, pet, data/hora do exame, motivo/indicação, área atendida, notas técnicas do técnico, status inicial `realizado` (ou `agendado` quando pré-cadastrado). |
| US-EXA-02 | Protocolo único | Número sequencial por empresa (ex.: `RX-2026-000123`), gerado no servidor, nunca no cliente; exibido em busca e impressão. |
| US-EXA-03 | Edição de dados básicos | Técnico/admin editam dados do exame antes do laudo; após `laudado`, edição exige justificativa e gera auditoria detalhada (campo anterior/novo). |
| US-EXA-04 | Lista e filtros | Filtros por período, clínica, veterinário, tutor, pet, status, protocolo; paginação com ordenação padrão data decrescente; contador de resultados. |
| US-EXA-05 | Detalhe do exame | Cabeçalho com todos os vínculos, aba de imagens, aba de laudo, linha do tempo de eventos (auditoria), botões de ação conforme papel/status. |
| US-EXA-06 | Status do exame | Ciclo: `agendado` → `realizado` → `laudado`; `arquivado` quando encerrado; `vencido` automático após prazo legal não eliminado. Transições controladas por regras (ver Seção 12). |
| US-EXA-07 | Exame offline | Rascunho e arquivos gravados localmente; envio ao sincronizar; conflitos resolvidos pelo servidor (ver Seção 10.4). |

### 3.5 Módulo IMG — Imagens

| ID | Requisito | Regras / critérios |
|---|---|---|
| US-IMG-01 | Upload múltiplo | Aceita múltiplos arquivos por exame; arrastar/colar e seleção por pasta; limite por arquivo: DICOM 25 MB, JPEG/PNG 10 MB (configurável); tipos permitidos: `image/jpeg`, `image/png`, `application/dicom`, `image/dicom` (verificado por assinatura do arquivo, não só extensão). |
| US-IMG-02 | Processamento | JPEG/PNG: gera thumbnail (máx. 320 px) e versão web (máx. 1600 px); DICOM: preserva original e extrai metadados; registra largura/altura/tamanho/SHA-256. |
| US-IMG-03 | Visualização | Galeria com thumbs, abertura em lightbox com zoom/pan; DICOM abre no viewer dedicado (F4); metadados da imagem em painel. |
| US-IMG-04 | Ordenação e identificação | Cada imagem pode receber lado (`esquerdo/direito/ambos/não se aplica`) e vista/posição (ex.: lateral, dorsoventral); ordem de exibição editável. |
| US-IMG-05 | Exclusão de imagem | Exclusão lógica somente por admin/técnico responsável, com motivo; objeto original preservado em arquivo de exclusão temporário até backup; auditoria obrigatória. |
| US-IMG-06 | Integridade | SHA-256 calculado no upload; conferência opcional em rotina de verificação; inconsistência gera alerta no dashboard. |

### 3.6 Módulo HIS — Histórico e busca

| ID | Requisito | Regras / critérios |
|---|---|---|
| US-HIS-01 | Timeline do pet | Lista cronológica de exames com data, clínica, veterinário, status, número de imagens e resumo do laudo; contagem total de imagens. |
| US-HIS-02 | Busca global | Campo único que procura por protocolo, nome/tutor, nome do pet, CRMV e CNPJ de clínica; resultados agrupados por tipo. |
| US-HIS-03 | Exportação do prontuário do pet | PDF contendo cabeçalho do pet/tutor, exames selecionados com imagens e laudos (F4 em diante); geração assíncrona simples no MVP. |

### 3.7 Módulo LAU — Laudo

| ID | Requisito | Regras / critérios |
|---|---|---|
| US-LAU-01 | Emissão de laudo | Campos: achados/descrição, impressão diagnóstica/hipóteses, conduta sugerida, veterinário emissor, data/hora; templates de texto reutilizáveis por clínica (F4). |
| US-LAU-02 | Assinatura do laudo | Registro eletrônico: hash do conteúdo, usuário, data/hora e IP; exibido como assinatura digital simples no PDF (não substitui certificado ICP nos casos exigidos — ver Seção 16). |
| US-LAU-03 | Revisão | Laudo pode ser corrigido em nova versão; versão anterior mantida; status e auditoria por versão. |

### 3.8 Módulo RET — Retenção legal

| ID | Requisito | Regras / critérios |
|---|---|---|
| US-RET-01 | Prazo automático | `retention_due_on` calculado a partir da data do exame + prazo da configuração (padrão 5 anos); recalculado se a data do exame mudar. |
| US-RET-02 | Fila de vencimento | Tela administrativa com exames próximos do vencimento (aviso padrão de 180 dias antes) e vencidos; filtro por clínica e período. |
| US-RET-03 | Suspensão de eliminação | Marcar `legal_hold` com motivo (ex.: processo, solicitação judicial); exame não aparece para eliminação. |
| US-RET-04 | Aprovação de eliminação | Admin seleciona exames, revisa contagem de arquivos e bytes, aprova; aprovação registrada com usuário, data e justificativa. |
| US-RET-05 | Execução e certificado | Após backup/arquivamento, gera registro de eliminação com protocolo, lista de exames, arquivos, tamanho total, método e responsáveis; PDF do certificado disponível. |
| US-RET-06 | Arquivo frio | Exames antigos elegíveis podem ser movidos para prefixo de arquivo frio com manifesto (JSON + CSV) mantendo rastreabilidade. |

### 3.9 Módulo AUD — Auditoria e conformidade

| ID | Requisito | Regras / critérios |
|---|---|---|
| US-AUD-01 | Registro de ações | Criar/editar/excluir/visualizar imagem/laudo/login/eliminação; dados: usuário, ação, entidade, ID, alterações (antes/depois), IP, user agent, data/hora. |
| US-AUD-02 | Consulta administrativa | Filtros por usuário, ação, entidade, período; leitura somente; exportação CSV simples (F5). |
| US-AUD-03 | Imutabilidade | Tabela sem permissão de escrita de update/delete pela aplicação; banco revoga privilégios correspondentes. |

### 3.10 Módulo DSH — Painéis e configurações

| ID | Requisito | Regras / critérios |
|---|---|---|
| US-DSH-01 | Resumo operacional | Exames no mês, imagens no mês, total de imagens, clínicas ativas, usuários ativos, tamanho de storage. |
| US-DSH-02 | Projeção de retenção | Quantidade de exames vencendo nos próximos 12, 24, 36 meses e uso de storage projetado. |
| US-DSH-03 | Configurações | Prazo de retenção, dias de aviso, limites de upload, lista de MIME permitidos, dados da empresa, assinaturas de e-mail; alterações por admin com auditoria. |

### 3.11 Módulo FUT — Fase 6 (não detalhado no MVP)

Portal do tutor com link temporário; agendamentos; controle de contratos/valores; recepção DICOM por SCP; integrações; SSO; backup multi-região; notificações por WhatsApp/e-mail.

---

## 4. Requisitos não funcionais

| Categoria | Requisito | Critério mensurável |
|---|---|---|
| Segurança | Autenticação forte, RBAC, segredos em env, headers de segurança | Nenhuma rota pública além de login/refresh/esqueci senha; senhas com hash; ausência de segredos no repositório (varredura em CI). |
| Privacidade | Coleta mínima, consentimento LGPD, auditoria de acesso | Campos sensíveis restritos; termos e datas de consentimento armazenados; exportação/atendimento ao cliente previstos na F5+. |
| Desempenho | Histórico e busca responsivos | Lista de exames carrega em ≤ 2 s em conexão 3G/4G média; galeria usa thumbs; lista paginada (20–50 itens). |
| Offline | Uso básico de cadastro e upload sem conexão | Fila persiste fechando o navegador; uploads com retry; indicativo claro de pendentes. |
| Compatibilidade | Android modernos (Chrome/Edge), desktop Chrome/Edge/Firefox recentes; iOS como secundário | Testes em 2 tamanhos de tela (tablet 10" e desktop); layout responsivo breakpoints 480 / 768 / 1024 / 1280. |
| Disponibilidade (MVP free) | Aceitável cold start fora do expediente | Monitoramento por uptime gratuito; documentar janela aceitável com a empresa. |
| Confiabilidade | Integridade de imagens e backup restaurável | SHA-256 por imagem; restore de teste mensal; RPO diário (perda máxima de 1 dia de dados no MVP). |
| Portabilidade | Troca de provedores por env | Sem referências hardcoded a URLs de bucket; SDK S3 única; dumps SQL compatíveis com PostgreSQL padrão. |
| Observabilidade | Logs de aplicação e erros | Erros enviados para Sentry free; logs estruturados com request id; auditoria separada de logs técnicos. |
| Internacionalização | PT-BR padrão | Textos centralizados em dicionário (F1+) para futura tradução. |
| Acessibilidade (básica) | Contraste, foco, navegação por teclado em telas principais | Contraste WCAG AA nos componentes base; rótulos em todos os campos. |
| Manutenibilidade | Código organizado, testes, type safety | TypeScript estrito; ESLint + Prettier; cobertura nos módulos críticos (auth, exames, imagens, retenção). |

---

## 5. Modelo de dados completo

### 5.1 Convenções

- Chave primária: `uuid` gerada por padrão (`gen_random_uuid()`); auditoria por tabela com `created_at`, `updated_at`; exclusão lógica com `deleted_at` quando aplicável.
- Todos os textos sensíveis com `citext` onde houver unicidade de e-mail/CPF.
- Timestamps `timestamptz`; datas de nascimento/vencimento como `date`.
- Soft delete em cadastros; imagens e exames mantêm registro histórico (não se exclui fisicamente no fluxo comum).
- Tabela de empresa (`companies`) permite futura multi-tenant; MVP com uma empresa, mas todas as tabelas de negócio levam `company_id`.

### 5.2 Tabelas e dicionário de dados

#### 5.2.1 `companies` — Empresa (tenant)

| Campo | Tipo | Null | Default | Descrição |
|---|---|---|---|---|
| id | uuid | N | gen_random_uuid() | PK |
| name | varchar(150) | N | — | Nome fantasia/razão |
| cnpj | varchar(20) | S | — | CNPJ da empresa |
| phone | varchar(20) | S | — | Telefone principal |
| email | varchar(150) | S | — | E-mail da empresa |
| address | text | S | — | Endereço completo |
| settings | jsonb | N | '{}' | Configurações por empresa (ver 5.2.15) |
| active | boolean | N | true | Ativa |
| created_at | timestamptz | N | now() | Criação |
| updated_at | timestamptz | N | now() | Última atualização |

#### 5.2.2 `users` — Usuários do sistema

| Campo | Tipo | Null | Default | Descrição |
|---|---|---|---|---|
| id | uuid | N | gen_random_uuid() | PK |
| company_id | uuid | N | references companies(id) | Empresa |
| name | varchar(150) | N | — | Nome completo |
| email | citext | N | —, unique | Login |
| password_hash | text | N | — | Hash argon2/bcrypt |
| role | user_role | N | — | `admin` / `tecnico` / `veterinario` |
| phone | varchar(20) | S | — | Telefone |
| active | boolean | N | true | Usuário ativo |
| must_change_password | boolean | N | true | Força troca no primeiro login |
| last_login_at | timestamptz | S | — | Último login |
| created_at / updated_at | timestamptz | N | now() | Auditoria interna |
| deleted_at | timestamptz | S | — | Soft delete |

#### 5.2.3 `refresh_tokens` — Sessões de refresh

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | Identificador |
| user_id | uuid FK → users | Dono da sessão |
| token_hash | text unique | Hash do refresh token (não armazenar o token original) |
| user_agent | text | Navegador/cliente |
| ip | varchar(45) | IP do login |
| expires_at | timestamptz | Expiração (ex.: 30 dias) |
| revoked_at | timestamptz | Revogação por logout/ troca de senha |
| created_at | timestamptz | Criação |

#### 5.2.4 `password_resets` — Recuperação de senha

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | Identificador |
| user_id | uuid FK → users | Usuário |
| token_hash | text unique | Hash do token enviado por e-mail |
| expires_at | timestamptz | Expiração (60 min) |
| used_at | timestamptz | Uso único |
| created_at | timestamptz | Solicitação |

#### 5.2.5 `clinics` — Clínicas parceiras

| Campo | Tipo | Null | Descrição |
|---|---|---|---|
| id | uuid PK | N | — |
| company_id | uuid FK | N | Empresa dona do registro |
| name | varchar(150) | N | Nome/fantasia |
| legal_name | varchar(150) | S | Razão social |
| cnpj | varchar(20) | S | CNPJ com validação de formato |
| phone | varchar(20) | S | Telefone |
| email | varchar(150) | S | E-mail |
| address | jsonb | S | Estrutura: logradouro, número, complemento, bairro, cidade, UF, CEP |
| responsible | varchar(150) | S | Responsável na clínica |
| notes | text | S | Observações |
| active | boolean | N default true | Ativa para novos exames |
| created_at / updated_at / deleted_at | timestamptz | — | Auditoria e soft delete |

#### 5.2.6 `veterinarians` — Veterinários

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | Identificador |
| company_id | uuid FK | Empresa |
| user_id | uuid FK → users, nullable | Conta de acesso quando o veterinário usa o sistema |
| name | varchar(150) | Nome |
| crmv | varchar(20) | CRMV com UF, único por empresa |
| specialty | varchar(100) | Especialidade |
| phone | varchar(20) | Telefone |
| email | varchar(150) | E-mail |
| active | boolean | Ativo |
| created_at / updated_at / deleted_at | timestamptz | Auditoria |

#### 5.2.7 `clinic_veterinarians` — Vínculo N–N

| Campo | Tipo | Descrição |
|---|---|---|
| clinic_id | uuid FK → clinics | Clínica |
| veterinarian_id | uuid FK → veterinarians | Veterinário |
| active | boolean | Vínculo ativo |
| created_at | timestamptz | Associação |
| PK composta: (clinic_id, veterinarian_id) | | |

#### 5.2.8 `tutors` — Tutores (clientes)

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | Identificador |
| company_id | uuid FK | Empresa |
| name | varchar(150) | Nome do tutor |
| cpf_cnpj | varchar(20) | Documento (formatado na UI) |
| phone | varchar(20) | Telefone/WhatsApp |
| email | varchar(150) | E-mail |
| address | jsonb | Endereço estruturado |
| consent_term_version | varchar(20) | Versão do termo LGPD aceito |
| consent_given_at | timestamptz | Data do consentimento |
| notes | text | Observações |
| active | boolean | Ativo |
| created_at / updated_at / deleted_at | timestamptz | Auditoria |

#### 5.2.9 `pets` — Pets

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | Identificador |
| company_id | uuid FK | Empresa |
| tutor_id | uuid FK → tutors | Tutor responsável |
| name | varchar(100) | Nome do animal |
| species | varchar(50) | Espécie (canina, felina, ...) |
| breed | varchar(80) | Raça |
| sex | varchar(20) | `macho` / `femea` / `desconhecido` |
| birth_date | date | Data de nascimento estimada/confirmada |
| estimated_age_years | numeric(4,1) | Idade estimada quando sem data |
| weight_kg | numeric(6,2) | Peso atual |
| microchip | varchar(60) | Microchip/tatuagem |
| coat | varchar(80) | Pelagem/cor |
| neutered | boolean | Castrado |
| notes | text | Observações de saúde/contraindicações (ex.: gestante) |
| active | boolean | Ativo |
| created_at / updated_at / deleted_at | timestamptz | Auditoria |

#### 5.2.10 `exams` — Exames de raio-x

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | Identificador |
| company_id | uuid FK | Empresa |
| protocol | varchar(20) unique | `RX-2026-000123`, gerado no servidor por sequência por empresa/ano |
| clinic_id | uuid FK → clinics | Clínica onde realizado |
| veterinarian_id | uuid FK → veterinarians | Solicitante/responsável pelo laudo |
| pet_id | uuid FK → pets | Animal examinado |
| technician_id | uuid FK → users | Técnico que realizou (usuário logado) |
| exam_at | timestamptz | Data/hora do exame |
| indication | text | Motivo/indicação clínica |
| body_region | varchar(100) | Região atendida (ex.: tórax, cotovelo E) |
| technical_notes | text | Notas do técnico durante a captura |
| report_findings | text | Achados descritivos do laudo |
| report_impression | text | Impressão diagnóstica/hipóteses |
| report_guidance | text | Conduta sugerida |
| status | exam_status | `agendado` / `realizado` / `laudado` / `arquivado` / `vencido` |
| report_version | integer | Versão do laudo (começa em 1) |
| reported_by | uuid FK → users nullable | Último veterinário que emitiu laudo |
| reported_at | timestamptz nullable | Data do laudo atual |
| retention_due_on | date | Data de vencimento legal (trigger/regra da aplicação) |
| legal_hold | boolean default false | Bloqueio de eliminação |
| hold_reason | text | Motivo do bloqueio |
| archived_at | timestamptz nullable | Arquivamento |
| created_by | uuid FK → users | Cadastrante |
| created_at / updated_at | timestamptz | Auditoria interna |

#### 5.2.11 `images` — Imagens dos exames

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | Identificador |
| exam_id | uuid FK → exams | Exame dono da imagem |
| original_key | text | Chave do objeto original no bucket |
| web_key | text nullable | Versão web (JPEG/PNG) |
| thumb_key | text nullable | Thumbnail |
| format | image_format | `jpeg` / `png` / `dicom` |
| mime_type | varchar(60) | MIME real validado |
| original_filename | text | Nome original enviado |
| size_bytes | bigint | Tamanho do original |
| width | integer nullable | Largura |
| height | integer nullable | Altura |
| sha256 | varchar(64) | Hash de integridade do original |
| dicom_tags | jsonb nullable | Tags extraídas do DICOM (ver 11.3) |
| body_side | varchar(20) nullable | `esquerdo` / `direito` / `ambos` / `na` |
| view_name | varchar(60) nullable | Vista/posição radiográfica |
| sort_order | integer | Ordem de exibição |
| status | image_status | `pendente_processamento` / `pronta` / `erro_processamento` |
| deleted_at | timestamptz nullable | Exclusão lógica |
| uploaded_by | uuid FK → users | Usuário que enviou |
| uploaded_at | timestamptz | Envio |

#### 5.2.12 `audit_logs` — Auditoria imutável

| Campo | Tipo | Descrição |
|---|---|---|
| id | bigserial PK | Sequencial |
| company_id | uuid FK | Empresa |
| user_id | uuid FK nullable | Ator (system para jobs) |
| action | varchar(40) | `login`, `logout`, `create`, `update`, `delete`, `view_image`, `report`, `approve_deletion`, `execute_deletion`, `export`, `config_change` |
| entity | varchar(40) | Tabela/entidade |
| entity_id | uuid nullable | Registro afetado |
| changes | jsonb | `{ before: {...}, after: {...} }` |
| ip | varchar(45) | Endereço IP |
| user_agent | text | Agente |
| created_at | timestamptz default now() | Evento |

#### 5.2.13 `destruction_records` — Certificados de eliminação

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | Identificador |
| protocol | varchar(20) unique | Protocolo do certificado (ex.: `ELIM-2026-0007`) |
| company_id | uuid FK | Empresa |
| exam_ids | uuid[] | Exames incluídos |
| file_count | integer | Quantidade de objetos |
| total_bytes | bigint | Volume eliminado/arquivado |
| approved_by | uuid FK → users | Aprovador |
| approved_at | timestamptz | Aprovação |
| executed_by | uuid FK → users | Executor (pode ser system) |
| executed_at | timestamptz | Execução |
| method | varchar(40) | `archive_cold` / `delete_after_backup` |
| notes | text | Justificativa e observações |
| certificate_key | text nullable | Objeto PDF do certificado no bucket |
| created_at | timestamptz | Registro |

#### 5.2.14 `report_templates` — Templates de laudo (F4)

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | Identificador |
| clinic_id | uuid FK nullable | Clínica específica (nulo = global) |
| title | varchar(100) | Nome do template |
| body_findings | text | Modelo de achados |
| body_impression | text | Modelo de impressão |
| active | boolean | Ativo |
| created_by / created_at | — | Auditoria |

#### 5.2.15 `settings` — Configurações globais/por empresa

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | Identificador |
| company_id | uuid FK nullable | Nulo = padrão global |
| key | varchar(60) | Chave (ex.: `retention_years`) |
| value | jsonb | Valor |
| description | text | Descrição para admin |
| updated_by | uuid FK | Última alteração |
| updated_at | timestamptz | Atualização |

Valores padrão: `retention_years: 5`, `retention_warning_days: 180`, `upload_max_dicom_mb: 25`, `upload_max_image_mb: 10`, `allowed_mime: [image/jpeg, image/png, application/dicom, image/dicom]`, `token_access_minutes: 15`, `refresh_token_days: 30`.

### 5.3 Enums (PostgreSQL `CREATE TYPE`)

- `user_role AS ENUM ('admin','tecnico','veterinario')`
- `exam_status AS ENUM ('agendado','realizado','laudado','arquivado','vencido')`
- `image_format AS ENUM ('jpeg','png','dicom')`
- `image_status AS ENUM ('pendente_processamento','pronta','erro_processamento')`

### 5.4 Diagrama de relacionamento (texto)

- `companies 1 — N users / clinics / veterinarians / tutors / exams`
- `clinics N — N veterinarians` via `clinic_veterinarians`
- `users 1 — N exams` como técnico (`technician_id`) e como emissor de laudo (`reported_by`)
- `veterinarians 1 — N exams`
- `tutors 1 — N pets`
- `pets 1 — N exams`
- `exams 1 — N images`
- `users 1 — N audit_logs`; `exams 1 — N audit_logs` (via entity/entity_id)
- `destruction_records N — N exams` via `exam_ids` (array simples no MVP; junction em evolução)

### 5.5 Índices recomendados

- `users(email)` unique; `users(company_id, active)`.
- `clinics(company_id, active)`; `clinics cnpj` para busca.
- `veterinarians(company_id, crmv)` unique; `clinic_veterinarians(clinic_id)`, `(veterinarian_id)`.
- `tutors(company_id, active)`; trigram (`pg_trgm`) em `tutors.name`, `tutors.cpf_cnpj`.
- `pets(tutor_id)`, `pets(company_id)`; trigram em `pets.name`.
- `exams(company_id, exam_at desc)`, `exams(pet_id, exam_at desc)`, `exams(clinic_id, exam_at)`, `exams(veterinarian_id)`, `exams(status)`, `exams(retention_due_on)`, `exams(protocol)` unique.
- `images(exam_id)`, `images(sha256)`.
- `audit_logs(company_id, created_at desc)`, `(entity, entity_id)`, `(user_id, created_at)`.

### 5.6 Regras automáticas (triggers / serviço)

1. `exams.retention_due_on = exam_at::date + (retention_years * interval '1 year')`; recalculado em update de `exam_at`, a menos que `legal_hold` (mantém aviso, mas não elimina).
2. Sequência de protocolo por empresa/ano: contador exclusivo (transactional `INSERT ... RETURNING` ou tabela `protocol_counters`) para evitar números duplicados sob upload simultâneo.
3. `audit_logs`: aplicação grava via serviço; banco revoga `UPDATE/DELETE` na tabela.
4. `images.status`: transita `pendente_processamento → pronta | erro_processamento`; erro gera notificação ao técnico/admin e retry manual.
5. Exame `laudado`: edições de achados/impressão incrementam `report_version` e mantêm versão anterior em `report_history` (tabela futura; MVP: auditoria completa na `audit_logs.changes`).

### 5.7 Migrations e seed

- Primeira migration cria extensões `uuid-ossp`/`pgcrypto`, `pg_trgm`, enums, tabelas, índices e constraints de FK com `ON DELETE RESTRICT`.
- Seed de desenvolvimento: 1 empresa; 1 admin; 1 técnico; 1 veterinário; 2 clínicas; 3 tutores; 5 pets; 3 exames com imagens de exemplo (geradas localmente, sem dados reais).
- Migration de produção: executada em pipeline de release (não automático em commit na main sem revisão na F1).

---

## 6. Arquitetura técnica e estrutura de código

### 6.1 Visão em camadas

```mermaid
flowchart TB
    subgraph Cliente["apps/web — PWA (React + Vite + Tailwind)"]
        Pages[Pages e Componentes]
        Stores[Estado: TanStack Query + contexto auth]
        Queue[Fila offline: IndexedDB + Background Sync]
        Viewer[Galeria + Cornerstone DICOM]
    end
    subgraph API["apps/api — Node.js + Express + TypeScript"]
        Routes[Rotas /api/v1/*]
        Middle[Middlewares: auth, rbac, error, upload, validate]
        Services[Serviços: users, exams, images, storage, dicom, mail, retention, audit]
        Repos[Repositórios/ORM: Prisma ou Drizzle]
    end
    subgraph Dados["Camada de dados"]
        PG[(PostgreSQL 16)]
        S3[(Bucket S3-compativel: MinIO/R2)]
    end
    Pages --> Stores --> Routes
    Queue --> Routes
    Routes --> Middle --> Services --> Repos --> PG
    Services --> S3
    Viewer -->|URL assinada| S3
    Cron[node-cron: retention, backups, cleanup] --> Services
```

### 6.2 Stack recomendada (versões como alvo de setup)

| Camada | Tecnologia | Versão alvo (época de setup) | Motivo |
|---|---|---|---|
| Linguagem backend | TypeScript + Node.js | Node 20 LTS, TS 5.x | Tipagem, ecossistema maduro |
| Framework HTTP | Express | 4.x (ou Fastify como alternativa) | Simplicidade e comunidade |
| ORM | Drizzle ORM | estável | SQL explícito, migrations leves; Prisma aceito como alternativa |
| Validação | Zod | 3.x | Schemas compartilhados |
| Banco | PostgreSQL | 16 | Relacional + JSONB |
| Storage | @aws-sdk/client-s3 | 3.x | Interface única MinIO/R2/Supabase |
| Imagens | Sharp | 0.33+ | Processamento JPEG/PNG |
| DICOM parser | dicom-parser | 1.x | Extração de tags no backend |
| Frontend | React | 18/19 | PWA maduro |
| Build | Vite | 5/6 | Build rápido, plugin PWA oficial |
| Estilos | Tailwind CSS | 3.x | Produção responsiva rápida |
| PWA | vite-plugin-pwa + Workbox | último estável | Manifesto + service worker |
| Offline DB | localForage / idb | estável | IndexedDB simples |
| Dados de API | TanStack Query | 5.x | Cache, retry, estados |
| Viewer DICOM | Cornerstone (cornerstone-core / cornerstone3D) | versão compatível com WebGL | Visualização no navegador |
| Testes API | Vitest + Supertest | atuais | Rápido, TS nativo |
| E2E (F3+) | Cypress | atuais | Fluxos offline e upload |
| Conteinerização | Docker + Compose | Compose v2 | Local reproducível |
| CI | GitHub Actions | — | Free para projetos pequenos |
| Erros | Sentry SDK | browser/node | Observabilidade free |
| E-mail | Resend SDK | — | Transacional free tier |

### 6.3 Estrutura de pastas detalhada

```
vetx-ray/
├─ .github/workflows/ci.yml          # lint, test, build
├─ apps/
│  ├─ api/
│  │  ├─ src/
│  │  │  ├─ main.ts                   # bootstrap Express, middlewares, rotas
│  │  │  ├─ config/env.ts             # leitura e validação de env (Zod)
│  │  │  ├─ db/                       # conexão, schema/migrations, seed
│  │  │  ├─ middleware/
│  │  │  │  ├─ authenticate.ts        # verifica Bearer, popula req.user
│  │  │  │  ├─ authorize.ts            # RBAC por rota/ação
│  │  │  │  ├─ errorHandler.ts
│  │  │  │  ├─ upload.ts               # multer + validação MIME/extensão/tamanho
│  │  │  │  └─ requestLog.ts           # request id + log estruturado
│  │  │  ├─ modules/
│  │  │  │  ├─ auth/                  # controller, service, schema, routes
│  │  │  │  ├─ users/
│  │  │  │  ├─ clinics/
│  │  │  │  ├─ veterinarians/
│  │  │  │  ├─ tutors/
│  │  │  │  ├─ pets/
│  │  │  │  ├─ exams/
│  │  │  │  ├─ images/
│  │  │  │  ├─ reports/                # laudos e templates
│  │  │  │  ├─ retention/
│  │  │  │  ├─ audit/
│  │  │  │  └─ dashboard/
│  │  │  ├─ services/
│  │  │  │  ├─ storage/s3Client.ts    # putObject, getSignedUrl, delete, list
│  │  │  │  ├─ imageProcessing.ts     # sharp: thumbs/web
│  │  │  │  ├─ dicom/parseTags.ts     # dicom-parser
│  │  │  │  ├─ mail/transporter.ts
│  │  │  │  ├─ audit/auditService.ts
│  │  │  │  └─ retention/retentionService.ts
│  │  │  ├─ jobs/                     # node-cron: retention, backups, verify
│  │  │  ├─ utils/                    # hash, protocol, pagination, errors
│  │  │  └─ types/
│  │  ├─ tests/                        # Vitest + Supertest
│  │  ├─ Dockerfile
│  │  └─ package.json
│  └─ web/
│     ├─ src/
│     │  ├─ main.tsx
│     │  ├─ app/router.tsx              # rotas privadas/públicas + guarda RBAC
│     │  ├─ layouts/                    # AppShell com sidebar/topbar
│     │  ├─ pages/
│     │  │  ├─ auth/                    # Login, ForgotPassword, ResetPassword
│     │  │  ├─ users/
│     │  │  ├─ clinics/
│     │  │  ├─ veterinarians/
│     │  │  ├─ tutors/
│     │  │  ├─ pets/
│     │  │  ├─ exams/                   # List, New, Detail, Form
│     │  │  ├─ images/                  # Galeria, Lightbox, ViewerDicom
│     │  │  ├─ reports/                 # Editor de laudo
│     │  │  ├─ retention/
│     │  │  ├─ audit/
│     │  │  ├─ dashboard/
│     │  │  └─ settings/
│     │  ├─ components/                 # Table, FormFields, Modal, Badge, EmptyState, OfflineBadge, UploadQueuePanel
│     │  ├─ hooks/                      # useAuth, useExams, useOffline, useQueue
│     │  ├─ services/apiClient.ts        # fetch wrapper com token e refresh
│     │  ├─ services/queue/             # IndexedDB: store, sync, conflict
│     │  ├─ viewers/                    # Galeria e Cornerstone wrapper
│     │  ├─ i18n/                       # dicionário PT-BR
│     │  └─ styles/
│     ├─ public/icons/                  # 192, 512, maskable, splash
│     ├─ vite.config.ts                 # PWA plugin, proxy dev
│     ├─ Dockerfile
│     └─ package.json
├─ packages/shared/
│  └─ src/
│     ├─ schemas/                       # Zod compartilhados (login, exam, image metadata)
│     ├─ types/                         # DTOs e enums
│     └─ constants/                     # papéis, status, mensagens
├─ docs/
│  ├─ architecture.md
│  ├─ data-model.md
│  ├─ api.md
│  ├─ setup.md
│  └─ decisions/                         # ADR curtos
├─ scripts/
│  ├─ backup-db.sh / .ps1
│  ├─ verify-image-hashes.ts
│  └─ seed.ts
├─ docker-compose.yml
├─ .env.example
└─ README.md
```

### 6.4 Decisões técnicas curtas (ADR)

1. **PostgreSQL em vez de MongoDB:** relações, integridade, auditoria e consultas estruturadas; JSONB cobre tags DICOM sem documento aninhado pesado.
2. **Imagens no bucket, não no banco:** tamanho, lifecycle e backups independentes; banco apenas referências e metadados.
3. **SDK S3 única (MinIO local = R2/Supabase em nuvem):** troca por env, evita lock-in de código.
4. **DICOM renderizado no cliente (Cornerstone) na F4:** evita servidor de PACS pesado; backend só extrai tags e armazena original.
5. **Fila offline em IndexedDB com envio por multipart:** prioriza confiabilidade em campo; servidor é fonte da verdade para IDs e protocolo.
6. **Processamento de imagem no backend (Sharp):** qualidade consistente e versões prontas para qualquer cliente.
7. **MVP com `node-cron` no processo da API:** fila/Redis fica para evolução quando houver volume.

---

## 7. Infraestrutura gratuita e ambientes

### 7.1 Ambientes

| Ambiente | Objetivo | Componentes | Dados |
|---|---|---|---|
| Local (`docker compose`) | Desenvolvimento diário | Postgres 16, MinIO, API, web (Vite dev) | Seed fictício |
| Homologação gratuita | Aprovação e testes de campo | API em host free, DB free tier, R2/Supabase Storage, web em static host | Dados de demonstração |
| Produção MVP | Uso real inicial | Mesmos serviços free; migração paga planejada quando cotas estourarem | Dados reais com LGPD |

### 7.2 Exemplo de `docker-compose.yml` local (referência)

```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: vet
      POSTGRES_PASSWORD: vetdev
      POSTGRES_DB: vetxray
    ports: ["5432:5432"]
    volumes: ["pgdata:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U vet"]
      interval: 5s
      timeout: 3s
      retries: 10

  minio:
    image: minio/minio:latest
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    ports: ["9000:9000", "9001:9001"]
    volumes: ["miniodata:/data"]

  minio-init:
    image: minio/mc:latest
    depends_on: [minio]
    entrypoint: >
      sh -c "mc alias set local http://minio:9000 minioadmin minioadmin;
      mc mb local/vetxray --ignore-existing;
      mc anonymous set none local/vetxray"

  api:
    build: ./apps/api
    env_file: .env
    environment:
      DATABASE_URL: postgres://vet:vetdev@postgres:5432/vetxray
      S3_ENDPOINT: http://minio:9000
      S3_ACCESS_KEY: minioadmin
      S3_SECRET_KEY: minioadmin
      S3_BUCKET: vetxray
    ports: ["3001:3001"]
    depends_on:
      postgres: { condition: service_healthy }
      minio-init: { condition: service_completed_successfully }

  web:
    build: ./apps/web
    command: npm run dev -- --host
    ports: ["5173:5173"]
    environment:
      VITE_API_BASE_URL: http://localhost:3001/api/v1
    depends_on: [api]

volumes:
  pgdata:
  miniodata:
```

### 7.3 Tabela de serviços gratuitos (verificar cotas no momento da implantação)

| Camada | Opção principal free | Alternativa free | Atenção |
|---|---|---|---|
| API Node | Render free (web service) | Koyeb free, Fly.io allowance | Render dorme por inatividade; prever ping ou aceitar cold start |
| PostgreSQL | Neon free | Supabase free (500 MB) | Supabase pausa após inatividade; Neon com autosuspend; backups da aplicação independentes |
| Storage de imagens | Cloudflare R2 free (~10 GB, egress grátis) | Supabase Storage free (~1 GB), MinIO self-hosted | DICOM pesado: priorizar frieza e compressão de preview |
| Frontend estático | Cloudflare Pages | Netlify free, Vercel free | Build do Vite; rotas SPA com fallback para `index.html` |
| E-mail transacional | Resend free (~100/dia) | Brevo free (~300/dia) | Para recuperação de senha e avisos de retenção |
| Erros/monitoramento | Sentry free | — | Amostragem; erro de upload não gera ruído excessivo |
| Uptime | UptimeRobot free (50 monitors) | — | Ping periódico se o free tier dormir |
| CI | GitHub Actions free (minutos e armazenamento gratuitos para pequeno uso) | — | Cache de dependências no workflow |
| Redis/fila (F3+) | Upstash free | — | Só se houver fila assíncrona real; MVP usa cron local |

### 7.4 Variáveis de ambiente (referência `.env.example`)

```
# App
NODE_ENV=development
API_PORT=3001
WEB_PUBLIC_URL=http://localhost:5173
API_PUBLIC_URL=http://localhost:3001

# Database
DATABASE_URL=postgres://vet:vetdev@postgres:5432/vetxray

# Auth
JWT_ACCESS_SECRET=trocar-em-producao
JWT_ACCESS_TTL_MIN=15
JWT_REFRESH_TTL_DAYS=30
BCRYPT_ROUNDS=12

# Storage S3
S3_ENDPOINT=http://minio:9000
S3_REGION=us-east-1
S3_ACCESS_KEY=minioadmin
S3_SECRET_KEY=minioadmin
S3_BUCKET=vetxray
S3_FORCE_PATH_STYLE=true
S3_SIGNED_URL_TTL_MIN=15

# Uploads
UPLOAD_DICOM_MAX_MB=25
UPLOAD_IMAGE_MAX_MB=10
UPLOAD_ALLOWED_MIME=image/jpeg,image/png,application/dicom,image/dicom

# Retenção
RETENTION_YEARS=5
RETENTION_WARNING_DAYS=180

# E-mail
MAIL_PROVIDER=resend
MAIL_FROM_NAME=Radiologia Vet
MAIL_FROM=no-reply@exemplo.com.br
RESEND_API_KEY=

# Observabilidade
SENTRY_DSN_API=
SENTRY_DSN_WEB=

# Frontend (Vite)
VITE_API_BASE_URL=http://localhost:3001/api/v1
VITE_SENTRY_DSN=
```

### 7.5 Pipeline CI/CD (F1 em diante)

1. Trigger: push em `main` e pull requests.
2. Jobs: `lint` (ESLint + Prettier check), `typecheck`, `test` (Vitest/Supertest), `build` (web + api).
3. Release homologação: deploy automático da API no host free; deploy do web no static host; migrations em passo explícito.
4. Produção MVP: deploy manual/protegido na F2; mesma pipeline; secrets armazenados no GitHub, nunca no código.
5. Segurança: scan de segredos (ex.: gitleiras em ação gratuita ou grep de nomes de variáveis); checagem de dependências (`npm audit` leve) sem bloqueio automático de patches menores.

### 7.6 Convenção de objetos no bucket

```
originals/exams/<examId>/<imageId>.<ext>
web/exams/<examId>/<imageId>.jpg
thumbs/exams/<examId>/<imageId>.jpg
archive/cold/exams/<examId>/manifest.json
archive/cold/exams/<examId>/<imageId>-compact.jpg (ou .zip de originais)
backups/db/YYYY/MM/DD/<dump>.dump.enc
backups/images/manifest-<data>.csv
certificates/<destructionRecordId>.pdf
```

Bucket privado; acesso somente por URL assinada gerada pela API; CORS do bucket permite origem do PWA para carregamento das imagens no viewer.

---

## 8. Segurança, autenticação e LGPD

### 8.1 Fluxo de autenticação

1. `POST /auth/login` valiga credenciais → retorna `{ accessToken, user }`; refresh token gerado e armazenado em `refresh_tokens` com hash.
2. Access token JWT (15 min) enviado em `Authorization: Bearer`; refresh (30 dias) armazenado no cliente seguro (httpOnly cookie quando o frontend e a API forem mesmo domínio; caso contrário, armazenamento em memória com persistência criptografada local, documentando a trade-off no ADR).
3. `POST /auth/refresh` valida hash, expiração e revogação; emite novo par (rotatividade); token antigo revogado.
4. Logout revoga o token da sessão; troca de senha revoga todos os tokens.
5. Middleware `authenticate` rejeita requests sem token válido com `401`; `authorize` compara `role` e escopo (clínica do usuário) retornando `403`.

### 8.2 Matriz de permissões por rota (resumo)

| Recurso / ação | admin | tecnico | veterinario |
|---|---|---|---|
| Listar/cadastrar usuários | total | — | — |
| Listar/cadastrar clínicas e vínculos | total | leitura | leitura (sua clínica) |
| Cadastrar/editar tutores e pets | total | criar/editar | leitura |
| Criar exame e fazer upload | total | total | — |
| Editar exame antes do laudo | total | total (próprios da área) | — |
| Visualizar exames e imagens | total | clínicas atendidas | clínicas vinculadas |
| Emitir/editar laudo | visualizar | — | total (vinculadas) |
| Fila de retenção e eliminação | total | solicitar | — |
| Auditoria e configurações | total | — | — |
| Exportar prontuário | total | solicitar | solicitar (sua clínica) |

Regra de escopo: veterinário só consulta exames de `clinic_veterinarians` onde `active = true`; técnico recebe lista das clínicas que ele marca como atendidas (tabela de vínculo futuro `user_clinics`, MVP: todas as clínicas ativas para técnico, ajustável em F2).

### 8.3 Upload seguro

- Validação de MIME por assinatura de bytes (biblioteca `file-type`), não apenas extensão.
- Limite de tamanho por tipo; rejeição `413`/`400` com mensagem traduzida.
- Nome do objeto gerado por UUID; nome original mantido apenas em metadados (evita path traversal e nomes especiais).
- Varredura futura de malware quando houver orçamento; no MVP, restrição de MIME e tamanho.
- Imagens removidas logicamente; objeto mantido até a rotina de eliminação aprovada (trilha legal).

### 8.4 Headers e hardening

- `Helmet` (CSP com origens permitidas para API, R2 e Sentry); `HSTS` em produção; `X-Content-Type-Options`; `Referrer-Policy`; `frame-ancestors 'none'`.
- CORS explícito com origem do PWA; métodos e headers permitidos.
- Rate limit por IP e por rota sensível (login, forgot-password).
- Senhas: argon2id (preferencial) ou bcrypt com custo adaptado; nunca logar senhas ou tokens.
- Idempotência básica em uploads (`Idempotency-Key` opcional no header do cliente) para evitar duplicidade em retry offline.

### 8.5 LGPD (checklist de implementação)

1. Coleta: apenas campos necessários; campos opcionais marcados.
2. Consentimento: versão do termo e data por tutor; tela de política de privacidade acessível no login e no rodapé.
3. Finalidade documentada em política interna (F5): guarda de prontuário radiológico e contato do serviço.
4. Acesso: mínimo necessário por papel; logs de visualização de imagem.
5. Retenção: dados cadastrais seguem regra própria; imagens respeitam a retenção legal (legal hold).
6. Direitos do titular (F5+): formulário de solicitação, registro de resposta, exportação do tutor; exclusão de dados cadastrais não elimina imagem protegida por retenção (documentar no termo).
7. Segurança: dados em trânsito TLS; bucket privado; segredos rotacionáveis; sem exposição de CPF em logs (log com máscara).
8. Terceiros: relação de subprocessadores (hosts de nuvem, e-mail) com cláusula de tratamento (F5 documental).

### 8.6 Auditoria (detalhe de eventos)

- `login` sucesso/falha, `logout`, `password_change`, `password_reset_request`.
- `create/update/delete` em usuários, clínicas, vets, tutores, pets, exames, laudos, templates, configurações.
- `view_image` (visualização de imagem), `upload_image`, `delete_image`.
- `report_save` e `report_version_bump`.
- `hold_create`, `approve_deletion`, `execute_deletion`, `export_pdf`, `export_audit_csv`.
- Payload `changes` preserva valores anteriores sensíveis com máscara (CPF/telefone parciais).

---

## 9. Especificação da API

### 9.1 Convenções

- Base: `/api/v1`; JSON; charset UTF-8.
- Autenticação: `Authorization: Bearer <accessToken>`.
- Erros: `{ "error": { "code": "STRING_CODE", "message": "Mensagem amigável", "details": { ... } } }`.
- Status: `200` OK, `201` criado, `204` sem corpo, `400` validação, `401` não autenticado, `403` sem permissão, `404` não existe, `409` conflito (protocolo/unique), `413` arquivo grande, `422` semântica, `429` rate limit, `500` erro interno.
- Paginação: query `page` (1), `page_size` (20, máx. 100); resposta `{ data, page, page_size, total }`.
- Ordenação: `sort=-exam_at,protocol`; filtros documentados por rota.
- Timestamps ISO-8601 com timezone; datas `YYYY-MM-DD`.

### 9.2 Endpoints por módulo (resumo executivo)

#### Auth

| Método | Path | Papel | Descrição |
|---|---|---|---|
| POST | `/auth/login` | público | Login; retorna access + refresh |
| POST | `/auth/refresh` | público (refresh) | Rotatividade de tokens |
| POST | `/auth/logout` | autenticado | Revoga sessão atual |
| POST | `/auth/password/forgot` | público | Envia e-mail de recuperação |
| POST | `/auth/password/reset` | público (token) | Define nova senha |
| GET | `/me` | autenticado | Perfil do usuário |
| PATCH | `/me` | autenticado | Atualiza dados básicos |
| POST | `/me/password` | autenticado | Troca de senha |

#### Users (admin)

| Método | Path | Descrição |
|---|---|---|
| GET | `/users` | Lista com filtro papel/ativo |
| POST | `/users` | Cria com credenciais temporárias |
| GET | `/users/:id` | Detalhe |
| PATCH | `/users/:id` | Edita perfil/papel/ativo |
| POST | `/users/:id/reset-password` | Admin gera redefinição |
| DELETE | `/users/:id` | Soft delete |

#### Clinics

| Método | Path | Descrição |
|---|---|---|
| GET/POST | `/clinics` | Lista/cria |
| GET/PATCH/DELETE | `/clinics/:id` | Detalhe/edição/inativação |
| GET | `/clinics/:id/vets` | Veterinários vinculados |
| POST | `/clinics/:id/vets/:vetId` | Vincular |
| DELETE | `/clinics/:id/vets/:vetId` | Desvincular |

#### Veterinarians

| Método | Path | Descrição |
|---|---|---|
| GET/POST | `/vets` | Lista/cria |
| GET/PATCH/DELETE | `/vets/:id` | Detalhe/edição/inativação |

#### Tutors

| Método | Path | Descrição |
|---|---|---|
| GET/POST | `/tutors` | Busca com nome/CPF/telefone; cria |
| GET/PATCH/DELETE | `/tutors/:id` | Detalhe/edição/inativação |
| GET | `/tutors/:id/pets` | Pets do tutor |
| POST | `/tutors/:id/consent` | Registra versão/hora do termo |

#### Pets

| Método | Path | Descrição |
|---|---|---|
| POST | `/tutors/:tutorId/pets` | Cria pet no tutor |
| GET/PATCH/DELETE | `/pets/:id` | Detalhe/edição/inativação |
| GET | `/pets/:id/exams` | Timeline do pet |

#### Exams

| Método | Path | Papel | Descrição |
|---|---|---|---|
| GET | `/exams` | autorizado | Filtros e paginação |
| POST | `/exams` | admin/tecnico | Cria exame (status `realizado`/`agendado`) |
| GET | `/exams/:id` | autorizado | Detalhe com vínculos e laudo |
| PATCH | `/exams/:id` | conforme papel | Dados básicos; transição de status |
| GET | `/exams/:id/images` | autorizado | Lista imagens com metadados |
| POST | `/exams/:id/images` | admin/tecnico | Upload multipart (1+ arquivos) |
| POST | `/exams/:id/report` | veterinario/admin | Salva laudo (nova versão) |
| POST | `/exams/:id/hold` | admin | `legal_hold` com motivo |
| DELETE | `/exams/:id/hold` | admin | Remove bloqueio |
| GET | `/exams/export/pdf` | admin/veterinario (escopo) | Exportação (F4) |

#### Images

| Método | Path | Descrição |
|---|---|---|
| GET | `/images/:id/url?size=thumb\|web\|original` | URL assinada temporária |
| PATCH | `/images/:id` | Lado, vista, ordem |
| DELETE | `/images/:id` | Soft delete com motivo e auditoria |
| GET | `/images/:id/dicom-metadata` | Tags extraídas (F4) |

#### Retention (admin)

| Método | Path | Descrição |
|---|---|---|
| GET | `/retention/queue?window_days=` | Próximos vencimentos |
| POST | `/retention/approvals` | Seleciona exames e aprova eliminação/arquivamento |
| POST | `/retention/executions/:approvalId` | Executa após conferência de backup |
| GET | `/retention/destructions` | Lista certificados |
| GET | `/retention/destructions/:id/certificate` | URL do PDF (F5) |

#### Audit, Dashboard, Settings

| Método | Path | Descrição |
|---|---|---|
| GET | `/audit?user=&action=&entity=&from=&to=` | Lista eventos |
| GET | `/audit/export.csv` | Exportação (F5) |
| GET | `/dashboard/summary` | Contadores e storage |
| GET | `/dashboard/projection` | Projeção de retenção e capacidade |
| GET/PATCH | `/settings` | Consulta/atualização de configurações (admin) |

### 9.3 Exemplos de payload (essenciais)

`POST /exams`

```json
{
  "clinicId": "uuid",
  "veterinarianId": "uuid",
  "petId": "uuid",
  "examAt": "2026-12-09T10:30:00-03:00",
  "indication": "Avaliação de tórax após queda",
  "bodyRegion": "Tórax - lateral",
  "technicalNotes": "Paciente contido; sem movimentação durante exposição",
  "status": "realizado"
}
```

`POST /exams/:id/images` (multipart)

- Campo `files`: múltiplos arquivos.
- Campos de metadados: `bodySide`, `viewName`, `sortOrder` por arquivo (repetidos ou JSON em `meta`).
- Resposta: lista de `{ id, status, format, sizeBytes, sha256, processed: boolean }`.

`POST /exams/:id/report`

```json
{
  "findings": "...",
  "impression": "...",
  "guidance": "..."
}
```

---

## 10. Frontend PWA: telas, componentes e offline

### 10.1 Navegação principal

- Barra superior: logotipo, perfil, estado de conexão/offline, botão de fila pendente.
- Sidebar (collapse em tablet): Início (dashboard), Exames, Novo Exame, Tutores, Pets, Clínicas, Veterinários, (admin) Retenção, Auditoria, Configurações.
- Rotas públicas: `/login`, `/recuperar-senha`, `/redefinir-senha`.
- Rotas privadas com guarda: redireciona para login; papel insuficiente exibe página 403.

### 10.2 Telas por fase

**F1 — Fundação**

1. `/login` — e-mail, senha, lembrar não persistir tokens longos, botão acessível, link "esqueci senha".
2. `/recuperar-senha` e `/redefinir-senha`.
3. `/perfil` — dados e troca de senha.
4. `/clinicas` — lista com busca, status, botão nova; formulário em modal/drawer; aba de veterinários vinculados.
5. `/veterinarios` — lista, formulário, vínculos visíveis.
6. `/tutores` — lista com busca avançada; formulário; aba de pets.
7. `/pets` (e `/tutores/:id/pets`) — ficha e formulário.
8. `/usuarios` (admin) — CRUD de usuários e papel.

**F2 — Exames e imagens**

9. `/exames` — lista com filtros (período, clínica, status, busca), paginação, card/linha com protocolo, pet, tutor, data, status.
10. `/exames/novo` — etapas: (1) vínculos e data; (2) motivo; (3) imagens; rascunho salvo localmente.
11. `/exames/:id` — abas: Resumo, Imagens, Laudo, Histórico/eventos; ações por status.
12. `/pets/:id` — ficha com timeline do exame.
13. Galeria de imagens com lightbox e botão de metadados.

**F3 — Offline**

14. Painel `Fila de envios` com status por arquivo, tentativas, retry e cancelar; badge global de pendentes.
15. Experiência de navegação offline: páginas de listagem servidas por cache quando sem rede; formulários de cadastro com rascunho local.
16. Tela de instalação do PWA (instruções por navegador/Android).

**F4 — DICOM e laudo**

17. Viewer DICOM: ferramentas zoom, pan, window/level, invert, reset, série em ordem, painel de tags.
18. Editor de laudo com templates, campos estruturados, visualização prévia do PDF, controle de versão.
19. Exportação de prontuário do pet.

**F5 — Operação**

20. `/retencao` — fila de vencimentos, ações hold/aprovar, resumo de bytes.
21. `/auditoria` — filtros e tabela; exportação.
22. `/configuracoes` — parâmetros de retenção e upload; dados da empresa.
23. `/dashboard` — contadores, imagens/mês, projeção, alertas de capacidade.

**F6 — Opcional**

24. Portal do tutor (link temporário), agendamentos, financeiro, PACS SCP.

### 10.3 Componentes reutilizáveis

- `DataTable` (ordenar, paginar, filtrar, vazio, carregando).
- `FormField` (texto, select, date, textarea, telefone/CPF com máscaras).
- `Modal` / `Drawer` (formulários em tablet).
- `StatusBadge` por `exam_status`; `RoleBadge`.
- `UploadDropzone` (arrastar, progresso, erro por arquivo, validações locais).
- `ImageGallery` + `Lightbox`.
- `OfflineBadge` e `QueuePanel`.
- `EmptyState`, `ErrorState`, `PermissionDenied`.
- `SignedImage` (carrega URL assinada com refresh ao expirar).

### 10.4 Modo offline e fila de sincronização

**Armazenamento local (IndexedDB, duas stores)**

1. `exam_drafts`: `{ localId, payload, tutorDraft?, petDraft?, files: [...], status, createdAt, updatedAt }`.
2. `upload_queue`: `{ id, examLocalId, fileBlob, name, mime, size, checksums, status: queued|uploading|done|error, attempts, lastError, lastAttemptAt, order, meta: { bodySide, viewName } }`.

**Regras**

- Técnico clica "Salvar exame" sem rede: rascunho e arquivos enfileirados; badge com contador.
- Ao detectar `online`, service worker dispara processamento em ordem (FIFO por data); upload multipart com `Idempotency-Key`; sucesso remove da fila e atualiza rascunho com `examId` e protocolo retornado.
- Erro de arquivo: retry com backoff (1 min, 5 min, 15 min, manual); `erro` exibe motivo (MIME inválido, tamanho, 401 → força relogio).
- Conflito de cadastro local: se tutor/pet foram criados offline, o payload envia os dados completos; servidor retorna IDs; rascunho vinculado. Não há edição simultânea colaborativa no MVP; última gravação online vence, com auditoria.
- Quota de armazenamento: alertar o usuário quando `navigator.storage.estimate()` indicar uso elevado; nunca apagar arquivos `done` automaticamente antes de confirmação visual (mantém até o sincronizado aparecer no histórico).

### 10.5 Manifesto e service worker

- Manifesto: `name`, `short_name`, `description`, `start_url`, `scope`, `display: standalone`, `theme_color` e `background_color`, ícones 192/512/maskable, atalhos (Novo Exame, Fila).
- Estratégias de cache:
  - App shell (HTML/CSS/JS/ícones): precache + cache-first com rev do build.
  - Requisições GET de listas de apoio (clínicas, vets): stale-while-revalidate com TTL curto.
  - Imagens estáticas thumb: cache-first com expiração (nunca cachear originais DICOM localmente por padrão).
  - POST/PUT/DELETE: nunca cacheados; fila apenas para upload de exame/imagem.
- Atualização de app: `vite-plugin-pwa` prompt de nova versão; usuário confirma recarregamento.
- Permissões: notificações locais opcionais para conclusão de sincronização (não há push free confiável no MVP; F6 avalia push).

---

## 11. Pipeline de imagens e tratamento DICOM

### 11.1 Upload JPEG/PNG (backend)

1. `multer` armazena temporariamente em disco/memória com limite; middleware valida MIME por bytes e tamanho.
2. Para cada arquivo:
   - Calcula SHA-256 do original.
   - Sharp: `thumb` (cover 320px, JPEG q70, `mozjpeg`); `web` (max 1600px, manter proporção, JPEG q82, sem-upscale).
   - Preserva orientação EXIF (autorotate antes do resize).
3. Upload ao bucket: original (preservado), `web_key`, `thumb_key`.
4. Registro em `images` com status `pronta`; erros de processamento: status `erro_processamento`, mensagem e retry.
5. Auditoria `upload_image` com exame, arquivo e tamanho.

### 11.2 Upload DICOM

1. Aceite de `.dcm`; tamanho máximo padrão 25 MB (configurável); validação mínima de cabeçalho DICOM ("DICM" no offset 12).
2. Original armazenado intacto (sem conversão): `originals/exams/...`.
3. Extração de tags com `dicom-parser`; versão de preview JPEG gerada somente quando houver suporte no ecossistema local; no MVP, a visualização usa Cornerstone direto no arquivo original assinado.
4. Tags persistidas em `images.dicom_tags`.
5. Metadados exibidos em painel; download do original permitido para admin/veterinário com permissão.

### 11.3 Tags DICOM extraídas (campo a campo)

| Tag (nome lógico) | Descrição |
|---|---|
| studyInstanceUID / seriesInstanceUID / sopInstanceUID | Identificadores |
| studyDate / studyTime | Data e hora do estudo |
| modality | Modalidade (ex.: CR, DX, RF) |
| manufacturer / manufacturerModelName | Equipamento |
| kvp / exposureTime / xRayTubeCurrent | Parâmetros técnicos |
| bodyPartExamined / laterality / viewPosition | Região, lado, vista |
| patientName (como identificação local do animal, se presente) | Nome no arquivo do equipamento |
| patientSpecies / breed (extensionais, quando existirem) | Espécie/raça no DICOM |
| imageComments | Comentários |

Regra de privacidade: tags de identificação humana do equipamento (se houver técnico humano) são armazenadas como metadados técnicos; não exibidas publicamente; exportação exige permissão.

### 11.4 Viewer DICOM (F4)

- Biblioteca: Cornerstone (WebGL); carregador de WADO-URI/URL para objetos assinados.
- Ferramentas: pan, zoom, window/level (presets), inversão de cinemático? (negativo), reset, grid, medida futura; navegação por setas entre imagens do exame.
- Persistência: preferências de janela por usuário não obrigatórias no MVP.
- Fallback: se o navegador/WebGL não suportar, exibir preview JPEG quando disponível e mensagem de incompatibilidade.

### 11.5 Política de objetos e capacidade

- Lifecycle recomendado no bucket (quando em provedor compatível): nenhuma exclusão automática; versões habilitadas por período inicial; relatório mensal de uso.
- Estimativa de crescimento (planejamento): 260 imagens/mês; cenário JPEG pesado ~1 GB/mês; cenário DICOM ~3–5 GB/mês. O dashboard F5 projeta 5 anos e emite aviso antes de atingir 80% da cota free.
- Compactação: thumbs/web reduzem tráfego; originais DICOM não são recompactados com perda (integridade legal).

---

## 12. Retenção legal, arquivamento e backups

### 12.1 Regras de retenção

- Prazo padrão: `retention_years = 5` contado da data do exame (`exam_at`).
- `retention_due_on = exam_at::date + interval (retention_years years)`.
- Aviso: exames com vencimento em ≤ `retention_warning_days` (180) aparecem na fila.
- `legal_hold = true`: não entra em execução de eliminação; motivo registrado; exibição na fila com selo.
- Exames vencidos sem aprovação permanecem com status `vencido`, acessíveis, e o dashboard sinaliza pendência administrativa (não se exclui automaticamente).

### 12.2 Rotina automática (cron)

- Mensal, dia 1, 03:00 (fuso do servidor; configurável):
  1. Atualiza `status = vencido` para exames vencidos sem hold (apenas sinalização).
  2. Gera lista de avisos por e-mail aos admins com contagem e link da fila.
  3. Verifica imagens com `erro_processamento` e reenfileira retry (até 3 tentativas; alerta após).
  4. Atualiza contadores de uso do bucket no dashboard.
- Diário (02:30): backup do banco (ver 12.5).
- Semanal: verificação de checksums de uma amostra (10%) dos arquivos mais recentes; relatório.

### 12.3 Workflow de eliminação

1. Admin abre `/retencao`; filtra por clínica/intervalo; revisa exames, imagens e bytes.
2. Ação **Suspender (hold)** com motivo; ou **Aprovar eliminação** com justificativa e confirmação em duas etapas.
3. Sistema exige conferência: último backup do banco recente e manifesto de arquivo frio gerado para os exames escolhidos.
4. Execução: para cada exame elegível:
   - Gera manifesto compactado (CSV/JSON com metadados, tags e checksums).
   - Move originais para `archive/cold/...` (ou remove após cópia, conforme política aprovada).
   - Atualiza status e grava `destruction_records`; arquivos de `images` mantêm registro lógico com referência do certificado.
5. Certificado PDF: protocolo, período, exames, arquivos, bytes, responsáveis, data e hash do documento.
6. Tudo é registrado em `audit_logs`; nenhuma exclusão ocorre por job automático sem aprovação humana.

### 12.4 Arquivo frio

- Estrutura: manifesto por exame + imagens compactadas de visualização (JPEG alta resolução) + DICOM original em camada fria quando aceito.
- Consulta: exames antigos abrem com thumbs; original DICOM sob demanda via requisição de restauração (F5+; MVP: move para prefixo frio dentro do mesmo bucket com relatório de listagem).
- Decisão jurídica prévia necessária: o que constitui guarda válida (original DICOM vs formato comprimido com metadados); a arquitetura suporta ambos.

### 12.5 Backups do banco

- Frequência: dump diário (`pg_dump -Fc`), compactado e criptografado com senha/chave gerenciada no ambiente.
- Destino: bucket em prefixo `backups/db/YYYY/MM/DD/`; retenção: 7 diários, 4 semanais, 12 mensais (enquanto houver cota; ajustar na migração paga).
- Restore de teste: mensal, em banco de staging local/homologação, com checklist documentado (estrutura, contagens, exame de exemplo, imagens referenciadas).
- Imagens: não se duplicam em backup local; versão do bucket + manifesto de checksums; policy de replicação em produção paga.
- RPO objetivo MVP: 24 h; RTO: restaurar dump em menos de 2 h com documentação de comando.

### 12.6 Integridade

- SHA-256 no upload; tabela com hash e tamanho; verificação periódica amostral; inconsistência bloqueia exclusão e emite alerta.
- Checksums do certificado de eliminação incluem hashes dos objetos removidos.

---

## 13. Fases detalhadas

> Estimativa em pessoas-semanas (p.s.) para desenvolvimento dedicado; faixa conservadora para uma pessoa com conhecimento de stack. Tarefas com ID podem virar issues diretamente.

### Fase 0 — Preparação, requisitos e homologação básica

**Objetivo:** fechar escopo, ambiente local e decisões jurídicas/tecnológicas antes do código de negócio.

**Pré-requisitos:** acesso ao repositório, Node 20, Docker, conta gratuita dos provedores escolhidos (F1 usa).

**Tarefas**

| ID | Tarefa | Est. |
|---|---|---|
| F0-T01 | Criar repositório (gitignore, branch main, convencional commits, lint base) | 0,2 p.s. |
| F0-T02 | Documentar requisitos deste Markdown e validar com a parte interessada (checklist de pendências da Seção 16) | 0,3 p.s. |
| F0-T03 | Mapear equipamentos: marca/modelo, formatos exportados (JPEG/PDF/DICOM), tamanhos médios, forma de transferência (pen drive, e-mail, rede) | 0,3 p.s. |
| F0-T04 | Consulta normativa/jurídica: prazo de guarda aplicável (CFMV/contrato), formato aceito, responsabilidade da empresa de radiologia, termo com clínicas e LGPD | 0,4 p.s. |
| F0-T05 | Esboçar wireframes baixos das telas F1/F2 (Figma gratuita ou papel) e validar fluxo do técnico | 0,4 p.s. |
| F0-T06 | Montar Compose local (Postgres + MinIO) e README de setup | 0,3 p.s. |
| F0-T07 | Definir nomes de ambiente, esquema de branches e convenção de commits/PR | 0,1 p.s. |

**Entregáveis:** repositório com README, doc de requisitos aprovado, lista de equipamentos, parecer jurídico anotado (ou perguntas formais), wireframes, Compose subindo localmente.

**Critérios de saída (aceite)**

- `docker compose up` sobe Postgres e MinIO sem erros na máquina de outro desenvolvedor.
- Lista de pendências da Seção 16 tem responsável e prazo.
- Fluxo "novo exame" desenhado do ponto de vista do técnico (passos anotados).

**Riscos da fase:** parecer jurídico atrasa; mitigação: sistema fica com prazo configurável enquanto a validação avança.

### Fase 1 — Fundação, autenticação e cadastros

**Objetivo:** base autenticada e CRUD dos cadastros mestres com RBAC.

**Tarefas (grupo API)**

| ID | Tarefa |
|---|---|
| F1-T01 | Monorepo (pnpm workspaces), `apps/api`, `apps/web`, `packages/shared`, ESLint/Prettier/TS strict |
| F1-T02 | Config de env validada (Zod) e health check `GET /health` |
| F1-T03 | Setup ORM + migrations iniciais (companies, users, refresh_tokens, password_resets, enums) |
| F1-T04 | Serviço de hash de senha; módulo auth: login, refresh, logout, forgot, reset, perfil |
| F1-T05 | Middlewares `authenticate` e `authorize`; tratamento de erros; paginação utilitária |
| F1-T06 | Módulos e rotas: users (admin), clinics, vets, clinic_veterinarians, tutors, pets |
| F1-T07 | Schemas Zod de entrada; testes de API (Vitest+Supertest) para auth e regras de papel |
| F1-T08 | Serviço de auditoria básica nos eventos de criação/edição dos cadastros |

**Tarefas (grupo Web)**

| ID | Tarefa |
|---|---|
| F1-T09 | Estrutura Vite + Tailwind + roteiro privado/público; layout AppShell; guarda por papel |
| F1-T10 | Tela de login, recuperação e troca de senha; client de API com interceptor de refresh |
| F1-T11 | Páginas de listas/formulários de clínicas, veterinários, tutores, pets e usuários (admin) |
| F1-T12 | Máscaras (CPF/CNPJ, telefone), validação com Zod compartilhado, estados de erro/vazio/carregando |
| F1-T13 | Deploy free: API no host, web no static host; variáveis e CORS configurados |
| F1-T14 | CI: lint, typecheck, test, build; seed de desenvolvimento |

**Critérios de aceite (Dado/Quando/Então)**

1. Dado um admin, quando cria um técnico e define papel, então o técnico loga e vê apenas menus permitidos.
2. Dado um veterinário, quando acessa `/users`, então recebe 403 e a UI mostra "sem permissão".
3. Dado tutor sem pets, quando cadastra um pet, então o tutor passa a listar o pet na aba própria.
4. Dado credencial inválida cinco vezes seguidas, então há bloqueio temporário e evento de auditoria de falha de login.
5. Dado refresh token revogado, quando usado, então a resposta é 401 e o cliente exige relogin.

**Tabelas/rotas novas:** Seção 5.2.1–5.2.9; rotas de auth/users/clinics/vets/tutors/pets.

**Casos de teste de API:** senha errada, e-mail inexistente, criação com CPF inválido, edição por papel não autorizado, soft delete de usuário mantém histórico.

**Saída da fase:** cadastros completos, autenticação funcional em homologação free, CI verde, README com setup local.

**Estimativa:** 2–3 p.s.

### Fase 2 — Exames, upload JPEG/PNG e histórico

**Objetivo:** fluxo principal de trabalho: exame vinculado, imagens com processamento, timeline e busca.

**Tarefas API**

| ID | Tarefa |
|---|---|
| F2-T01 | Migration `exams`, `images`, `audit_logs`; tabela de sequência de protocolo |
| F2-T02 | Serviço de protocolo sequencial por empresa/ano; trigger/serviço de `retention_due_on` |
| F2-T03 | Upload com multer, validação MIME por bytes, tamanho por tipo, idempotência por header |
| F2-T04 | Integração S3 (MinIO local): put de original/web/thumb; geração com Sharp; SHA-256 |
| F2-T05 | Rotas de exames (CRUD/consulta com filtros), imagens (lista/url assinada/metadados/edição de lado/vista) |
| F2-T06 | Serviço de auditoria de upload e visualização de imagem; endpoint de timeline do pet |
| F2-T07 | Testes de upload (tipo inválido, acima do limite, sucesso com processamento) e de filtro da lista |

**Tarefas Web**

| ID | Tarefa |
|---|---|
| F2-T08 | Lista de exames com filtros e paginação; detalhe com abas básicas |
| F2-T09 | Formulário novo exame com seleção de clínica/vet/tutor/pet (busca com criação rápida de tutor/pet) |
| F2-T10 | `UploadDropzone` com progresso, validações locais, múltiplos arquivos e ordenação |
| F2-T11 | Galeria com thumbs e lightbox; carregamento por URL assinada |
| F2-T12 | Ficha do pet com timeline; busca global por protocolo/nome/CPF |
| F2-T13 | Tratamento offline básico da lista cacheada (leitura) sem escrita ainda |

**Critérios de aceite**

1. Dado exame criado, quando o tutor/pet/clínica/vet estão corretos, então o protocolo aparece no formato `RX-YYYY-#####` e é único.
2. Dado um JPEG de 3 MB, quando enviado, então em poucos segundos existem thumb e web acessíveis e o SHA-256 está registrado.
3. Dado arquivo `.exe` ou extensão falsificada, então o upload é rejeitado com mensagem clara e nenhum objeto é gravado.
4. Dado o pet com 3 exames, quando sua ficha é aberta, então a timeline mostra data, status e contagem de imagens em ordem decrescente.
5. Dado filtro por clínica e mês, então a lista retorna apenas exames do escopo do usuário.

**Saída da fase:** uso real possível para rotina com JPEG/PNG; imagens e histórico funcionais; storage MinIO local e homologação no R2/Supabase.

**Estimativa:** 2–3 p.s.

### Fase 3 — PWA offline em campo

**Objetivo:** técnico consegue registrar exames e anexar imagens sem conexão; sincronização confiável.

**Tarefas**

| ID | Tarefa |
|---|---|
| F3-T01 | Manifesto PWA, ícones, `vite-plugin-pwa`, estratégias de cache do app shell |
| F3-T02 | Store IndexedDB `exam_drafts` e `upload_queue`; hooks de fila e estados |
| F3-T03 | Envio multipart offline com `Idempotency-Key`, backoff e retry manual; painel de pendentes |
| F3-T04 | Criação local de tutor/pet no rascunho e resolução de IDs no retorno do servidor |
| F3-T05 | Compactação local opcional de JPEG antes do envio (qualidade controlada) e verificação de quota |
| F3-T06 | Detectar online/offline, badge global, notificação local de conclusão/falha |
| F3-T07 | E2E (Cypress ou manual estruturado) com emulação offline; fluxo de três exames e 15 imagens |
| F3-T08 | Ajustes de layout para tablet (10") e navegação por toque; tela de instrução de instalação |

**Critérios de aceite**

1. Dado Wi-Fi desligado, quando o técnico cria exame e anexa 5 imagens, então tudo permanece na fila ao fechar e reabrir o navegador.
2. Dado conexão restaurada, quando o sincronização executa, então não há duplicatas de exame nem de imagem; cada item recebe ID e protocolo.
3. Dado arquivo que falha (tamanho), então o item fica em erro com motivo e os demais seguem o envio.
4. Dado app instalado no Android, quando aberto, então funciona em tela cheia sem barra de navegador.

**Saída da fase:** PWA instalável e offline-first para o fluxo principal; relatório de teste de campo em uma clínica.

**Estimativa:** 1–2 p.s.

### Fase 4 — DICOM, laudo e exportação

**Objetivo:** suportar `.dcm` e formalizar laudos com versão e assinatura simples.

**Tarefas**

| ID | Tarefa |
|---|---|
| F4-T01 | Validação mínima de cabeçalho DICOM e aceite de `.dcm` no upload |
| F4-T02 | Parser de tags com `dicom-parser`; modelo `images.dicom_tags`; painel de metadados |
| F4-T03 | Integração Cornerstone: carregamento por URL assinada, ferramentas pan/zoom/window-level/inverter/reset e navegação |
| F4-T04 | Editor de laudo: achados, impressão, conduta; salvamento por versão; status `laudado` |
| F4-T05 | Templates de laudo por clínica/global; seleção e pré-preenchimento |
| F4-T06 | Assinatura simples: hash do conteúdo + usuário + data/hora; bloqueio de edição posterior sem nova versão |
| F4-T07 | Exportação PDF do prontuário do pet (cabeçalho, imagens selecionadas, laudos) com geração no servidor |
| F4-T08 | Homologação com pelo menos um arquivo real do equipamento das clínicas (matriz de casos por fabricante) |
| F4-T09 | Testes: abrir DICOM de 5–20 MB, alternar série, conferir tags, laudo em duas versões |

**Critérios de aceite**

1. Dado um `.dcm` real, quando enviado, então o original é preservado, as tags principais aparecem e o viewer abre a imagem com ferramentas funcionais.
2. Dado laudo salvo, quando o veterinário corrige, então a versão anterior permanece rastreável em auditoria.
3. Dado exame laudado, quando o PDF é gerado, então ele contém tutor, pet, clínica, data, imagens e assinatura do laudo.
4. Dado navegador sem WebGL, então há fallback de mensagem/preview sem quebrar o restante do app.

**Saída da fase:** suporte completo aos dois formatos; laudos versionados; exportação documental.

**Estimativa:** 2–3 p.s.

### Fase 5 — Retenção, conformidade, backups e operação

**Objetivo:** cumprir a obrigação de 5 anos com processo auditável, backups restauráveis e visão operacional.

**Tarefas**

| ID | Tarefa |
|---|---|
| F5-T01 | Job mensal de retenção: fila de vencimentos, status `vencido`, e-mail de aviso aos admins |
| F5-T02 | Fluxo `legal_hold`; tela de fila com filtros e resumo de arquivos/bytes |
| F5-T03 | Aprovação em duas etapas; conferência de backup/manifesto antes de executar |
| F5-T04 | Execução de arquivo frio/eliminação; `destruction_records`; certificado PDF com hash |
| F5-T05 | Backup diário do banco (dump compactado/criptografado para o bucket); script de restore e teste mensal documentado |
| F5-T06 | Verificação periódica de SHA-256 (amostra) e relatório de inconsistências |
| F5-T07 | Tela de auditoria com filtros e exportação CSV; tela de configurações parametrizáveis |
| F5-T08 | Dashboard: exames/mês, imagens/mês, storage usado, projeção para 5 anos, alertas de cota |
| F5-T09 | Checklist LGPD: política, consentimentos, relação de subprocessadores, rotina de solicitação do titular |
| F5-T10 | Documentação operacional: runbook de restore, de atualização, de migração para plano pago |

**Critérios de aceite**

1. Dado exame cuja data de vencimento está em 90 dias, quando o job roda, então ele aparece na fila com clínica, pet e tamanho.
2. Dado exame em hold, quando a eliminação é processada, então ele é ignorado e o motivo permanece visível.
3. Dado eliminação aprovada e executada, quando se consulta o certificado, então há protocolo, contadores e assinatura do responsável.
4. Dado dump diário, quando o restore de teste é executado em staging, então contagens de tabelas e um exame de exemplo são reproduzidos com sucesso.
5. Dado uso de 80% da cota de storage, então o dashboard emite alerta visível para admin.

**Saída da fase:** processo de retenção em produção, backups testados, auditoria consultável, documento de LGPD básico e runbook.

**Estimativa:** 1–2 p.s.

### Fase 6 — Evolução pós-MVP (escopo sob demanda)

**Critério de entrada:** MVP em uso real com volume e sustentação definidos.

| Tema | Itens |
|---|---|
| Portal do tutor | Convite por e-mail/telefone, link temporário com expiração, visualização restrita do próprio pet, consentimento renovado |
| Agendamentos | Agenda por clínica/técnico, lembretes, status de atendimento |
| Financeiro | Contratos por clínica, cobrança por exame/mês, relatório produzido (não emite nota fiscal automaticamente) |
| PACS leve | Recepção DICOM por SCP (serviço `dicom-rs`/`Orthanc` community), lista de estudos, importação para exame existente |
| Integrações | Exportação para sistemas das clínicas, webhook simples, contato por WhatsApp (oficial/API quando contratada) |
| Infra paga | Migração documentada para banco/storage pagos, replicas/backup extra, Sentry plano maior |
| Qualidade | Testes e2e expandidos, desempenho medido, acessibilidade auditada, internacionalização futura |

---

## 14. Estimativas consolidadas

| Fase | Faixa (p.s. dedicada) | Dependências críticas |
|---|---|---|
| F0 | 0,5–1 | Parecer jurídico; contato com clínicas/equipamentos |
| F1 | 2–3 | Decisão de ORM e padrão visual |
| F2 | 2–3 | F1; bucket R2/Supabase homologado |
| F3 | 1–2 | F2; dispositivo Android de teste |
| F4 | 2–3 | Arquivos DICOM reais para homologação; biblioteca viewer |
| F5 | 1–2 | F2–F4; rotina de backup automatizada |
| F6 | Sob demanda | Uso real e orçamento |

Total MVP (F0–F5): aproximadamente **8,5–14,5 p.s.** em desenvolvimento dedicado; com equipe parcial, o cronograma deve ser multiplicado pela disponibilidade. Estimativa não inclui custos de análise jurídica, design contratado nem pagamento de ferramentas.

---

## 15. Estratégia de testes

| Nível | Ferramenta | Cobertura alvo |
|---|---|---|
| Unitários (serviços críticos) | Vitest | Protocolo, retenção, hash, validação de upload, parser DICOM básico |
| Testes de API | Supertest | Fluxos de auth, papéis, criação de exame, upload, retenção, auditoria |
| Contrato de schemas | Zod + testes de entrada | Payloads inválidos rejeitados com código de erro |
| E2E fluxos chave | Cypress (F3+) | Login, novo exame online, fluxo offline, laudo, retenção |
| Teste manual de campo | Checklist em tablet | Upload por câmera/seleção, sinal fraco, troca de rede, instalação do app |
| Homologação DICOM | Matriz de equipamentos | Pelo menos 1 arquivo por fabricante/modelo usado pelas clínicas |
| Backup | Restore mensal | Dump restaurado com contagens e exemplo funcional |
| Segurança | Revisão de permissões por rota + checagem de segredos no repo | Nenhuma rota privada sem middleware; segredos fora do código |

Checklist de regressão por fase: critérios da fase executados antes da aprovação; resultados anotados em `docs/testes/`.

---

## 16. Pendências e decisões em aberto

| # | Pergunta pendente | Responsável sugerido | Fase impactada |
|---|---|---|---|
| 1 | Prazo legal exato de guarda aplicável (5 anos confirmado? norma CFMV ou contrato) e formato aceito (DICOM original × comprimido com metadados) | Responsável técnico/advogado + cliente | F0, F5 |
| 2 | Relação de equipamentos (marca, modelo, formatos exportados: JPEG/PDF/DICOM, forma de transferência) | Técnico da empresa/clínicas | F0, F4 |
| 3 | Veterinário pertence a várias clínicas? (modelo assume sim) e técnico atende quais clínicas sem vínculo fixo? | Cliente | F1 |
| 4 | Campos adicionais de cadastro (ex.: raça padrão, doenças prévias, restrições de contenção, valor do exame) | Cliente/usuários finais | F1/F2 |
| 5 | O tutor receberá acesso ao prontuário? Em que fase e com qual escopo? | Cliente | F6 |
| 6 | Exige assinatura digital certificada (ICP-Brasil) nos laudos, ou hash simples é aceito pelas clínicas? | Advogado/CLs | F4 |
| 7 | Idiomas adicionais e necessidade de emissão de relatório em PDF no primeiro uso? | Cliente | F2/F4 |
| 8 | Política de senha, tempo de sessão e obrigatoriedade de 2FA (recomendado para admin) | Cliente/segurança | F1/F5 |
| 9 | Endereço de e-mail/serviço para notificações; domínio próprio vs subdomínio dos provedores free | Cliente | F1 |
| 10 | Existe integração desejada com software usado pelas clínicas (lista de sistemas) | Cliente | F6 |
| 11 | Volume máximo real por dia (pode ultrapassar 10 em campanha) e tamanho médio dos DICOMs | Técnico | F2/F5 |
| 12 | Necessidade de funcionamento totalmente offline por expediente inteiro (sem intermitência) vs apenas queda breve de rede | Cliente | F3 |

---

## 17. Anexos

### 17.1 Checklist de setup local (F0/F1)

1. Instalar Node.js 20 LTS, pnpm, Docker Desktop, Git.
2. Clonar o repositório; copiar `.env.example` para `.env` e preencher valores locais.
3. `docker compose up -d postgres minio`.
4. Instalar dependências; rodar migrations; aplicar seed.
5. Subir API (`npm run dev` em `apps/api`) e web (`npm run dev` em `apps/web`).
6. Usar credenciais de seed: admin, técnico, veterinário; validar login e permissões.
7. Confirmar bucket criado no console MinIO (http://localhost:9001).

### 17.2 Comandos de referência (exemplos a adaptar ao ORM escolhido)

- Migração inicial: comando do ORM (ex.: `drizzle-kit generate` / `prisma migrate dev`).
- Dump de backup: `pg_dump -Fc -U vet -d vetxray -f backup.dump`; upload ao bucket via script.
- Restauração: `pg_restore -c -U vet -d vetxray backup.dump` em banco de staging.
- Verificação de hash: script que compara `images.sha256` ao objeto baixado do bucket.

### 17.3 Checklist de homologação DICOM (F4)

- [ ] Arquivo de cada modelo de equipamento exportado pelas clínicas.
- [ ] Tamanho mínimo e máximo medidos; tempo de upload em 3G/4G registrado.
- [ ] Tags essenciais exibidas corretamente (data, modalidade, lado, vista).
- [ ] Viewer abre em tablet Android e desktop; zoom e window/level funcionam.
- [ ] Original íntegro após envio (hash conferido).
- [ ] Caso sem DICOM (apenas JPEG), o fluxo F2 continua funcionando.

### 17.4 Checklist de segurança da entrega (por fase)

- [ ] Nenhum segredo em código; variáveis documentadas no `.env.example`.
- [ ] Rotas privadas protegidas por auth e RBAC; 403 coberto na UI.
- [ ] Upload validado por MIME real e tamanho; nomes de objeto gerados pelo servidor.
- [ ] Senhas com hash; tokens com expiração e revogação; rate limit em login.
- [ ] Auditoria gravada nos eventos críticos; tabela imutável.
- [ ] Headers de segurança e CORS restrito em produção.
- [ ] Backup do banco configurado e restore testado antes da entrada em uso real.

### 17.5 Critério geral de aceite do MVP (F0–F5)

1. Uma rotina completa de segunda a sábado é realizada no PWA: cadastro, exame, imagens dos dois formatos, laudo, histórico.
2. O técnico usa o app em tablet com rede instável e a fila resolve os envios.
3. O administrador consulta a fila de retenção, executa eliminação aprovada e emite certificado.
4. Backups diários existem e um restore de teste foi documentado.
5. Permissões impedem acesso indevido a dados de tutores e imagens; eventos críticos estão auditados.
6. Toda a configuração de provedores está em variáveis de ambiente, permitindo troca entre free e pago sem reescrita.
