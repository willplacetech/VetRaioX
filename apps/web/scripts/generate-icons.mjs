import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

// Ícones PWA gerados a partir do símbolo oficial VetView
// (apps/web/public/brand/vetview-mark.svg — versão simplificada em SVG do
// símbolo de radiação + patinha do selo, nas cores amostradas do logo).
// Fundo petróleo escuro (brand-800 #073f4e), igual ao theme-color.
// O antigo "VX" verde (#14532d/#166534) foi removido.
const outDir = fileURLToPath(new URL("../public/icons/", import.meta.url));
mkdirSync(outDir, { recursive: true });
const target = (name) => `${outDir}/${name}`;

const markSvg = readFileSync(
  new URL("../public/brand/vetview-mark.svg", import.meta.url),
  "utf8"
);
const markInner = markSvg
  .replace(/<svg[^>]*>/, "")
  .replace(/<\/svg>/, "");

const iconSvg = (size, markScale) => {
  const m = Math.round(size * markScale);
  const offset = Math.round((size - m) / 2);
  const scale = m / 200;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="#073f4e"/>
  <g transform="translate(${offset} ${offset}) scale(${scale})">${markInner}</g>
</svg>`;
};

await sharp(Buffer.from(iconSvg(192, 0.96))).png().toFile(target("icon-192.png"));
await sharp(Buffer.from(iconSvg(512, 0.96))).png().toFile(target("icon-512.png"));
// Maskable: símbolo menor (68%) para respeitar a zona segura de corte.
await sharp(Buffer.from(iconSvg(512, 0.68))).png().toFile(target("maskable-512.png"));

console.log("Ícones PWA VetView gerados em apps/web/public/icons");
