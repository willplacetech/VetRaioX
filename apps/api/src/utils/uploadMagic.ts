export type RasterKind = "jpeg" | "png";

export function sniffImageKind(buffer: Buffer): RasterKind | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }
  return null;
}

export function sniffDicom(buffer: Buffer): boolean {
  return buffer.length >= 132 && buffer.subarray(128, 132).toString("ascii") === "DICM";
}

export function extensionForKind(kind: RasterKind, originalName: string): string {
  const ext = originalName.split(".").pop()?.toLowerCase();
  if (kind === "jpeg") return ext === "jpg" || ext === "jpeg" ? ext : "jpg";
  return "png";
}
