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

const CasesPage = lazy(() =>
  import('./pages/CasesPage').then((m) => ({ default: m.CasesPage })),
);
const CaseDetailPage = lazy(() =>
  import('./pages/CaseDetailPage').then((m) => ({ default: m.CaseDetailPage })),
);
const MeetingDetail = lazy(() =>
  import('./components/MeetingDetail').then((m) => ({
    default: m.MeetingDetail,
  })),
);
const BillingPage = lazy(() =>
  import('./pages/BillingPage').then((m) => ({ default: m.BillingPage })),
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
    return <Navigate to="/cases" replace />;
  }
  return <MeetingDetail key={id} meetingId={id} />;
}

/**
 * Rota Raiz Inteligente (/):
 * - Deslogado: renderiza a Landing Page pública.
 * - Logado: redireciona para o Dossiê de Processos (/cases) dentro do AppShell.
 */
function SmartRootRoute() {
  const { isAuthenticated, isBootstrapping } = useAuth();

  if (isBootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090b] text-xs font-medium text-zinc-400">
        Carregando plataforma...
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
            {/* Links públicos sem autenticação desativados por política de sigilo processual */}
            <Route
              path="/approve/:token"
              element={<Navigate to="/login" replace />}
            />

            {/* Rota raiz inteligente: Landing pública se deslogado, Processos se logado */}
            <Route path="/" element={<SmartRootRoute />}>
              <Route index element={<Navigate to="/cases" replace />} />
            </Route>

            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route path="/cases" element={<CasesPage />} />
                <Route path="/cases/:id" element={<CaseDetailPage />} />
                <Route path="/meetings" element={<MeetingsListPage />} />
                <Route path="/meetings/:id" element={<MeetingDetailPage />} />
                <Route path="/share-audio" element={<ShareAudioPage />} />
                <Route element={<ManagerRoute />}>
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
