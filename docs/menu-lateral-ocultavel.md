# Menu lateral ocultável — VetRaioX

Pedido do Wilquer (10/12/2026): "coloque o menu lateral ocultavel, esse menu
horizontal rolavel nao é usual". A navegação mobile era uma bottom nav fixa
com 4 primários + botão "Mais" (bottom-sheet); no desktop, uma sidebar fixa
sempre expandida.

## O que mudou

### Mobile (<md)
- **Menu lateral ocultável:** botão hambúrguer de 44px no canto esquerdo do
  header (`aria-label="Abrir menu"`, `aria-expanded`), que abre um drawer
  lateral esquerdo deslizante (`w-[80vw]`, máx. `max-w-xs`) com **todos** os
  itens de navegação do usuário (respeitando roles, como antes), selo/marca
  VetView no topo, badge de pendências na "Fila offline" e rodapé com nome,
  papel e botão **Sair**.
- **Fechar:** botão X de 44px (com foco automático ao abrir), toque no
  overlay escurecido, tecla **Esc** e ao navegar para qualquer item. Enquanto
  aberto, o scroll do fundo fica travado. Animação de slide de 0,25s, anulada
  por `prefers-reduced-motion`.
- **Bottom nav removida** — não existe mais nenhuma navegação fixa embaixo e
  nenhum menu horizontal rolável em nenhuma largura. O `padding-bottom`
  extra do `<main>` (`.pb-bottom-nav`) foi removido junto.
- **FAB "Novo exame" mantido**, reposicionado para o canto inferior direito
  acima apenas da safe-area (`bottom: calc(var(--safe-bottom) + 1rem)`),
  sem bottom nav por baixo. Continua escondido em `/exames/novo`.
- **Header continua** sticky e compacto, com status Online/Offline e
  pendências — só ganhou o hambúrguer. O botão "Sair" do header passa a
  aparecer só em `md+` (no mobile ele mora no rodapé do drawer).

### Desktop (md+)
- **Sidebar recolhível:** botão de 44px no rodapé da sidebar
  ("Recolher menu" / "Expandir menu", com `aria-expanded`) — recolhida, a
  sidebar fica com 76px e mostra só os ícones (com `title`/`aria-label` e
  badge de pendências na "Fila offline"). O estado é só em memória, não
  persiste entre reloads.

### Ajuste correlato
- A barra de ações sticky do detalhe do exame (`ExamDetail.tsx`) descia
  4,5rem para ficar acima da bottom nav; agora fica só acima da safe-area.

## Arquivos alterados
- `apps/web/src/layouts/AppShell.tsx` — drawer mobile, remoção da bottom
  nav e do "Mais", sidebar recolhível, FAB reposicionado.
- `apps/web/src/index.css` — removido `.pb-bottom-nav`; adicionada a
  transição `.drawer-panel`.
- `apps/web/src/pages/exams/ExamDetail.tsx` — offset da barra sticky.
- `docs/menu-lateral-ocultavel.md` — este documento.

## O que NÃO mudou
Paleta e identidade VetView, cards, visualizador DICOM, formulários,
backend, roles e API. As tabelas em `overflow-x-auto` que restam são só
tabelas de dados em `md+` (escondidas no mobile, onde viram cards) e os
thumbnails do exame com scroll horizontal e snap — nenhum deles é navegação.

## Como testar
1. `npm run typecheck && npm run build` em `apps/web`.
2. Subir o build (`vite preview`) em modo demo e entrar com
   `admin@vet.com` (qualquer senha).
3. Em 375px/390px: o hambúrguer abre o drawer; fechar com X, overlay, Esc
   e navegando para um item; `scrollWidth === innerWidth` em `/`, `/exames`
   e `/login`; FAB visível em `/exames` sem cobrir conteúdo.
4. Em 1024px: o hambúrguer some, a sidebar mede ~240px expandida e ~76px
   recolhida, e o botão recolher/expandir funciona.

## Validação (10/12/2026)
- `npm run typecheck`: OK, zero erros. `npm run build`: OK (Vite 5.4.21).
- Playwright + Chromium headless sobre o build (`/tmp/menu-test.mjs`,
  screenshots em `/tmp/menu-shots/`): 17/18 checks passaram. O único
  "fail" foi do próprio teste — contava `nav[aria-label="Navegação
  principal"]` e achou 2, que são a sidebar desktop (escondida no mobile)
  e o drawer; confirmado por grep que não existe mais nenhum elemento de
  navegação fixa embaixo (`fixed inset-x-0 bottom-0` = 0 ocorrências).
- Screenshots conferidos visualmente: home 375px (hambúrguer + marca +
  FAB), drawer aberto (marca, 15 itens, rodapé Admin/Sair) e sidebar
  recolhida em 1024px (só ícones).

## Pendente
- Teste em aparelho físico (gesto de deslizar para fechar o drawer não foi
  implementado — fechar é por X, overlay, Esc ou navegação).
- O documento `docs/mobile-ux-30-leis.md` ainda descreve a bottom nav
  antiga (é o registro histórico daquela entrega); atualizar o mapa das
  leis 1, 3, 9, 25 e 29 numa próxima passada, se fizer sentido.
- Ícones da navegação ainda são poucos glifos reutilizados (mesmo de antes).
