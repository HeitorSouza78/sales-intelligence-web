import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export function ProtectedRoute() {
  const { isAuthenticated, isBootstrapping } = useAuth();
  const location = useLocation();

  if (isBootstrapping) {
    return (
      <main className="flex min-h-screen bg-[#F7F4EE]">
        <div className="hidden w-64 border-r border-[#3E1826] bg-[#2B0F18] p-5 lg:block">
          <div className="h-9 w-40 animate-pulse rounded-xl bg-white/10" />
          <div className="mt-8 space-y-2">
            <div className="h-10 w-full animate-pulse rounded-xl bg-white/10" />
            <div className="h-10 w-full animate-pulse rounded-xl bg-white/10" />
          </div>
        </div>
        <div
          role="status"
          aria-live="polite"
          className="mx-auto flex-1 max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8"
        >
          <span className="sr-only">Verificando sua sessão...</span>
          <div className="flex items-center justify-between border-b border-[#E5DDD0] pb-6">
            <div className="space-y-2">
              <div className="h-7 w-56 animate-pulse rounded-lg bg-[#E5DDD0]" />
              <div className="h-4 w-80 animate-pulse rounded bg-[#EFEAE0]" />
            </div>
            <div className="h-10 w-40 animate-pulse rounded-xl bg-[#E5DDD0]" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="h-24 animate-pulse rounded-2xl border border-[#E5DDD0] bg-[#FFFDFA]" />
            <div className="h-24 animate-pulse rounded-2xl border border-[#E5DDD0] bg-[#FFFDFA]" />
            <div className="h-24 animate-pulse rounded-2xl border border-[#E5DDD0] bg-[#FFFDFA]" />
            <div className="h-24 animate-pulse rounded-2xl border border-[#E5DDD0] bg-[#FFFDFA]" />
          </div>
          <div className="space-y-3 rounded-2xl border border-[#E5DDD0] bg-[#FFFDFA] p-6 shadow-sm">
            <div className="h-14 w-full animate-pulse rounded-xl bg-[#F2ECE1]" />
            <div className="h-14 w-full animate-pulse rounded-xl bg-[#F2ECE1]" />
            <div className="h-14 w-full animate-pulse rounded-xl bg-[#F2ECE1]" />
          </div>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}
