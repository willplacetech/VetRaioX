---
tags: [core, learnings, documentacao]
cssclasses: [core-learnings]
escopo: "C:\\Users\\user\\Documents\\vetx-ray"
---
# Contexto documentado · vetx-ray

Trechos da documentação existente, sujeitos a desatualização. Declarações do projeto; não comprovam execução nem preferências globais.

Projeto: [[core/Projetos/vetx-ray-46aea12a]]

Verificado: 2026-12-09T16:35:12-03:00

## Fonte: `C:\Users\user\Documents\vetx-ray\README.md`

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

> Ainda não há recepção DICOM por SCP real, envio automático de e-mail/WhatsApp, nota fiscal, assinatura ICP-Brasil nem E2E automatizado. Esses itens ficam documentados como próxim

