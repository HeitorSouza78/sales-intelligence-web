import { lazy, Suspense } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useParams,
} from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { ManagerRoute } from './components/ManagerRoute';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import { useAuth } from './hooks/useAuth';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { MeetingsListPage } from './pages/MeetingsListPage';
import { RegisterPage } from './pages/RegisterPage';

const MeetingDetail = lazy(() =>
  import('./components/MeetingDetail').then((m) => ({
    default: m.MeetingDetail,
  })),
);
const AccountsPage = lazy(() =>
  import('./pages/AccountsPage').then((m) => ({ default: m.AccountsPage })),
);
const ActionsPage = lazy(() =>
  import('./pages/ActionsPage').then((m) => ({ default: m.ActionsPage })),
);
const ActionApprovalPage = lazy(() =>
  import('./pages/ActionApprovalPage').then((m) => ({
    default: m.ActionApprovalPage,
  })),
);
const BillingPage = lazy(() =>
  import('./pages/BillingPage').then((m) => ({ default: m.BillingPage })),
);
const CoachingPage = lazy(() =>
  import('./pages/CoachingPage').then((m) => ({ default: m.CoachingPage })),
);
const IntegrationsPage = lazy(() =>
  import('./pages/IntegrationsPage').then((m) => ({
    default: m.IntegrationsPage,
  })),
);
const PlaybooksPage = lazy(() =>
  import('./pages/PlaybooksPage').then((m) => ({ default: m.PlaybooksPage })),
);
const RoleplayPage = lazy(() =>
  import('./pages/RoleplayPage').then((m) => ({ default: m.RoleplayPage })),
);
const ShareAudioPage = lazy(() =>
  import('./pages/ShareAudioPage').then((m) => ({
    default: m.ShareAudioPage,
  })),
);
const TeamPage = lazy(() =>
  import('./pages/TeamPage').then((m) => ({ default: m.TeamPage })),
);

function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-xs font-medium text-slate-500">
      Carregando módulo...
    </div>
  );
}

function MeetingDetailPage() {
  const { id } = useParams<{ id: string }>();
  if (!id) {
    return <Navigate to="/" replace />;
  }
  return <MeetingDetail key={id} meetingId={id} />;
}

/**
 * Rota Raiz Inteligente (/):
 * - Deslogado: renderiza a Landing Page Comercial pública.
 * - Logado: renderiza AppShell + MeetingsListPage (100% retrocompatível).
 */
function SmartRootRoute() {
  const { isAuthenticated, isBootstrapping } = useAuth();

  if (isBootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090b] text-xs font-medium text-zinc-400">
        Carregando Sales Intelligence...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LandingPage />;
  }

  return <AppShell />;
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/approve/:token" element={<ActionApprovalPage />} />

            {/* Rota raiz inteligente: Landing pública se deslogado, MeetingsListPage se logado */}
            <Route path="/" element={<SmartRootRoute />}>
              <Route index element={<MeetingsListPage />} />
            </Route>

            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route path="/meetings/:id" element={<MeetingDetailPage />} />
                <Route path="/share-audio" element={<ShareAudioPage />} />
                <Route path="/actions" element={<ActionsPage />} />
                <Route path="/accounts" element={<AccountsPage />} />
                <Route path="/accounts/:id" element={<AccountsPage />} />
                <Route path="/roleplay" element={<RoleplayPage />} />
                <Route path="/integrations" element={<IntegrationsPage />} />
                <Route element={<ManagerRoute />}>
                  <Route path="/coaching" element={<CoachingPage />} />
                  <Route path="/playbooks" element={<PlaybooksPage />} />
                  <Route path="/team" element={<TeamPage />} />
                  <Route path="/billing" element={<BillingPage />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
