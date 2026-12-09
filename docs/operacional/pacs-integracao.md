# Integração PACS leve e DICOM (Fase 6)

## 1. Escopo do MVP

O MVP já aceita `.dcm` enviado manualmente, preserva o original, extrai tags básicas e exibe visualizador simplificado. A Fase 6 adiciona **registro de estudos importados** e prepara a conexão com um PACS/Orthanc, sem assumir SCP obrigatório na versão gratuita.

Fora do MVP:
- Recebimento DICOM SCP completo com C-STORE.
- Visualização multi-série avançada com MPR/3D.
- Comunicação HL7 com sistemas de clínica.
- Impressão e encaminhamento automático para todos os equipamentos.

## 2. Arquitetura recomendada gratuita/open-source

```
Equipamento veterinário
  -> Orthanc (community, Docker/Synology/VPS) no canal das clínicas
  -> webhook/API Orthanc
  -> VetX-Ray API (registro pacs_imports; vínculo com examId)
  -> MinIO/R2/Supabase Storage (originais .dcm)
  -> PWA (consulta, laudo, PDF)
```

Orthanc é compatível com DICOMweb e pode atuar como SCP C-STORE em rede local. O VetX-Ray não precisa processar pixels brutos no servidor para receber metadados; a importação pode copiar o arquivo original para o bucket e criar o registro.

## 3. Tabela e endpoints atuais

Tabela: `pacs_imports`.

Campos:
- `source`: `manual`, `orthanc`, `dicomweb`, `usb`, `email`.
- `studyUid`, `seriesUid`, `patientId`, `patientName`.
- `description`, `modality`, `imageCount`, `sizeBytes`.
- `status`: `pending`, `imported`, `rejected`.
- `examId`: vínculo opcional com exame existente.

Endpoints:
- `GET /api/v1/integrations/pacs/imports`
- `POST /api/v1/integrations/pacs/imports`

## 4. Mapeamento sugerido Orthanc → VetX-Ray

| Orthanc/DICOM | VetX-Ray |
|---|---|
| `MainDicomTags.StudyInstanceUID` | `pacs_imports.study_uid` |
| `MainDicomTags.SeriesInstanceUID` | `series_uid` |
| `PatientID` | `patient_id`; depois cruzar com tutor/pet por microchip ou cadastro |
| `PatientName` | `patient_name` |
| `StudyDescription` / `SeriesDescription` | `description` |
| `Modality` | `modality` (ex.: DX, CR, RF) |
| `NumberOfImagesInStudy` | `image_count` |
| Tamanho dos arquivos no Orthanc | `size_bytes` |
| Arquivo `.dcm` | objeto em `originals/dicom/...`; `images.sha256` |
| Estudo vinculado a um exame | `exam_id` e criação de `images` |

## 5. Webhook simples

Endpoint atual de registro: `POST /api/v1/integrations/webhooks`.

Payload sugerido:

```json
{
  "provider": "orthanc",
  "targetUrl": "https://api.exemplo.com/api/v1/integrations/webhooks",
  "event": "study.created",
  "payload": {
    "studyUid": "1.2.840.113619...",
    "seriesUid": "1.2.840.113619...",
    "patientId": "PET-REX-001",
    "patientName": "Rex",
    "modality": "DX",
    "imageCount": 4,
    "sizeBytes": 18432000,
    "source": "orthanc"
  }
}
```

Em produção, substituir o registro interno por um receptor autenticado com assinatura do webhook, validez de timestamp e retry idempotente.

## 6. Recebimento futuro por SCP

Implementação recomendada quando houver equipamento real:

1. Subir Orthanc community no mesmo Docker Compose ou VPS.
2. Configurar AETITLE, porta SCP e restrição de rede/VPN.
3. Mapear `PatientID` para `pets.microchip` ou cadastro manual.
4. Ao receber estudo, consultar Orthanc `studies/{id}/instances`.
5. Baixar cada instância `.dcm`, enviar ao bucket, calcular SHA-256 e criar `images`.
6. Extrair tags com `dicom-parser` no servidor.
7. Registrar `pacs_imports.status=imported` e vincular `examId`.
8. Se não houver vínculo, manter `pending` e exigir conferência do técnico.

## 7. Matriz de homologação por equipamento

Para cada marca/modelo, registrar:

- Fabricante e modelo.
- Tamanho médio e máximo do `.dcm`.
- Bits alocados, compressão e transfer syntax.
- Tags obrigatórias: data, modalidade, paciente, lado, vista, fabricante/modelo.
- Tempo de upload em 3G/4G/wi-fi.
- Resultado no visualizador e no fallback.
- Se o equipamento exporta JPEG/PDF além de DICOM.

## 8. Decisões técnicas pendentes

- Orthanc local por clínica vs. centralizado na empresa de radiologia.
- Retenção de estudos não vinculados: não guardar indefinidamente sem tutor/exame.
- Criptografia em repouso e controle de versão no bucket.
- Associação automática por microchip/ID do pet vs. conferência manual.
- Se será necessário visualizador Cornerstone/OHIF para séries avançadas após homologação real.

## 9. Limites aceitos nesta fase

- Importação manual com metadados do estudo.
- Webhook de teste com payload JSON.
- Upload direto de `.dcm` pelo PWA.
- Visualizador Canvas 2D para tags e pixel data básico, com fallback do original.
