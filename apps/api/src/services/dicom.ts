import * as dicomParser from "dicom-parser";

type DataSet = dicomParser.DataSet;

export interface ParsedDicom {
  tags: Record<string, string | number>;
  width: number | null;
  height: number | null;
}

function stringTag(ds: DataSet, tag: string): string | null {
  try {
    if (!ds.elements[tag]) return null;
    const value = (ds as unknown as { stringValue: (t: string) => string }).stringValue(tag);
    return value && value.trim() ? value.trim() : null;
  } catch {
    return null;
  }
}

function numberTag(ds: DataSet, tag: string): number | null {
  try {
    if (!ds.elements[tag]) return null;
    const value = (ds as unknown as { intString: (t: string) => number }).intString(tag);
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

export function parseDicomTags(buffer: Buffer): ParsedDicom {
  try {
    const ds = dicomParser.parseDicom(new Uint8Array(buffer));
    const rows = numberTag(ds, "x00280010");
    const columns = numberTag(ds, "x00280011");
    const entries: Array<[string, string | number | null]> = [
      ["Paciente", stringTag(ds, "x00100010")],
      ["ID do paciente", stringTag(ds, "x00100020")],
      ["Data do estudo", stringTag(ds, "x00080020")],
      ["Hora do estudo", stringTag(ds, "x00080030")],
      ["Modalidade", stringTag(ds, "x00080060")],
      ["Descrição do estudo", stringTag(ds, "x00081030")],
      ["Série", stringTag(ds, "x0008103e")],
      ["Região anatômica", stringTag(ds, "x00180015")],
      ["Fabricante", stringTag(ds, "x00080070")],
      ["Modelo do equipamento", stringTag(ds, "x00081090")],
      ["Linhas", rows],
      ["Colunas", columns],
      ["Bits armazenados", numberTag(ds, "x00280101")],
      ["Espaçamento do pixel", stringTag(ds, "x00280030")],
    ];

    const tags: Record<string, string | number> = {};
    for (const [label, value] of entries) {
      if (value !== null && value !== undefined && value !== "") tags[label] = value;
    }

    return { tags, width: columns, height: rows };
  } catch (err) {
    console.warn("[DICOM] falha ao analisar metadados:", err);
    return { tags: {}, width: null, height: null };
  }
}
