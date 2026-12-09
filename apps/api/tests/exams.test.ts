import { describe, expect, it } from "vitest";
import { examYear, formatProtocol, retentionDate } from "../src/utils/retention";
import { sniffDicom, sniffImageKind } from "../src/utils/uploadMagic";

describe("retenção e protocolo", () => {
  it("calcula vencimento para 5 anos mantendo o mês/dia", () => {
    expect(retentionDate("2026-12-09T10:00:00.000Z", 5)).toBe("2031-12-09");
  });

  it("formata protocolo com seis dígitos", () => {
    expect(formatProtocol(2026, 1)).toBe("RX-2026-000001");
    expect(formatProtocol(2026, 12345)).toBe("RX-2026-012345");
  });

  it("extrai o ano do exame", () => {
    expect(examYear(new Date("2026-12-09T10:00:00.000Z"))).toBe(2026);
  });
});

describe("detecção por assinatura de bytes", () => {
  it("reconhece JPEG pela assinatura SOF", () => {
    expect(sniffImageKind(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]))).toBe("jpeg");
  });

  it("reconhece PNG pela assinatura oito bytes", () => {
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);
    expect(sniffImageKind(png)).toBe("png");
  });

  it("rejeita bytes desconhecidos", () => {
    expect(sniffImageKind(Buffer.from([1, 2, 3]))).toBeNull();
  });

  it("reconhece DICOM pelo preâmbulo DICM", () => {
    const dicom = Buffer.alloc(132);
    dicom.write("DICM", 128, "ascii");
    expect(sniffDicom(dicom)).toBe(true);
    expect(sniffDicom(Buffer.alloc(132))).toBe(false);
  });
});
