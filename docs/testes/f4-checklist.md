# Checklist de homologação — Fase 4 (DICOM, laudo e PDF)

## Objetivo

Validar que o sistema aceita imagens radiográficas, preserva o `.dcm` original, exibe metadados e controles básicos de visualização, guarda laudos versionados com hash e gera um PDF legível para retenção de 5 anos.

## Pré-requisitos

1. PostgreSQL 16 acessível e variável `DATABASE_URL` configurada.
2. Storage S3-compatível acessível (MinIO local, R2 ou Supabase Storage).
3. `npm install` executado na raiz.
4. Tabelas sincronizadas: `npm run db:push`.
5. Seed executado: `npm run db:seed`.
6. API em `http://localhost:3001` e PWA em `http://localhost:5173`.
7. Pelo menos um arquivo `.dcm` real exportado do equipamento das clínicas (5–20 MB quando possível).
8. Uma imagem JPEG/PNG de exemplo para comparar processamento e PDF.

## Contas

| Papel | E-mail | Senha |
|---|---|---|
| Administrador | admin@vet.app | Senha@1234 |
| Técnico | tecnico@vet.app | Senha@1234 |
| Veterinário | vet@vet.app | Senha@1234 |

## Verificações automatizadas já executadas no desenvolvimento

- [x] `npm run typecheck` — sem erros em shared, API e web.
- [x] `npm test` — 16 testes unitários, incluindo parser DICOM para arquivos inválidos.
- [x] `npm run build` — API compilada e bundle web PWA gerado com `manifest.webmanifest`, `sw.js` e Workbox.

> Os testes automatizados não substituem a homologação com `.dcm` real, porque ainda não há Postgres/MinIO local nesta máquina e nenhum arquivo DICOM do equipamento foi fornecido.

## A1 — Upload e preservação do arquivo DICOM

| # | Passo | Resultado esperado | Conforme |
|---|---|---|---|
| A1.1 | Login como `tecnico@vet.app` | Acesso à criação e upload de exame. | ☐ |
| A1.2 | Abrir um exame existente ou criar novo exame vinculado a clínica, veterinário, tutor e pet. | Protocolo `RX-AAAA-NNNNNN` gerado. | ☐ |
| A1.3 | Fazer upload de um `.dcm` real do equipamento. | Upload aceito; mensagem de sucesso sem erro de formato. | ☐ |
| A1.4 | Fazer upload de um JPEG/PNG no mesmo exame. | Upload aceito; thumbnail e versão web geradas. | ☐ |
| A1.5 | Tentar enviar arquivo `.exe`, texto ou outro formato inválido. | Upload rejeitado com mensagem de formato não suportado. | ☐ |
| A1.6 | Abrir o bucket/storage e localizar a chave do DICOM em `originals/dicom/exams/:examId/:imageId.dcm`. | Arquivo original com a extensão `.dcm` preservada e tamanho próximo ao original. | ☐ |
| A1.7 | Conferir SHA-256/metadados no registro da imagem. | Tamanho, nome original, formato `dicom` e hash armazenados. | ☐ |

## A2 — Metadados DICOM

| # | Passo | Resultado esperado | Conforme |
|---|---|---|---|
| A2.1 | Abrir o detalhe do exame com o `.dcm`. | O cartão DICOM aparece na área de visualização. | ☐ |
| A2.2 | Expandir o painel “Metadados DICOM”. | Paciente/ID quando existirem, data/hora do estudo, modalidade, descrição, fabricante/modelo e dimensões aparecem quando o equipamento emite essas tags. | ☐ |
| A2.3 | Comparar tags com visualizador externo do equipamento (ex.: OHIF/ RadiAnt quando disponível). | Tags principais conferem ou são explicadas por diferença de exportação. | ☐ |
| A2.4 | Arquivar o `.dcm` copiado da homologação junto ao dossiê do projeto. | Cópia de segurança do arquivo real usada no aceite técnico. | ☐ |

## A3 — Visualizador DICOM

| # | Passo | Resultado esperado | Conforme |
|---|---|---|---|
| A3.1 | Selecionar o arquivo DICOM na faixa de miniaturas. | Visualizador Canvas carrega sem travar a tela. | ☐ |
| A3.2 | Clicar em `Zoom +`, `Zoom −` e usar a roda do mouse. | A imagem amplia/reduz sem recarregar a página. | ☐ |
| A3.3 | Arrastar a imagem com o ponteiro. | Pan (deslocamento) funciona. | ☐ |
| A3.4 | Ajustar `Largura +/−` e `Nível +/−`. | Contraste/brilho da imagem muda. | ☐ |
| A3.5 | Clicar em `Negativar` e novamente para reverter. | Imagem passa para negativo e volta ao positivo. | ☐ |
| A3.6 | Clicar em `Reset`. | Zoom, posição, nível e largura voltam ao estado inicial. | ☐ |
| A3.7 | Usar arquivo cujo pixel data não seja 8/16-bit suportado. | Mensagem clara de fallback; botão/link para baixar o `.dcm` original; restante da tela continua funcionando. | ☐ |

## A4 — Laudo versionado e assinatura simplificada

| # | Passo | Resultado esperado | Conforme |
|---|---|---|---|
| A4.1 | Login como `vet@vet.app`. | Menu de exames liberado; editor de laudo editável. | ☐ |
| A4.2 | Preencher achados, impressão e conduta e clicar em `Salvar laudo`. | Versão vira 1, status `laudado`, hash SHA-256 e data/hora exibidos. | ☐ |
| A4.3 | Alterar um campo do laudo e salvar novamente. | Versão vira 2; versão anterior permanece em `report_history`; novo hash é gerado. | ☐ |
| A4.4 | Conferir auditoria no banco/logs. | Ações `report_save` registradas com usuário, exame e hash. | ☐ |
| A4.5 | Login como `tecnico@vet.app` e abrir o laudo. | Leitura permitida; edição de campos bloqueada para técnico. | ☐ |
| A4.6 | Comparar hash com função local sobre os campos salvos. | Mesmo conteúdo, mesmo usuário e mesma data/hora produzem o mesmo SHA-256 esperado. | ☐ |

## A5 — Templates de laudo

| # | Passo | Resultado esperado | Conforme |
|---|---|---|---|
| A5.1 | Preencher um laudo e clicar em `Salvar modelo atual`. | Modelo global criado e aparece no seletor. | ☐ |
| A5.2 | Abrir outro exame do mesmo contexto e selecionar o modelo. | Achados, impressão e conduta são pré-preenchidos. | ☐ |
| A5.3 | Editar o texto pré-preenchido antes de salvar. | O modelo original não é alterado; apenas o laudo do exame corrente muda. | ☐ |
| A5.4 | Validar regra futura: templates por clínica. | Endpoint aceita `clinicId`; filtro por clínica pode ser refinado na F5 se houver demanda. | ☐ |

## A6 — Exportação PDF

| # | Passo | Resultado esperado | Conforme |
|---|---|---|---|
| A6.1 | Clicar em `Baixar PDF` em um exame com laudo e imagens. | Arquivo `vetxray-RX-AAAA-NNNNNN.pdf` é baixado. | ☐ |
| A6.2 | Abrir o PDF. | Cabeçalho com protocolo, clínica, veterinário, tutor, pet, data da captura e data de guarda de 5 anos. | ☐ |
| A6.3 | Conferir se achados, impressão e conduta aparecem completos. | Nenhum dos três blocos é omitido ou truncado. | ☐ |
| A6.4 | Conferir assinatura/hash. | Hash SHA-256 e data/hora da última versão aparecem. | ☐ |
| A6.5 | Conferir imagens. | JPEG/PNG renderizam no PDF; DICOM original é referenciado como preservado no storage. | ☐ |
| A6.6 | Gerar PDF sem laudo e sem imagens. | PDF abre com campos vazios, sem erro de servidor. | ☐ |

## A7 — Retenção e rejeições legais

| # | Passo | Resultado esperado | Conforme |
|---|---|---|---|
| A7.1 | Conferir `retention_due_on` em exames novos. | Data corresponde à data do exame + 5 anos. | ☐ |
| A7.2 | Excluir logicamente uma imagem pelo administrador. | Objeto original permanece no storage; banco marca exclusão lógica. | ☐ |
| A7.3 | Conferir que DICOM não é substituído por JPG. | Não há geração de web/thumb para `.dcm`; apenas metadados derivados. | ☐ |
| A7.4 | Registrar no dossiê jurídico a confirmação da norma aplicável. | Decisão formal sobre `.dcm` original vs. visualização comprimida e necessidade de ICP-Brasil. | ☐ |

## Massa e desempenho mínimo

- [ ] Fazer upload de pelo menos 10 imagens em um dia útil, respeitando a demanda mínima de operação.
- [ ] Testar arquivo DICOM de 5–20 MB e medir tempo de upload e carregamento do visualizador.
- [ ] Repetir a troca de série/imagem no visualizador 5 vezes e registrar travamentos ou lentidão.
- [ ] Confirmar que o limite por arquivo DICOM (25 MB) é suficiente para os equipamentos reais; se não, ajustar `UPLOAD_DICOM_MAX_MB` e infra de armazenamento.

## Pendências que bloqueiam aceite jurídico definitivo

1. Confirmar na norma CFMV/contrato se `.dcm` original é obrigatório por 5 anos ou se metadados + imagem derivada bastam.
2. Definir se a assinatura do laudo precisa de certificado ICP-Brasil; a F4 usa apenas hash SHA-256 simplificado.
3. Homologar marca/modelo de cada equipamento, incluindo exportação, pixel data, bits, compressão e tamanho médio.
4. Validar backup/restore dos objetos de storage e do banco na F5; o PDF e o banco não substituem o arquivo original.
