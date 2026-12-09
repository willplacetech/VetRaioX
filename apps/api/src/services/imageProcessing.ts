import sharp from "sharp";

export interface RasterProcessResult {
  thumb: Buffer;
  web: Buffer;
  width: number | null;
  height: number | null;
}

export async function processRaster(buffer: Buffer): Promise<RasterProcessResult> {
  const metadata = await sharp(buffer).metadata();
  const [thumb, web] = await Promise.all([
    sharp(buffer)
      .rotate()
      .resize(320, 320, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 70 })
      .toBuffer(),
    sharp(buffer)
      .rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer(),
  ]);

  return {
    thumb,
    web,
    width: metadata.width ?? null,
    height: metadata.height ?? null,
  };
}
