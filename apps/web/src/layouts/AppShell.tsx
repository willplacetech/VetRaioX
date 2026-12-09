import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useOffline } from "../context/OfflineContext";
import { ROLE_LABELS, type UserRole } from "@vet/shared";
import { Badge } from "../components/ui";

interface NavItem {
  to: string;
  label: string;
  roles: UserRole[];
}

const navItems: NavItem[] = [
  { to: "/", label: "Início", roles: ["admin", "tecnico", "veterinario"] },
  { to: "/clinicas", label: "Clínicas", roles: ["admin", "tecnico", "veterinario"] },
  { to: "/vets", label: "Veterinários", roles: ["admin", "tecnico", "veterinario"] },
  { to: "/tutores", label: "Tutores", roles: ["admin", "tecnico", "veterinario"] },
  { to: "/pets", label: "Pets", roles: ["admin", "tecnico", "veterinario"] },
  { to: "/exames", label: "Exames", roles: ["admin", "tecnico", "veterinario"] },
  { to: "/agenda", label: "Agenda", roles: ["admin", "tecnico", "veterinario"] },
  { to: "/retencao", label: "Retenção", roles: ["admin"] },
  { to: "/auditoria", label: "Auditoria", roles: ["admin"] },
  { to: "/financeiro", label: "Financeiro", roles: ["admin"] },
  { to: "/integracoes", label: "Integrações", roles: ["admin"] },
  { to: "/fila", label: "Fila offline", roles: ["admin", "tecnico", "veterinario"] },
  { to: "/usuarios", label: "Usuários", roles: ["admin"] },
  { to: "/perfil", label: "Meu perfil", roles: ["admin", "tecnico", "veterinario"] },
  { to: "/instalar", label: "Instalar app", roles: ["admin", "tecnico", "veterinario"] },
];

export default function AppShell() {
  const { user, logout } = useAuth();
  const { online, pendingCount, syncing } = useOffline();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const visible = navItems.filter((item) => user && item.roles.includes(user.role));

  return (
    <div className="min-h-screen md:flex">
      <aside className="md:w-60 bg-brand-700 text-white md:min-h-screen">
        <div className="px-4 py-4 text-lg font-semibold">VetX-Ray</div>
        <nav className="flex md:flex-col overflow-x-auto">
          {visible.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `whitespace-nowrap px-4 py-2 text-sm transition-colors ${
                  isActive ? "bg-brand-600 font-medium" : "text-brand-50 hover:bg-brand-600/60"
                }`
              }
            >
              {item.label}
              {item.to === "/fila" && pendingCount > 0 && (
                <span className="ml-2 rounded-full bg-amber-300 px-2 py-0.5 text-xs font-semibold text-amber-900">
                  {pendingCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex-1 flex flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-white px-4 py-3">
          <div className="flex items-center gap-3">
            <div>
              <div className="text-sm font-semibold text-slate-800">{user?.name}</div>
              <div className="text-xs text-slate-500">{user ? ROLE_LABELS[user.role] : ""}</div>
            </div>
            <Badge tone={online ? "green" : "red"}>{online ? "Online" : "Offline"}</Badge>
            {pendingCount > 0 && (
              <Badge tone="blue">
                {syncing ? "Sincronizando…" : `${pendingCount} pendente(s)`}
              </Badge>
            )}
          </div>
          <button onClick={handleLogout} className="btn-secondary text-sm">
            Sair
          </button>
        </header>
        <main className="p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
