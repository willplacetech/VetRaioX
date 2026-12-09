# Checklist manual — Fase 6: portal do tutor, agenda, financeiro, integrações e evolução

## Pré-requisitos

- [ ] Checklist F5 concluído na parte aplicável.
- [ ] PostgreSQL e storage configurados.
- [ ] Admin, técnico e veterinário logados em perfis separados quando aplicável.
- [ ] Termo de consentimento do tutor aprovado pela jurídica antes de liberar em produção.

## Build e qualidade

- [ ] `npm run typecheck` sem erros.
- [ ] `npm test` sem falhas.
- [ ] `npm run build` gera PWA com manifesto e `sw.js`.
- [ ] Rotas públicas de convite funcionam sem login.
- [ ] Rotas internas continuam protegidas por autenticação e RBAC.

## Portal do tutor

- [ ] `POST /portal/invitations` gera convite vinculado ao tutor e pets do tutor.
- [ ] Token é hash no banco; resposta expõe apenas o token temporário.
- [ ] `GET /portal/public/invitations/:token` retorna nome do tutor, pets e exames visíveis sem senha.
- [ ] Token expirado ou inválido retorna erro visível em PT-BR.
- [ ] `POST /portal/public/invitations/:token/accept` registra consentimento e versão do termo.
- [ ] Antes do aceite, a API não expõe imagens, URLs assinadas nem impressão do laudo.
- [ ] Após `acceptedAt`, a visualização retorna apenas exames dos pets do tutor.
- [ ] Tutor não consegue acessar pet de outro tutor.
- [ ] Visualização mostra imagens/laudo somente conforme permissão futura aprovada.
- [ ] Revogação/expiração futura impede acesso; fluxo atual registra aceite e expiração.

## Agenda

- [ ] `GET /agenda` lista agendamentos com clínica, veterinário, tutor, pet, data e status.
- [ ] `POST /agenda` cria agendamento com tipo, status e observação.
- [ ] `PATCH /agenda/:id` altera status e dados básicos.
- [ ] Conflito de horário é exibido no cadastro quando regra for aplicada.
- [ ] Tela agenda distingue `scheduled`, `done`, `cancelled`.
- [ ] Lembrete por mensagem/email permanece como pendência até provedor ser contratado.

## Financeiro operacional (sem nota fiscal)

- [ ] `GET /finance/contracts` lista contratos por clínica e serviço.
- [ ] `POST /finance/contracts` cria contrato com tabela de preço e vigência.
- [ ] `PATCH /finance/contracts/:id` atualiza status/preço.
- [ ] `GET /finance/records` lista produção mensal e registros de cobrança operacional.
- [ ] `POST /finance/records/generate` gera registro mensal com exames, imagens e valor estimado.
- [ ] Nenhum endpoint ou tela emite nota fiscal, Danfe, boleto fiscal ou cobrança automática.
- [ ] Valores são apenas controle interno e conferência com faturamento contábil externo.

## Integrações e PACS leve

- [ ] `GET /integrations/webhooks` lista webhooks registrados.
- [ ] `POST /integrations/webhooks` registra provider, evento e URL.
- [ ] `GET /integrations/pacs/imports` lista estudos importados/pendentes.
- [ ] `POST /integrations/pacs/imports` registra estudo manual com `pending`/`imported`/`rejected`.
- [ ] Estudo vinculado a exame preenche `examId`.
- [ ] Documento `docs/operacional/pacs-integracao.md` revisado pela equipe técnica.
- [ ] Orthanc/SCP real instalado somente após decisão de rede e equipamentos.
- [ ] Payload de webhook tem autenticação e idempotência antes da produção real.

## Experiência e PWA

- [ ] Instalação pelo botão de instalar funciona em Chromium/Edge/Android.
- [ ] Tela offline e fila de upload continuam funcionando após novas rotas.
- [ ] Badge online/offline reflete conectividade.
- [ ] Navegação nova (agenda, retenção, auditoria, financeiro, integrações) tem permissão adequada.
- [ ] Layout legível em tela de tablet/ celular de campo.
- [ ] Mensagens de erro usam PT-BR e não expõem detalhes técnicos sensíveis.

## Migração e operação paga

- [ ] `docs/operacional/migracao-infra-paga.md` revisado por administrador.
- [ ] Variáveis de produção listadas e segredos separados do repositório.
- [ ] Política de CORS, HTTPS e bucket privado validada.
- [ ] Plano de backup restore testado antes da migração.
- [ ] Critério de escala (volume, cota, DICOM, SLA) definido pelo usuário.
- [ ] Rollback de banco e objetos documentado e exercido em staging.

## Qualidade futura (não obrigatória no MVP)

- [ ] Adicionar testes de serviço para retenção, operações, portal, agenda, financeiro e integrações.
- [ ] Adicionar E2E Cypress/Playwright para login, upload, laudo e portal.
- [ ] Medir bundle PWA e peso do visualizador DICOM.
- [ ] Validar acessibilidade das telas administrativas.
- [ ] Implementar envio real de e-mail/WhatsApp oficial quando houver contrato.
- [ ] Comparar visualizador Canvas atual com Cornerstone/OHIF somente após estudos `.dcm` reais.

## Pendências bloqueadoras de go-live

- [ ] Banco e storage reais com backup restore testado.
- [ ] Homologação com pelo menos um arquivo `.dcm` real por tipo de equipamento.
- [ ] Parecer jurídico sobre retenção, consentimento, assinatura e formato do laudo.
- [ ] Configuração de segredos e CORS de produção.
- [ ] Conferência da estimativa de armazenamento com volume esperado de 10+ imagens/dia, segunda a sábado.
