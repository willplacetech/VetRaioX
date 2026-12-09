import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { OfflineProvider } from "./context/OfflineContext";
import { RequireAuth, RequireRole } from "./components/guards";
import AppShell from "./layouts/AppShell";
import Login from "./pages/auth/Login";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import Profile from "./pages/Profile";
import Dashboard from "./pages/Dashboard";
import UsersList from "./pages/users/UsersList";
import ClinicsList from "./pages/clinics/ClinicsList";
import VetsList from "./pages/vets/VetsList";
import TutorsList from "./pages/tutors/TutorsList";
import PetsList from "./pages/pets/PetsList";
import PetDetail from "./pages/pets/PetDetail";
import ExamsList from "./pages/exams/ExamsList";
import ExamNew from "./pages/exams/ExamNew";
import ExamDetail from "./pages/exams/ExamDetail";
import OfflineQueue from "./pages/offline/OfflineQueue";
import InstallApp from "./pages/install/InstallApp";
import RetentionPage from "./pages/retention/RetentionPage";
import AuditAdminPage from "./pages/admin/AuditAdminPage";
import AgendaPage from "./pages/agenda/AgendaPage";
import FinancePage from "./pages/finance/FinancePage";
import IntegrationsPage from "./pages/integrations/IntegrationsPage";
import PortalInvitePage from "./pages/portal/PortalInvitePage";
import NotFound from "./pages/NotFound";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <OfflineProvider>
          <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/recuperar-senha" element={<ForgotPassword />} />
          <Route path="/redefinir-senha" element={<ResetPassword />} />
          <Route path="/convite/:token" element={<PortalInvitePage />} />
          <Route element={<RequireAuth />}>
            <Route element={<AppShell />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/perfil" element={<Profile />} />
              <Route path="/clinicas" element={<ClinicsList />} />
              <Route path="/vets" element={<VetsList />} />
              <Route path="/tutores" element={<TutorsList />} />
              <Route path="/pets" element={<PetsList />} />
              <Route path="/pets/:id" element={<PetDetail />} />
              <Route path="/exames" element={<ExamsList />} />
              <Route path="/exames/novo" element={<ExamNew />} />
              <Route path="/exames/:id" element={<ExamDetail />} />
              <Route path="/agenda" element={<AgendaPage />} />
              <Route path="/retencao" element={<RequireRole roles={["admin"]}><RetentionPage /></RequireRole>} />
              <Route path="/auditoria" element={<RequireRole roles={["admin"]}><AuditAdminPage /></RequireRole>} />
              <Route path="/financeiro" element={<RequireRole roles={["admin"]}><FinancePage /></RequireRole>} />
              <Route path="/integracoes" element={<RequireRole roles={["admin"]}><IntegrationsPage /></RequireRole>} />
              <Route path="/fila" element={<OfflineQueue />} />
              <Route path="/instalar" element={<InstallApp />} />
              <Route element={<RequireRole roles={["admin"]}>
                <Route path="/usuarios" element={<UsersList />} />
              </RequireRole>} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Route>
        </Routes>
        </OfflineProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
