import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export function ManagerRoute() {
  const { user } = useAuth();

  if (user?.role !== 'MANAGER') {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
