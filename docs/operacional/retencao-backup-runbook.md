# Runbook operacional — retenção, backups e integridade (Fase 5)

## 1. Objetivo e escopo

O sistema deve conservar exames e imagens por no mínimo 5 anos após a data da captura, preservar `.dcm` originais, registrar decisões de `legal hold`, permitir arquivamento/descarte apenas com aprovação em duas etapas, manter backups restauráveis e auditar acesso e alterações.

Este documento cobre o MVP free/open-source. Em produção, o banco e o storage devem ficar em serviços gerenciados com backup automático; este runbook é a base de verificação, não substitui o plano jurídico.

## 2. Regras de retenção

- Prazo padrão: `RETENTION_YEARS=5`.
- `exams.retention_due_on` é calculado da data do exame mais 5 anos.
- `legal_hold=true` bloqueia solicitação, aprovação e execução de descarte.
- Imagens excluídas pela interface são marcadas logicamente; objetos e registros de destruição permanecem no conjunto de governança até o procedimento aprovado.
- DICOM nunca deve ser substituído por JPG para atendimento legal; JPEG/PNG derivadas são apenas visualização.
- Toda destruição/arquivamento exige registro com hash SHA-256 e certificado PDF.

## 3. Fluxo aprovado de descarte/arquivamento

1. Admin abre **Retenção → Fila de vencimento**.
2. Se houver exigência judicial, administrativa ou pendência jurídica, clica em **Hold** e registra o motivo.
3. Sem hold, solicita o registro de descarte com motivo (`pending_approval`).
4. Outro admin responsável aprova (`approved`). A mesma pessoa não deve acumular solicitação e aprovação quando houver controle interno formal.
5. Com o registro aprovado, executa o procedimento (`executed`).
6. Baixa o certificado PDF e arquiva o hash junto ao prontuário/processo.
7. O exame é marcado `arquivado`; imagens não removidas permanecem bloqueadas por política até revisão final.

> No ambiente sem storage conectado, a execução falha se o objeto não puder ser removido. Esse comportamento é desejável: não se deve concluir um descarte sem confirmação do objeto.

## 4. Varredura mensal

Endpoint: `POST /api/v1/retention/scan`.

Comportamento:
- Lista exames vencidos ou a vencer em 90 dias.
- Cria notificações internas `retention_due_soon`.
- Não exclui automaticamente nenhum objeto.

Agendamento recomendado:
- Linux: cron mensal no primeiro dia útil, chamando um script interno autenticado ou worker interno.
- Windows: Tarefa Agendada mensal com a mesma chamada.
- Nuvem: cron grátis/worker do próprio provedor, com segredo JWT de serviço.

Antes da execução mensal, conferir:
1. Último backup bem-sucedido.
2. Sem `legal hold` sem revisão.
3. Responsável admin disponível para aprovar registros.

## 5. Backup do banco

Script: `apps/api/scripts/backup-db.mjs`.

Uso:

```powershell
# Na raiz do monorepo, com PostgreSQL/pg_dump instalado
$env:DATABASE_URL="postgres://vet:vetdev@localhost:5432/vetxray"
$env:S3_BACKUP_ENABLED="true"
npm -w @vet/api run backup:db
```

Saída:
- Arquivo `.dump` no diretório `BACKUP_DIR` (padrão `./backups`).
- Arquivo `.dump.sha256` com hash.
- Se `S3_BACKUP_ENABLED=true`, objeto enviado para `backups/database/<arquivo>`.

### Restauração de teste mensal

```bash
createdb -U vet staging_vetxray
pg_restore -c -U vet -d staging_vetxray backups/vetxray-YYYYMMDD-HHMMSS.dump
```

No Windows: use `createdb.exe` e `pg_restore.exe` do PostgreSQL instalado.

Critério de restore:
1. Contagem aproximada de `users`, `clinics`, `exames` e `images` compatível com o backup de origem.
2. Abrir um exame antigo de exemplo e conferir protocolo, laudo e URLs/metadados.
3. Conferir SHA-256 do dump contra o arquivo `.sha256`.
4. Anotar data, operador, versão do dump e inconsistências em `docs/operacional/restore-log.md` (a ser mantido em operação).

## 6. Verificação de integridade de imagens

Endpoint/rotina:
- `POST /api/v1/operations/hash-checks/run?limit=20`
- `GET /api/v1/operations/hash-checks`

Comportamento:
- Baixa uma amostra de imagens ativas do storage.
- Recalcula SHA-256 e compara com `images.sha256`.
- Registra `ok`, `mismatch` ou `missing`.

Ação por resultado:
- `missing`: conferir bucket, permissões e chave; restaurar de backup/réplica.
- `mismatch`: congelar o exame em hold, investigar substituição acidental e recuperar o objeto íntegro.
- `ok`: sem ação além de registrar a rodada.

Frequência recomendada: amostra semanal automática; auditoria total mensal quando o volume crescer.

## 7. Monitoramento de cota

- `GET /api/v1/operations/dashboard` retém `activeBytes`, `monthlyBytes`, `projectedFiveYearBytes`, `quotaBytes` e `usagePct`.
- Alerta visível quando `usagePct >= 80`.
- A projeção simples usa média dos últimos 12 meses × 60 meses.
- A cota deve ser revista quando houver DICOMs maiores que 25 MB ou rotina acima de 10 exames/dia.

## 8. Auditoria

- `GET /api/v1/operations/audit?action=&entity=&userId=&from=&to=`
- `GET /api/v1/operations/audit/export.csv`

Eventos principais: login, criação/edição de exame, upload, laudo salvo, hold, solicitação/aprovação/execução de destruição, backup, alteração de configuração.

O CSV deve ser armazenado no documento de governança da empresa e nunca substituído pelo banco de produção.

## 9. Configurações parametrizáveis

- `PUT /api/v1/operations/settings` permite gravar chave/valor por empresa.
- Use para: lembretes de retenção, limite de cota visível, versão do termo de consentimento, contato de suporte e flags operacionais.
- Evite segredos no `settings`; segredos permanecem em variáveis de ambiente.

## 10. Falhas conhecidas e mitigação

| Risco | Mitigação |
|---|---|
| `pg_dump` ausente na máquina de dev | Instalar cliente PostgreSQL; em nuvem usar managed backup nativo |
| Bucket sem versão/replica | Habilitar versionamento/réplica no R2/Supabase antes da entrada em uso |
| Assinatura hash não atende exigência certificada | Validar ICP-Brasil com advogado; futuro módulo de assinatura certificada |
| Exclusão acidental de objeto | Versionamento do storage, `legal_hold` e backup mensal testado |
| Volume maior que o MVP | Reavaliar cota, compressão DICOM e política de tier frio |
