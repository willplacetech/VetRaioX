import type { ReactNode } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import type { UserRole } from "@vet/shared";

export function RequireAuth({ children }: { children?: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        Carregando sessão...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children ?? <Outlet />}</>;
}

export function RequireRole({ roles, children }: { roles: UserRole[]; children?: ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-xl font-semibold text-slate-800">Acesso negado</h1>
        <p className="text-slate-500">Seu papel não tem permissão para esta área.</p>
      </div>
    );
  }
  return <>{children ?? <Outlet />}</>;
}
