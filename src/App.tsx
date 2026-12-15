import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { ManagerRoute } from './components/ManagerRoute';
import { MeetingDetail } from './components/MeetingDetail';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import { ActionApprovalPage } from './pages/ActionApprovalPage';
import { ActionsPage } from './pages/ActionsPage';
import { BillingPage } from './pages/BillingPage';
import { CoachingPage } from './pages/CoachingPage';
import { IntegrationsPage } from './pages/IntegrationsPage';
import { LoginPage } from './pages/LoginPage';
import { MeetingsListPage } from './pages/MeetingsListPage';
import { PlaybooksPage } from './pages/PlaybooksPage';
import { RegisterPage } from './pages/RegisterPage';
import { RoleplayPage } from './pages/RoleplayPage';
import { ShareAudioPage } from './pages/ShareAudioPage';
import { TeamPage } from './pages/TeamPage';

function MeetingDetailPage() {
  const { id } = useParams<{ id: string }>();
  if (!id) {
    return <Navigate to="/" replace />;
  }
  return <MeetingDetail key={id} meetingId={id} />;
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/approve/:token" element={<ActionApprovalPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/" element={<MeetingsListPage />} />
              <Route path="/meetings/:id" element={<MeetingDetailPage />} />
              <Route path="/share-audio" element={<ShareAudioPage />} />
              <Route path="/actions" element={<ActionsPage />} />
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
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
