import { describe, expect, it } from "vitest";
import { parseDicomTags } from "../services/dicom";

describe("parser DICOM", () => {
  it("retorna estrutura vazia para arquivo inválido sem quebrar upload", () => {
    const parsed = parseDicomTags(Buffer.from("arquivo sem estrutura DICOM"));
    expect(parsed.tags).toEqual({});
    expect(parsed.width).toBeNull();
    expect(parsed.height).toBeNull();
  });

  it("reconhece o prefixo DICM e não lança erro quando faltam elementos", () => {
    const buffer = Buffer.alloc(132);
    buffer.write("DICM", 128, "ascii");
    const parsed = parseDicomTags(buffer);
    expect(parsed.width).toBeNull();
    expect(parsed.height).toBeNull();
  });
});
