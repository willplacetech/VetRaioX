import { useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useOffline } from "../context/OfflineContext";
import { ROLE_LABELS, type UserRole } from "@vet/shared";
import { Badge } from "../components/ui";

interface NavItem {
  to: string;
  label: string;
  roles: UserRole[];
  icon: ReactNode;
}

function Icon({ d, filled }: { d: string; filled?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? 0 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

const ICONS = {
  home: <Icon d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z" />,
  exams: <Icon d="M9 3h6v4H9zM7 7h10a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zm3 7h4M9 13h6" />,
  agenda: <Icon d="M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />,
  paw: <Icon d="M12 13.5c2.8 0 5.5 2.1 5.5 4.5 0 1.5-1 2.5-2.5 2.5-1 0-1.8-.6-2.4-1.4-.4-.5-.9-.8-1.6-.8s-1.2.3-1.6.8C8.8 20 8 20.5 7 20.5c-1.5 0-2.5-1-2.5-2.5 0-2.4 2.7-4.5 5.5-4.5zM6.5 9.5a1.8 2.3 0 1 0 0-4.6 1.8 2.3 0 0 0 0 4.6zM17.5 9.5a1.8 2.3 0 1 0 0-4.6 1.8 2.3 0 0 0 0 4.6zM12 11.5a2 2.6 0 1 0 0-5.2 2 2.6 0 0 0 0 5.2z" />,
  plus: <Icon d="M12 5v14M5 12h14" />,
  menu: <Icon d="M4 7h16M4 12h16M4 17h16" />,
  close: <Icon d="M6 6l12 12M18 6 6 18" />,
  chevronLeft: <Icon d="M15 5l-7 7 7 7" />,
  chevronRight: <Icon d="M9 5l7 7-7 7" />,
};

const navItems: NavItem[] = [
  { to: "/", label: "Início", roles: ["admin", "tecnico", "veterinario"], icon: ICONS.home },
  { to: "/exames", label: "Exames", roles: ["admin", "tecnico", "veterinario"], icon: ICONS.exams },
  { to: "/agenda", label: "Agenda", roles: ["admin", "tecnico", "veterinario"], icon: ICONS.agenda },
  { to: "/pets", label: "Pets", roles: ["admin", "tecnico", "veterinario"], icon: ICONS.paw },
  { to: "/clinicas", label: "Clínicas", roles: ["admin", "tecnico", "veterinario"], icon: ICONS.home },
  { to: "/vets", label: "Veterinários", roles: ["admin", "tecnico", "veterinario"], icon: ICONS.exams },
  { to: "/tutores", label: "Tutores", roles: ["admin", "tecnico", "veterinario"], icon: ICONS.paw },
  { to: "/retencao", label: "Retenção", roles: ["admin"], icon: ICONS.exams },
  { to: "/auditoria", label: "Auditoria", roles: ["admin"], icon: ICONS.exams },
  { to: "/financeiro", label: "Financeiro", roles: ["admin"], icon: ICONS.exams },
  { to: "/integracoes", label: "Integrações", roles: ["admin"], icon: ICONS.exams },
  { to: "/fila", label: "Fila offline", roles: ["admin", "tecnico", "veterinario"], icon: ICONS.agenda },
  { to: "/usuarios", label: "Usuários", roles: ["admin"], icon: ICONS.paw },
  { to: "/perfil", label: "Meu perfil", roles: ["admin", "tecnico", "veterinario"], icon: ICONS.paw },
  { to: "/instalar", label: "Instalar app", roles: ["admin", "tecnico", "veterinario"], icon: ICONS.plus },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const { online, pendingCount, syncing } = useOffline();
  const navigate = useNavigate();
  const location = useLocation();
  // Menu lateral ocultável (mobile): drawer deslizante da esquerda.
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Sidebar recolhível (desktop): só em memória, não persiste.
  const [collapsed, setCollapsed] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const handleLogout = async () => {
    setDrawerOpen(false);
    await logout();
    navigate("/login", { replace: true });
  };

  const visible = navItems.filter((item) => user && item.roles.includes(user.role));
  const canCreateExam = user?.role === "admin" || user?.role === "tecnico";

  // Fechar o drawer com Esc e travar o scroll do fundo enquanto aberto.
  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [drawerOpen]);

  // Fechar o drawer ao trocar de rota (navegar por um item também fecha,
  // pelo onClick de cada NavLink; isto cobre navegação por outros meios).
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  const navList = (onNavigate?: () => void, compact = false) => (
    <>
      {visible.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === "/"}
          title={compact ? item.label : undefined}
          aria-label={compact ? item.label : undefined}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex min-h-[44px] items-center gap-3 rounded-md py-2 text-sm transition-colors ${
              compact ? "relative justify-center px-2" : "whitespace-nowrap px-4"
            } ${isActive ? "bg-brand-600 font-medium text-white" : "text-brand-50 hover:bg-brand-600/60"}`
          }
        >
          <span aria-hidden="true" className="shrink-0">{item.icon}</span>
          {!compact && <span className="truncate">{item.label}</span>}
          {!compact && item.to === "/fila" && pendingCount > 0 && (
            <span className="ml-auto rounded-full bg-amber-300 px-2 py-0.5 text-xs font-semibold text-amber-900">
              {pendingCount}
            </span>
          )}
          {compact && item.to === "/fila" && pendingCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-300 px-1 text-[10px] font-bold text-amber-900">
              {pendingCount}
            </span>
          )}
        </NavLink>
      ))}
    </>
  );

  return (
    <div className="min-h-screen md:flex">
      {/* Sidebar desktop — visível em md+, recolhível para só ícones */}
      <aside
        className={`hidden bg-brand-800 text-white transition-[width] duration-300 ease-out md:flex md:min-h-screen md:flex-col ${
          collapsed ? "md:w-[76px]" : "md:w-60"
        }`}
      >
        <div className={`flex items-center gap-3 px-4 py-4 ${collapsed ? "justify-center px-2" : ""}`}>
          <span className="logo-seal h-11 w-11 shrink-0 ring-2 ring-white/25">
            <img src="/brand/vetview-mark.svg" alt="" aria-hidden="true" />
          </span>
          {!collapsed && (
            <span className="min-w-0">
              <span className="block text-lg font-bold leading-tight tracking-wide">
                VET<span className="text-brand-300">VIEW</span>
              </span>
              <span className="block truncate text-[11px] leading-tight text-brand-200">
                Radiologia Veterinária
              </span>
            </span>
          )}
        </div>
        <nav className="flex flex-col gap-1 px-2" aria-label="Navegação principal">
          {navList(undefined, collapsed)}
        </nav>
        <div className="mt-auto px-2 pb-4 pt-2">
          <button
            type="button"
            onClick={() => setCollapsed((current) => !current)}
            aria-label={collapsed ? "Expandir menu lateral" : "Recolher menu lateral"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expandir menu" : "Recolher menu"}
            className="tap-target w-full rounded-md text-brand-50 hover:bg-brand-600/60"
          >
            <span aria-hidden="true">{collapsed ? ICONS.chevronRight : ICONS.chevronLeft}</span>
            {!collapsed && <span className="ml-2 text-sm">Recolher menu</span>}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header compacto sticky com estado sempre visível (lei 29) */}
        <header className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b bg-white px-4 py-2 pt-safe">
          <div className="flex min-w-0 items-center gap-2">
            {/* Hambúrguer — só no mobile, abre o menu lateral ocultável */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Abrir menu"
              aria-expanded={drawerOpen}
              aria-controls="menu-lateral"
              className="tap-target -ml-2 rounded-md text-slate-700 hover:bg-slate-100 md:hidden"
            >
              <span aria-hidden="true">{ICONS.menu}</span>
            </button>
            <span className="flex min-w-0 items-center gap-2 md:hidden">
              <span className="logo-seal h-8 w-8 shrink-0">
                <img src="/brand/vetview-mark.svg" alt="" aria-hidden="true" />
              </span>
              <span className="truncate text-base font-bold tracking-wide text-ink">
                VET<span className="text-brand-600">VIEW</span>
              </span>
            </span>
            <div className="hidden min-w-0 md:block">
              <div className="truncate text-sm font-semibold text-slate-800">{user?.name}</div>
              <div className="text-xs text-slate-500">{user ? ROLE_LABELS[user.role] : ""}</div>
            </div>
            <Badge tone={online ? "green" : "red"}>{online ? "Online" : "Offline"}</Badge>
            {pendingCount > 0 && (
              <Badge tone="blue">
                {syncing ? "Sincronizando…" : `${pendingCount} pendente(s)`}
              </Badge>
            )}
          </div>
          <button
            onClick={handleLogout}
            className="btn-secondary hidden shrink-0 text-sm md:inline-flex"
            aria-label="Sair da conta"
          >
            Sair
          </button>
        </header>

        <main className="p-4 md:p-6">
          <Outlet />
        </main>
      </div>

      {/* FAB "Novo exame" — zona do polegar, acima da safe-area (leis 2, 25, 27).
          Escondido na própria tela de criação (já está criando) para não cobrir o formulário. */}
      {canCreateExam && location.pathname !== "/exames/novo" && (
        <button
          type="button"
          onClick={() => navigate("/exames/novo")}
          aria-label="Novo exame"
          className="fixed bottom-[calc(var(--safe-bottom)+1rem)] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg hover:bg-brand-700 focus-visible:outline-2 md:hidden"
        >
          <span className="h-6 w-6" aria-hidden="true">{ICONS.plus}</span>
        </button>
      )}

      {/* Menu lateral ocultável (mobile) — drawer da esquerda com overlay.
          Sem bottom nav e sem menu horizontal rolável: a navegação mora aqui. */}
      <div
        data-open={drawerOpen}
        className={`drawer-root fixed inset-0 z-50 md:hidden ${drawerOpen ? "" : "pointer-events-none"}`}
      >
        <div
          className={`drawer-overlay absolute inset-0 bg-slate-900/40 ${
            drawerOpen ? "opacity-100" : "opacity-0"
          }`}
          onClick={() => setDrawerOpen(false)}
        />
        <aside
          id="menu-lateral"
          role="dialog"
          aria-modal="true"
          aria-label="Menu principal"
          className={`drawer-panel absolute inset-y-0 left-0 flex w-[80vw] max-w-xs flex-col bg-brand-800 text-white shadow-xl ${
            drawerOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex items-center gap-3 px-4 pb-3 pt-[calc(var(--safe-top)+0.75rem)]">
            <span className="logo-seal h-11 w-11 shrink-0 ring-2 ring-white/25">
              <img src="/brand/vetview-mark.svg" alt="" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold leading-tight tracking-wide">
                VET<span className="text-brand-300">VIEW</span>
              </span>
              <span className="block truncate text-[11px] leading-tight text-brand-200">
                Radiologia Veterinária
              </span>
            </span>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Fechar menu"
              className="tap-target shrink-0 rounded-md text-brand-50 hover:bg-brand-600/60"
            >
              <span aria-hidden="true">{ICONS.close}</span>
            </button>
          </div>
          <nav
            className="flex flex-1 flex-col gap-1 overflow-y-auto px-2 pb-2"
            aria-label="Navegação principal"
          >
            {navList(() => setDrawerOpen(false))}
          </nav>
          <div className="border-t border-white/15 px-4 pb-[calc(var(--safe-bottom)+0.75rem)] pt-3">
            <div className="truncate text-sm font-semibold">{user?.name}</div>
            <div className="mb-2 text-xs text-brand-200">{user ? ROLE_LABELS[user.role] : ""}</div>
            <button
              type="button"
              onClick={handleLogout}
              className="tap-target w-full rounded-md bg-white/10 text-sm font-medium text-white hover:bg-white/20"
            >
              Sair
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
