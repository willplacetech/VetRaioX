# Adaptação mobile do VetRaioX — as 30 leis de UX/UI

Branch: `mimo/mobile-ux-30-leis` (a partir da `master`, commit `a5d055b`).
Data: 10/12/2026.

**Premissa do produto: uso 90% mobile.** Mobile-first de verdade: o layout base é
o de celular (375/390px) e o desktop (`md+`) é o secundário. Nada que só funcione
bem no desktop ficou sem equivalente mobile (tabela → card, hover → toque).
Nenhuma regra de negócio, role ou API foi alterada. Nenhuma dependência nova.

## Mapa lei → mudança → arquivo

| # | Lei | Mudança | Arquivo(s) |
|---|-----|---------|-----------|
| 1 | Jakob — padrões familiares | Bottom nav, FAB, cards e bottom-sheet, padrões que o usuário já conhece de outros apps | `src/layouts/AppShell.tsx`, `src/components/ui.tsx` |
| 2 | Fitts — alvos grandes e perto do polegar | FAB 56px, botões `.btn` com `min-height: 44px` e `min-width: 44px`, ações primárias full-width no mobile | `src/index.css`, `src/layouts/AppShell.tsx`, listas e formulários |
| 3 | Hick — poucas opções | Bottom nav com 4 primários + "Mais"; restante no drawer | `src/layouts/AppShell.tsx` |
| 4 | Miller — chunking | Controles do DICOM agrupados por função (Zoom / Janela / Nível); dados do exame em seções | `src/components/dicom/DicomViewer.tsx`, `src/pages/exams/ExamDetail.tsx` |
| 5 | Tesler — complexidade no sistema | Busca com debounce de 250 ms já existente mantida; paginação e defaults sensatos mantidos; nada novo a digitar no mobile | `src/pages/exams/ExamsList.tsx` |
| 6 | Doherty Threshold — feedback < 400 ms | `Spinner` imediato mantido; novo componente `Skeleton` com `role="status"` para feedback instantâneo; upload offline confirma na hora | `src/components/ui.tsx`, `src/pages/exams/ExamDetail.tsx` |
| 7 | Zeigarnik — incompleto visível | Badge de pendências no header e na bottom nav ("Mais"); exame sem laudo usa badge âmbar | `src/layouts/AppShell.tsx`, `src/pages/exams/ExamsList.tsx` |
| 8 | Von Restorff — destaque no crítico | CTA primário verde cheio e full-width no mobile; status crítico (vencido, retenção legal) em vermelho com texto, não só cor | `src/pages/exams/ExamsList.tsx`, `src/pages/Dashboard.tsx` |
| 9 | Serial Position — primeiro/último = mais usados | Ordem da bottom nav: Início, Exames, Agenda, Pets, Mais | `src/layouts/AppShell.tsx` |
| 10 | Peak-End — fim da jornada bom | Confirmação após criar exame/upload já existia e foi mantida (navega ao detalhe/fila com mensagem de sucesso) | `src/pages/exams/ExamNew.tsx`, `src/pages/exams/ExamDetail.tsx` |
| 11 | Aesthetic-Usability — hierarquia limpa | Espaçamento consistente (`space-y-2/3/4`), cards com borda e sombra suave, títulos truncados | Todas as páginas alteradas |
| 12 | Goal-Gradient — progresso visível | Barra de cota/uso e progresso de sincronização visíveis no header e na Fila offline | `src/layouts/AppShell.tsx`, `src/pages/offline/OfflineQueue.tsx` |
| 13 | Pareto — otimizar os 3 fluxos | Ver exame, novo exame e agenda foram os fluxos testados visualmente em 375/390px | `src/pages/exams/*`, `src/pages/agenda/AgendaPage.tsx` |
| 14 | Parkinson — poucos campos por tela | Formulários em 1 coluna no mobile; botões Cancelar/Salvar empilham no mobile (`max-md:flex-col`) | `src/pages/exams/ExamNew.tsx`, `src/pages/agenda/AgendaPage.tsx`, `src/pages/finance/FinancePage.tsx` |
| 15 | Postel — tolerante na entrada | Busca aceita protocolo parcial (`type="search"`, `inputMode="search"`); selects com "Selecione..." | `src/pages/exams/ExamsList.tsx` |
| 16 | Occam — remover ruído | Tabelas escondidas no mobile (`hidden md:block`); cards mostram só 3–4 dados essenciais | Todas as listas |
| 17 | Chunking — agrupar dados | Detalhe do exame em seções (`sm:grid-cols-2 md:grid-cols-3`); metadados DICOM em `<details>` colapsado | `src/pages/exams/ExamDetail.tsx` |
| 18 | Proximidade Gestalt — rótulo junto do campo | `Field` mantém label acima do input e erro logo abaixo do campo (já existia, preservado) | `src/components/ui.tsx` |
| 19 | Similaridade — mesma ação, mesmo estilo | Todas as ações usam `.btn`/`.btn-secondary`/`.btn-primary`; cards de lista usam o mesmo `MobileCard` | `src/components/ui.tsx` (novo `MobileCard`) |
| 20 | Região Comum — cards delimitam | Um `MobileCard` por registro, com borda completa e separação clara | `src/components/ui.tsx`, todas as listas |
| 21 | Continuidade — scroll com snap | Thumbnails do exame em scroll horizontal com snap (`snap-x-scroll`, `scroll-snap-align: start`) | `src/index.css`, `src/pages/exams/ExamDetail.tsx` |
| 22 | Fechamento — bordas completas | Modal e drawer com bordas completas; bottom-sheet com alça visual; sem conteúdo cortado | `src/components/ui.tsx`, `src/layouts/AppShell.tsx` |
| 23 | Figura/Fundo — contraste da imagem | Canvas DICOM sobre fundo `slate-900`; overlay de ações com `bg-white/95` + blur | `src/components/dicom/DicomViewer.tsx`, `src/pages/exams/ExamDetail.tsx` |
| 24 | Prägnanz — formas simples | Ícones SVG inline estilo Lucide na navegação; nunca emoji | `src/layouts/AppShell.tsx` |
| 25 | Zona do Polegar — ações embaixo | Bottom nav, FAB e barra de ações sticky do exame na metade inferior; FAB escondido em `/exames/novo` para não cobrir o formulário | `src/layouts/AppShell.tsx`, `src/pages/exams/ExamDetail.tsx` |
| 26 | Alvo de toque 44px em tudo | Controles do viewer, fechar modal/drawer, thumbnails (≥64px, `w-24`), selects e links com `min-height: 44px` | `src/components/dicom/DicomViewer.tsx`, `src/components/ui.tsx`, `src/index.css` |
| 27 | Safe Area | `env(safe-area-inset-*)` no header, bottom nav, FAB e barra sticky; utilitários `.pt-safe/.pb-safe/.pb-bottom-nav`; `viewport-fit=cover` já existia e foi mantido | `src/index.css`, `src/layouts/AppShell.tsx`, `src/pages/exams/ExamDetail.tsx` |
| 28 | Revelação Progressiva | Metadados DICOM colapsados por padrão; filtros e seções secundárias em `<details>`; resto da navegação no "Mais" | `src/pages/exams/ExamDetail.tsx`, `src/layouts/AppShell.tsx` |
| 29 | Visibilidade do Estado | Header sticky com badge Online/Offline + "N pendente(s)"/"Sincronizando…"; badge também na bottom nav | `src/layouts/AppShell.tsx` |
| 30 | Acessibilidade WCAG | Contraste 4.5:1, `:focus-visible` global, `aria-label`/`aria-pressed`/`role="toolbar|dialog"`, `prefers-reduced-motion: reduce`, status nunca só por cor (texto junto) | `src/index.css`, `src/components/ui.tsx`, `src/components/dicom/DicomViewer.tsx` |

## O que mudou por tela

- **AppShell (todas as telas):** sidebar só em `md+`; no mobile, bottom nav fixa
  com Início, Exames, Agenda, Pets e Mais (drawer bottom-sheet com o restante e
  badge de pendências); header sticky compacto com Online/Offline + pendências;
  FAB "Novo exame" (admin/técnico) acima da bottom nav, respeitando safe-area,
  escondido em `/exames/novo`; `padding-bottom` no `<main>` para nada ficar
  atrás da nav.
- **Login:** card `w-full max-w-sm` (antes `w-80` fixo); inputs 16px no mobile
  (sem zoom forçado do iOS); botão Entrar full-width.
- **Dashboard:** cards 2 colunas no mobile; gráfico com `minmax()` + truncate
  (não estoura); fluxo operacional em lista numerada.
- **ExamsList / PetsList / TutorsList / ClinicsList / VetsList / UsersList /
  AgendaPage / FinancePage / OfflineQueue / PetDetail:** no mobile viram cards
  (`MobileCard`: título, subtítulo, badge de status, 3–4 dados, CTA 44px);
  tabela só em `md+`; busca e filtros em 1 coluna; botão primário full-width.
- **ExamDetail:** dados em seções; thumbnails em scroll horizontal com snap e
  alvo 96px; metadados DICOM colapsados; barra de ações sticky inferior no
  mobile (Enviar imagens / Abrir original / Remover); imagem não-DICOM com
  `max-h-[52svh]`.
- **DicomViewer:** controles 44px agrupados com `aria-label`; pinch-zoom com
  2 dedos, double-tap alterna 1x/2.5x, pan com 1 dedo (pointer events, sem
  quebrar o drag de mouse); canvas `h-[52svh]` no mobile, `max-h-[520px]` no
  desktop; `touch-action: none` no canvas para os gestos não brigarem com o
  scroll da página.
- **ExamNew / Agenda / Financeiro:** 1 coluna no mobile; botões primários
  full-width; `inputMode`/`autocomplete` adequados onde já existiam.
- **Modal (`ui.tsx`):** bottom-sheet no mobile (ancorado embaixo, alça visual,
  `max-h-[90svh]`, fechar com alvo 44px), centralizado no desktop.
- **index.css:** base 16px / line-height 1.5, `overflow-x: hidden` global,
  `touch-action: manipulation`, tokens `--tap-min/--safe-*`, utilitários de
  safe-area e snap-scroll, `:focus-visible`, `prefers-reduced-motion`.
- **index.html:** viewport com `viewport-fit=cover` e `theme-color` já
  existiam — conferidos, sem alteração. PWA intacto.

## Verificação (10/12/2026, modo demo, sem backend)

- `npm run build` (apps/web): **OK** — Vite 5.4.21, 91 módulos, sem erros.
- `npm run typecheck` (`tsc --noEmit`): **OK**, sem erros.
- Nenhuma dependência nova (lockfile revertido; só churn de `"peer": true`).
- Teste visual com Playwright + Chromium headless sobre o build (`vite preview`):
  rotas `/`, `/exames`, `/pets`, `/agenda`, `/exames/novo`, `/fila`, `/login`
  em **375px, 390px e 768px** — `scrollWidth === innerWidth` em todas
  (**zero rolagem horizontal**), bottom nav presente no mobile, sidebar só em
  `md+`.
- Interações testadas: drawer "Mais" abre e navega para Clínicas; FAB presente
  em `/exames` e ausente em `/exames/novo`; login renderiza sem overflow.
- Screenshots em `/tmp/vet-shots/` (não commitados): `375-home.png`,
  `375-exames.png`, `375-pets.png`, `375-agenda.png`, `375-exames-novo.png`,
  `375-fila.png`, `375-mais.png`, `375-clinicas.png`, `login-375/390/768.png`,
  `768-home.png`.

## Pendente / não testado

- **ExamDetail e DicomViewer com dados reais:** sem backend, a lista de exames
  vem vazia no modo demo — o viewer (pinch/double-tap/pan) e a barra sticky
  foram validados por build + typecheck + inspeção de código, **não** com
  imagem DICOM real no celular. Re-testar com backend ou exame de teste.
- **Cards com dados reais:** os `MobileCard`s foram validados em código; a
  renderização com linhas reais (nomes longos, etc.) ainda não foi vista —
  `truncate` protege contra estouro.
- **Tabelas admin secundárias** (Auditoria, Integrações, Retenção) mantêm o
  `overflow-x-auto` dentro do card no mobile — fora do escopo crítico
  (90% mobile = fluxos de exame/agenda), ficam para uma próxima passada.
- **Teste em aparelho físico** (iOS Safari / Android Chrome, notch, safe-area
  real) ainda não feito — só emulador headless.
- Ícones do drawer "Mais" reutilizam poucos glifos (casa/arquivo/pata) — cosmético.
