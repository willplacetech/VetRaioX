# Identidade VetView — estilização do app pelo logo

Branch: `mimo/identidade-vetview` (a partir da `master` com a adaptação mobile).
Nada de backend, roles, API ou textos de negócio foi alterado — só visual/identidade.
Nenhum push/merge feito.

## Fonte da identidade

Selo oficial em `apps/web/public/WhatsApp-Image-2026-12-09-at-16.20.18.jpeg`
(1254×1254): selo circular em fundo preto com símbolo de radiação em
verde-água/azul-petróleo e patinha no centro, nome em script
"Gabriel P. Faez", "RADIOLOGIA VETERINÁRIA", "VET VIEW" (VET em cinza
escuro, VIEW em blocos teal/azul), slogan "PRECISÃO • IMAGEM • CONFIANÇA"
e duas miniaturas de raio-x (tórax e joelho).

Variantes na raiz do repo (não usadas no app — o selo principal cobre
tudo): `...16.20.19.jpeg` (só VET VIEW, fundo preto) e `...16.20.20.jpeg`
(versão "MÉDICO VETERINÁRIO", fundo branco).

## Paleta exata (amostrada da imagem com PIL, não chutada)

Amostras do selo:

| Uso | Hex amostrado | Origem |
|---|---|---|
| Teal claro do símbolo | `#0182a2` | lâmina superior do símbolo de radiação |
| Teal médio | `#036c8a` | lâmina superior (2ª amostra) |
| Azul-petróleo escuro | `#035472` | lâmina esquerda |
| Teal | `#02748f` | lâmina direita |
| Azul bloco VIEW "i" | `#024c79` | bloco "i" de VIEW |
| Teal bloco VIEW "E" | `#016b79` | bloco "E" de VIEW |
| Azul bloco VIEW "W" | `#00517c` | bloco "W" de VIEW |
| Cinza-azulado do nome | `#1c2329` | script "Gabriel P. Faez" |

Tokens no `tailwind.config.js` (escala `brand`, derivada do gradiente
`#0182a2 → #035472`):

| Token | Hex | Branco-sobre-tom (WCAG) |
|---|---|---|
| brand-50 | `#edf7f8` | fundo claro |
| brand-100 | `#d6ecef` | fundo de badge |
| brand-200 | `#aed9df` | — |
| brand-300 | `#7ec2cb` | — |
| brand-400 | `#3da2b0` | — |
| brand-500 | `#0b7d8c` | 4.85:1 |
| brand-600 | `#0a6b7d` | 6.15:1 — **primário (botões, links, FAB)** |
| brand-700 | `#095a68` | 7.85:1 — hover, texto sobre claro |
| brand-800 | `#073f4e` | 11.48:1 — sidebar, theme-color, fundo dos ícones |
| brand-900 | `#062f3b` | 14.21:1 |
| brand-950 | `#04222b` | — |

Acento `accent` (azul dos blocos VIEW): 500 `#0e7490`, 600 `#036c8a`
(5.97:1), 700 `#024c79` (9.08:1), 800 `#00517c`. Texto escuro `ink`
`#101820` (17.89:1 sobre branco).

O verde antigo **morreu**: `#166534` / `#14532d` / `#15803d` não existem
mais em nenhum token, CSS ou componente (só citados no comentário do
script de ícones, como registro do que foi removido). Foco visível
(`:focus-visible`) agora é `#0a6b7d`.

## Onde cada cor é usada

- **brand-600** — botões primários (`.btn-primary`), FAB "Novo exame",
  links, barra do gráfico do Dashboard, anel do thumbnail selecionado.
- **brand-700** — hover dos primários, texto de destaque (`text-brand-700`).
- **brand-800** — sidebar desktop, fundo dos ícones PWA, `theme-color`.
- **brand-50** — fundo das telas de auth (`bg-brand-50`) e do `body`,
  fundo de badges/avisos.
- **brand-100/200** — bordas e fundos suaves de avisos e da marca no header.
- **ink `#101820`** — "VET" do wordmark e títulos escuros.
- **accent** — disponível para destaques secundários; ainda sem uso direto
  em componente (os blocos VIEW do selo já carregam o azul).

## Onde o logo aparece

- **Header mobile** (`AppShell`): símbolo SVG em selo circular branco
  32px + wordmark "VET**VIEW**" (VET em `ink`, VIEW em `brand-600`).
- **Sidebar desktop** (`AppShell`): símbolo SVG 44px em selo circular +
  "VETVIEW" + subtítulo "Radiologia Veterinária".
- **Login**: selo original completo em círculo branco 112px (classe
  `.logo-seal` em `index.css` — recorta o fundo preto do JPEG) +
  "VETVIEW" + "Radiologia Veterinária — Gabriel P. Faez" +
  "Precisão • Imagem • Confiança".
- **Recuperar/Redefinir senha**: símbolo SVG 64px acima do card.
- **Instalar app**: selo original 56px + "VETVIEW" + nome e slogan.
- **Notificação de sincronização**: título "VetView — Sincronização".

A imagem inteira nunca é esticada: o selo aparece sempre dentro de
contêiner circular branco (`.logo-seal`, `object-fit: cover`).

## Símbolo SVG simplificado

`apps/web/public/brand/vetview-mark.svg` — releitura simplificada do
símbolo do selo (trifólio de radiação com gradiente `#0182a2 → #035472`,
anel e patinha em `#101820` sobre branco). Não é um logo novo: são as
mesmas formas e cores do selo, sem o texto, para caber em tamanhos
pequenos onde o JPEG ficaria ilegível. Conferido renderizado em PNG
antes de usar.

## Ícones PWA

`apps/web/scripts/generate-icons.mjs` reescrito: compõe os ícones a
partir de `vetview-mark.svg` sobre fundo petróleo `#073f4e`
(`icon-192.png`, `icon-512.png` com o símbolo a 96%; `maskable-512.png`
a 68%, dentro da zona segura). Regenerados com `npm run icons` (sharp).
Favicon e apple-touch-icon já apontavam para `icon-192.png`, então passam
a usar o novo ícone automaticamente. Manifesto (`vite.config.ts`):
`name` "VetView — Radiologia Veterinária", `short_name` "VetView",
`theme_color` `#073f4e`, `background_color` `#edf7f8`.
`index.html`: `theme-color` `#073f4e`, título "VetView — Radiologia
Veterinária", `body` em `bg-brand-50`.

## Nome do produto

O nome visível passou de "VetX-Ray" para **"VetView"** (o nome do selo),
no header, sidebar, login, instalar, manifesto, título da página e
notificação. Nomes internos (repo, pacotes, chaves de cache/storage
`vetxray_*`) não foram tocados.

## Arquivos alterados

- `apps/web/tailwind.config.js` — paleta `brand`/`accent`/`ink`.
- `apps/web/src/index.css` — `.logo-seal`, foco `#0a6b7d`.
- `apps/web/index.html` — theme-color, título, fundo.
- `apps/web/vite.config.ts` — manifesto PWA VetView.
- `apps/web/src/layouts/AppShell.tsx` — marca na sidebar e no header mobile.
- `apps/web/src/pages/auth/Login.tsx` — selo + wordmark + slogan.
- `apps/web/src/pages/auth/ForgotPassword.tsx` — marca + fundo brand-50.
- `apps/web/src/pages/auth/ResetPassword.tsx` — marca + fundo brand-50.
- `apps/web/src/pages/install/InstallApp.tsx` — cartão da marca + título.
- `apps/web/src/context/OfflineContext.tsx` — "VetView — Sincronização".
- `apps/web/scripts/generate-icons.mjs` — ícones a partir do símbolo.
- `apps/web/public/icons/icon-192.png`, `icon-512.png`, `maskable-512.png` — regenerados.
- `apps/web/public/brand/vetview-mark.svg` — novo.
- `docs/identidade-vetview.md` — este documento.

## Validação

- `npm run typecheck` em `apps/web`: **OK, zero erros**.
- `npm run build` em `apps/web`: **OK** (Vite 5.4.21, PWA com 12 entradas em precache).
- **Visual com Playwright + Chromium headless** sobre o build (`vite preview`):
  rotas `/login`, `/`, `/exames`, `/instalar` em **375px e 390px** —
  `scrollWidth === innerWidth` em todas (**zero rolagem horizontal**),
  selo do login carregado (1254×1254 natural), marca no header e bottom
  nav presentes, `theme-color #073f4e`. Screenshots conferidos
  visualmente (login com selo + wordmark, home com marca/FAB teal,
  instalar com cartão da marca). Screenshots em `/tmp/vv-375-*.png` e
  `/tmp/vv-390-*.png` (não commitados).
- Erro de console `ERR_FAILED` nas rotas do app sem backend é pré-existente
  (chamada à API em modo demo, sem back) — não foi introduzido aqui.

## Pendente

- Testar em aparelho físico (ícone na tela inicial do Android/iOS e
  splash do PWA com o novo ícone) — só emulador headless até aqui.
- As telas administrativas secundárias (Auditoria, Integrações, Retenção)
  continuam com o layout anterior; herdaram a paleta nova, mas não
  receberam nenhum elemento de marca.
- O selo de 56px na tela de instalar deixa o texto do selo bem pequeno;
  se incomodar, trocar ali pelo símbolo SVG + wordmark, como no header.
