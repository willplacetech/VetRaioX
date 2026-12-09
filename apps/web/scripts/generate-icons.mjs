import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const outDir = fileURLToPath(new URL("../public/icons/", import.meta.url));
mkdirSync(outDir, { recursive: true });
const target = (name) => `${outDir}/${name}`;

const svg = (size, padded) => {
  const pad = padded ? Math.round(size * 0.22) : 0;
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - pad;
  const fontSize = Math.round(size * (padded ? 0.34 : 0.42));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="#14532d"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="#f0f9f4"/>
  <text x="${cx}" y="${cy + fontSize * 0.36}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="${fontSize}" fill="#14532d">VX</text>
  <path d="M${size * 0.28} ${size * 0.72} L${size * 0.42} ${size * 0.58} M${size * 0.72} ${size * 0.28} L${size * 0.58} ${size * 0.42}" stroke="#166534" stroke-width="${Math.max(4, size * 0.025)}" stroke-linecap="round"/>
</svg>`;
};

await sharp(Buffer.from(svg(192, false))).png().toFile(target("icon-192.png"));
await sharp(Buffer.from(svg(512, false))).png().toFile(target("icon-512.png"));
await sharp(Buffer.from(svg(512, true))).png().toFile(target("maskable-512.png"));

console.log("Ícones PWA gerados em apps/web/public/icons");
