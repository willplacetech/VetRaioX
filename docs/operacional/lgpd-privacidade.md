# Política básica de privacidade e LGPD — VetX-Ray

> Documento operacional para o MVP. Não substitui parecer jurídico, política formal publicada, termo assinado e adequação de segurança da operação real.

## 1. Finalidade do tratamento

O sistema trata dados para:

- Registrar exames radiográficos veterinários e guardar imagens pelo prazo legal/contratual de 5 anos.
- Vincular clínica, veterinário, técnico, tutor e pet.
- Produzir laudos, PDFs, auditoria e controle de retenção.
- Permitir visualização restrita do tutor sobre os próprios pets, quando convidado.
- Gerar controle operacional e financeiro da empresa de radiologia.

Finalidades não autorizadas no MVP: comercialização de dados, identificação de saúde humana, exportação sem base legal ou uso para publicidade sem consentimento específico.

## 2. Dados tratados

| Categoria | Exemplos | Base/observação |
|---|---|---|
| Dados cadastrais de usuários | Nome, e-mail, telefone, função, hash de senha | Execução de contrato e controle de acesso |
| Dados de clínicas | Razão, CNPJ, telefone, endereço, responsável | Execução contratual |
| Veterinários | Nome, CRMV, especialidade, contato | Execução contratual e prontuário |
| Tutores | Nome, CPF/CNPJ, telefone, e-mail, endereço, termo/consentimento | Relação com o serviço; consentimento para portal |
| Pets | Nome, espécie, raça, sexo, data de nascimento, peso, microchip, notas | Prontuário veterinário |
| Exames e imagens | Protocolo, data, região, tags DICOM, JPEG/PNG/DICOM, laudo, hash | Cumprimento de obrigação de guarda |
| Auditoria | Usuário, ação, entidade, data, IP/user-agent | Segurança e obrigação de prestação de contas |
| Financeiro operacional | Contrato, mensalidade, valor por exame, status de produção | Execução contratual; não emite nota fiscal no MVP |

## 3. Ciclo de retenção

- Exames e imagens: mínimos 5 anos a partir de `exam_at`, conforme `RETENTION_YEARS`.
- `legal_hold`: estende a guarda enquanto houver exigência administrativa, judicial ou investigação.
- Dados cadastrais: mantidos enquanto o vínculo ativo; após encerramento, revisar exclusão ou anonimização conforme obrigações fiscais/contratuais.
- Backups: definir prazo de rotação no plano de infraestrutura; não descartar backups que contenham dados ainda sob retenção.
- Logs de auditoria: conservar pelo mesmo prazo mínimo do processo auditado, salvo norma superior.

## 4. Consentimento e portal do tutor

Fluxo implementado na Fase 6:

1. Admin gera convite por tutor.
2. Link temporário com expiração (padrão 7 dias) e hash do token no banco.
3. Tutor acessa `GET /portal/public/invitations/:token` sem senha.
4. Para visualizar resultados, marca consentimento e chama `POST /portal/public/invitations/:token/accept`.
5. `acceptedAt`, `consentGivenAt` e `consentTermVersion` são registrados; tutor recebe visualização restrita dos próprios pets.

Requisitos jurídicos pendentes:
- Redação final do termo de consentimento e versão vigente.
- Definição de escopo exibido ao tutor (laudo completo, apenas impressão, imagens com marca d'água, etc.).
- Registro de revogação e efeito sobre acesso futuro.

## 5. Direitos do titular (tutor)

Rotina operacional sugerida:

1. Receber solicitação por e-mail/canal oficial e registrar data.
2. Conferir identidade do tutor e vínculo com o pet.
3. Consultar `tutors`, `pets`, `exams`, `images` e auditoria relacionada.
4. Fornecer cópia em formato legível; corrigir cadastro quando houver erro.
5. Atender exclusão/anonimização apenas se não conflitar com a guarda legal de 5 anos, contrato ou exigência fiscal.
6. Documentar resposta, responsável e data no registro de solicitações.

O MVP não possui tela de solicitação autônoma; a rotina deve ser manual até demanda real.

## 6. Subprocessadores e serviços

| Serviço | Função | Dados | Observação |
|---|---|---|---|
| PostgreSQL/Neon/Supabase | Banco relacional | Todos os metadados e hashes | Escolher região e contrato compatível |
| MinIO/R2/Supabase Storage | Objetos JPEG/PNG/DICOM/backups | Arquivos de imagem e dumps | Nunca armazenar segredos no bucket público |
| Provedor de e-mail (futuro) | Convites, reset de senha, avisos | E-mail, nome, link temporário | Configurar SPF/DKIM/DMARC quando contratado |
| Monitoramento/erros (futuro) | Diagnóstico técnico | Stack e mensagens sem imagens sensíveis | Evitar enviar DICOM para SaaS sem avaliação |
| Hospedagem do PWA | Entrega do aplicativo | Sessão JWT | Usar HTTPS em produção |

## 7. Segurança mínima

- Senhas com bcrypt; nunca armazenar senha em texto.
- JWT access curto; refresh revogável.
- RBAC: admin, técnico, veterinário; portal do tutor por link temporário.
- Upload validado por assinatura de bytes/prefixo DICOM e limite de tamanho.
- URLs de objeto assinadas, sem bucket público para originais.
- Auditoria das ações críticas.
- `legal_hold` impede descarte.
- Segredos apenas em variáveis de ambiente; não commitar `.env`.

## 8. Responsabilidades sugeridas

- Responsável técnico: disponibilidade, backups, hash, permissões e atualizações.
- Administrador clínico: aprovações de retenção, contatos e conferência de dados.
- Responsável jurídico/advogado: prazo aplicável, termo, assinatura certificada e retenção contratual.
- Responsável financeiro: contratos e registros de produção, sem substituir emissão fiscal.

## 9. Pendimentos obrigatórios antes da operação real

1. Confirmar norma CFMV/contrato sobre prazo e formato aceito do DICOM.
2. Publicar termo de privacidade e de consentimento do portal.
3. Definir política de backups, retenção de logs e rotação de credenciais.
4. Avaliar necessidade de assinatura ICP-Brasil nos laudos.
5. Registrar inventário de equipamentos, modelos e tamanhos médios dos arquivos.
6. Testar restore em staging antes do primeiro mês de produção.
