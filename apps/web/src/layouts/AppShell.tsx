import { useState, type ReactNode } from "react";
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
  more: <Icon d="M5 12h.01M12 12h.01M19 12h.01" filled />,
  plus: <Icon d="M12 5v14M5 12h14" />,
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

// Lei 3 (Hick) + lei 9 (Serial Position): 4 primários + "Mais".
// Primeiro (Início) e último primário (Exames→ ordem: Início, Exames, Agenda, Pets).
const PRIMARY_ROUTES = ["/", "/exames", "/agenda", "/pets"];

export default function AppShell() {
  const { user, logout } = useAuth();
  const { online, pendingCount, syncing } = useOffline();
  const navigate = useNavigate();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const visible = navItems.filter((item) => user && item.roles.includes(user.role));
  const primary = visible.filter((item) => PRIMARY_ROUTES.includes(item.to));
  const more = visible.filter((item) => !PRIMARY_ROUTES.includes(item.to));
  const canCreateExam = user?.role === "admin" || user?.role === "tecnico";

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-[44px] items-center gap-3 whitespace-nowrap rounded-md px-4 py-2 text-sm transition-colors ${
      isActive ? "bg-brand-600 font-medium text-white" : "text-brand-50 hover:bg-brand-600/60"
    }`;

  return (
    <div className="min-h-screen md:flex">
      {/* Sidebar desktop — escondida no mobile (lei 1/3) */}
      <aside className="hidden bg-brand-800 text-white md:block md:w-60 md:min-h-screen">
        <div className="flex items-center gap-3 px-4 py-4">
          <span className="logo-seal h-11 w-11 shrink-0 ring-2 ring-white/25">
            <img src="/brand/vetview-mark.svg" alt="" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-lg font-bold leading-tight tracking-wide">
              VET<span className="text-brand-300">VIEW</span>
            </span>
            <span className="block text-[11px] leading-tight text-brand-200">
              Radiologia Veterinária
            </span>
          </span>
        </div>
        <nav className="flex flex-col gap-1 px-2" aria-label="Navegação principal">
          {visible.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === "/"} className={navLinkClass}>
              <span aria-hidden="true">{item.icon}</span>
              {item.label}
              {item.to === "/fila" && pendingCount > 0 && (
                <span className="ml-auto rounded-full bg-amber-300 px-2 py-0.5 text-xs font-semibold text-amber-900">
                  {pendingCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header compacto sticky com estado sempre visível (lei 29) */}
        <header className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b bg-white px-4 py-2 pt-safe">
          <div className="flex min-w-0 items-center gap-2">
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
          <button onClick={handleLogout} className="btn-secondary shrink-0 text-sm" aria-label="Sair da conta">
            Sair
          </button>
        </header>

        <main className="p-4 pb-bottom-nav md:p-6 md:pb-6">
          <Outlet />
        </main>
      </div>

      {/* FAB "Novo exame" — zona do polegar, acima da bottom nav (leis 2, 25, 27).
          Escondido na própria tela de criação (já está criando) para não cobrir o formulário. */}
      {canCreateExam && location.pathname !== "/exames/novo" && (
        <button
          type="button"
          onClick={() => navigate("/exames/novo")}
          aria-label="Novo exame"
          className="fixed bottom-[calc(4.5rem+var(--safe-bottom)+0.75rem)] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg hover:bg-brand-700 focus-visible:outline-2 md:hidden"
        >
          <span className="h-6 w-6" aria-hidden="true">{ICONS.plus}</span>
        </button>
      )}

      {/* Bottom navigation mobile — máx. 5 itens (leis 1, 3, 9, 25) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white pb-safe md:hidden"
        aria-label="Navegação principal"
      >
        <div className="grid grid-cols-5">
          {primary.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              aria-label={item.label}
              className={({ isActive }) =>
                `flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] leading-tight ${
                  isActive ? "font-semibold text-brand-700" : "text-slate-500"
                }`
              }
            >
              <span aria-hidden="true">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-label="Mais opções"
            aria-expanded={moreOpen}
            className="relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] leading-tight text-slate-500"
          >
            <span aria-hidden="true">{ICONS.more}</span>
            Mais
            {pendingCount > 0 && (
              <span className="absolute right-3 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-amber-900">
                {pendingCount}
              </span>
            )}
          </button>
        </div>
      </nav>

      {/* Drawer "Mais" — bottom-sheet com o restante da navegação */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Mais opções">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setMoreOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85svh] overflow-y-auto rounded-t-2xl bg-white pb-safe shadow-xl">
            <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-slate-300" aria-hidden="true" />
            <div className="flex items-center justify-between px-4 py-3">
              <h2 className="font-semibold text-slate-800">Mais</h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Fechar menu"
                className="tap-target rounded-md text-2xl leading-none text-slate-500"
              >
                ×
              </button>
            </div>
            <nav className="px-2 pb-4" aria-label="Outras seções">
              {more.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  onClick={() => setMoreOpen(false)}
                  className={({ isActive }) =>
                    `flex min-h-[48px] items-center gap-3 rounded-md px-3 py-2 text-sm ${
                      isActive ? "bg-brand-50 font-medium text-brand-700" : "text-slate-700"
                    }`
                  }
                >
                  <span aria-hidden="true" className="text-slate-400">{item.icon}</span>
                  {item.label}
                  {item.to === "/fila" && pendingCount > 0 && (
                    <span className="ml-auto rounded-full bg-amber-300 px-2 py-0.5 text-xs font-semibold text-amber-900">
                      {pendingCount}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}
