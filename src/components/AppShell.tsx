import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronRight,
  CreditCard,
  Crown,
  LogOut,
  Menu,
  Mic,
  Scale,
  Search,
  ShieldCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  type BillingStatusResponse,
  fetchBillingStatus,
} from '../services/api';
import { CommandPalette } from './ui/CommandPalette';
import { OitivaLogo } from './ui/OitivaLogo';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'O';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatPlanBadge(plan: string): string {
  if (plan === 'SCALE' || plan === 'ENTERPRISE') return 'Banca';
  if (plan === 'GROWTH') return 'Escritório';
  if (plan === 'TRIAL') return 'Trial';
  return plan;
}

export function AppShell() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [billingStatus, setBillingStatus] =
    useState<BillingStatusResponse | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let active = true;
    fetchBillingStatus()
      .then((data) => {
        if (active) setBillingStatus(data);
      })
      .catch(() => {
        // Indicador de billing é complementar e não bloqueia a navegação
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const isManager = user?.role === 'MANAGER';
  const organizationName = user?.organization?.name || 'Escritório Jurídico';

  const isTeamRoute = pathname.startsWith('/team');
  const isBillingRoute = pathname.startsWith('/billing');
  const isShareAudioRoute = pathname.startsWith('/share-audio');
  const isMeetingDetailRoute = pathname.startsWith('/meetings/');
  const isMeetingsListRoute = pathname === '/meetings';
  const isCaseDetailRoute = pathname.startsWith('/cases/');

  const monthlyLimit =
    billingStatus?.monthlyMinutesLimit ??
    billingStatus?.limits.uploadMinutesPerCycle ??
    0;
  const monthlyUsed =
    billingStatus?.monthlyMinutesUsed ??
    billingStatus?.usage.uploadMinutes ??
    0;
  const highUsageAlert =
    billingStatus !== null &&
    monthlyLimit > 0 &&
    monthlyUsed / monthlyLimit >= 0.85 &&
    (billingStatus.creditMinutesBalance ?? 0) === 0;

  const navItems: Array<{
    to: string;
    label: string;
    icon: typeof Scale;
    end: boolean;
  }> = [
    { to: '/cases', label: 'Processos', icon: Scale, end: false },
    { to: '/meetings', label: 'Todas as Audiências', icon: Video, end: false },
    {
      to: '/share-audio',
      label: 'Upload Rápido (Áudio)',
      icon: Mic,
      end: false,
    },
    ...(isManager
      ? [
          { to: '/team', label: 'Equipe', icon: Users, end: false },
          {
            to: '/billing',
            label: 'Plano & Créditos',
            icon: CreditCard,
            end: false,
          },
        ]
      : []),
  ];

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#2B0F18] text-white">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
          <OitivaLogo
            variant="light"
            showSubtitle
            subtitle={organizationName}
          />

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Fechar menu"
            className="oitiva-focus-dark cursor-pointer rounded-lg p-1.5 text-[#D8C5CC] hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Menu principal" className="space-y-1 px-3 py-5">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C99D4E]/80">
            Escritório Forense
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `oitiva-focus-dark group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#3D1623] text-white shadow-xs ring-1 ring-inset ring-[#C99D4E]/35'
                      : 'text-[#D6C3C9] hover:bg-white/[0.06] hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1/2 left-0 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[#C99D4E]"
                      />
                    )}
                    <Icon
                      className={`h-4 w-4 shrink-0 transition ${
                        isActive
                          ? 'text-[#C99D4E]'
                          : 'text-[#B59AA3] group-hover:text-[#E5C989]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="flex-1 truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Footer: Link de Sigilo + Cartão do Usuário + Sair */}
      <div className="border-t border-white/10 p-4">
        <Link
          to="/seguranca"
          onClick={() => setMobileMenuOpen(false)}
          className="oitiva-focus-dark mb-3 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#D6C3C9] transition hover:bg-white/[0.06] hover:text-[#E5C989]"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-[#C99D4E]" aria-hidden="true" />
          <span>Segurança &amp; Sigilo</span>
        </Link>

        {user && (
          <div className="mb-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#6B1D33] text-xs font-semibold text-[#F5E7C8] ring-1 ring-[#C99D4E]/45">
                {getInitials(user.name)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">
                  {user.name}
                </p>
                <p className="truncate text-xs text-[#C7B5BC]">{user.email}</p>
              </div>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-full bg-[#C99D4E]/15 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#EAD09B] ring-1 ring-inset ring-[#C99D4E]/35">
                {formatPlanBadge(user.plan)}
              </span>
              <span className="inline-flex items-center rounded-full bg-white/[0.07] px-2 py-0.5 text-[10.5px] font-medium text-[#E3D8DC] ring-1 ring-inset ring-white/10">
                {user.role === 'MANAGER'
                  ? 'Sócio / Admin'
                  : 'Advogado / Estagiário'}
              </span>
            </div>
          </div>
        )}

        <button
          type="button"
          disabled={isLoggingOut}
          onClick={handleLogout}
          className="oitiva-focus-dark oitiva-press inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.05] px-3.5 py-2 text-sm font-medium text-[#E3D8DC] transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          {isLoggingOut ? 'Saindo...' : 'Sair'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F4EE] text-[#1F191C]">
      {/* Desktop Wine Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-white/10 bg-[#2B0F18] lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Wine Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-[#2B0F18]/95 px-4 py-3 text-white backdrop-blur-sm lg:hidden">
        <OitivaLogo variant="light" size="sm" />
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Abrir menu de navegação"
          className="oitiva-focus-dark cursor-pointer rounded-lg border border-white/15 p-2 text-[#E3D8DC] hover:bg-white/10 hover:text-white"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-[#1B090F]/65 backdrop-blur-xs"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-white/10 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="lg:pl-64">
        {/* Topbar Discreta */}
        <div className="sticky top-0 z-20 hidden h-14 items-center justify-between gap-4 border-b border-[#E5DEC9] bg-white/90 px-6 backdrop-blur-sm lg:flex lg:px-10">
          <nav
            aria-label="Localização atual"
            className="flex items-center gap-1.5 text-xs font-medium text-[#6B5D62]"
          >
            <span className="max-w-[240px] truncate">{organizationName}</span>
            <ChevronRight
              className="h-3.5 w-3.5 text-[#B5A9AD]"
              aria-hidden="true"
            />
            {isBillingRoute ? (
              <span className="font-semibold text-[#1F191C]">
                Plano &amp; Créditos
              </span>
            ) : isTeamRoute ? (
              <span className="font-semibold text-[#1F191C]">Equipe</span>
            ) : isShareAudioRoute ? (
              <span className="font-semibold text-[#1F191C]">
                Upload Rápido (Áudio)
              </span>
            ) : isCaseDetailRoute ? (
              <>
                <Link
                  to="/cases"
                  className="oitiva-focus rounded transition hover:text-[#6B1D33]"
                >
                  Processos
                </Link>
                <ChevronRight
                  className="h-3.5 w-3.5 text-[#B5A9AD]"
                  aria-hidden="true"
                />
                <span className="font-semibold text-[#1F191C]">Dossiê</span>
              </>
            ) : isMeetingsListRoute ? (
              <span className="font-semibold text-[#1F191C]">
                Todas as Audiências
              </span>
            ) : isMeetingDetailRoute ? (
              <>
                <Link
                  to="/meetings"
                  className="oitiva-focus rounded transition hover:text-[#6B1D33]"
                >
                  Audiências
                </Link>
                <ChevronRight
                  className="h-3.5 w-3.5 text-[#B5A9AD]"
                  aria-hidden="true"
                />
                <span className="font-semibold text-[#1F191C]">
                  Revisão Forense
                </span>
              </>
            ) : (
              <span className="font-semibold text-[#1F191C]">Processos</span>
            )}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Abrir busca rápida de processos e ações"
              className="oitiva-focus inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] px-3 py-1.5 text-xs font-medium text-[#5A4D52] transition hover:border-[#B5893D] hover:bg-white hover:text-[#1F191C]"
            >
              <Search className="h-3.5 w-3.5 text-[#6B1D33]" aria-hidden="true" />
              <span className="hidden xl:inline">Buscar processo ou ação...</span>
              <span className="xl:hidden">Buscar...</span>
              <kbd className="rounded border border-[#DDD5C7] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#6B1D33]">
                ⌘K
              </kbd>
            </button>
            {billingStatus?.subscriptionStatus === 'PAST_DUE' && (
              <Link
                to={isManager ? '/billing' : '/cases'}
                className="oitiva-focus inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-800 transition hover:bg-rose-100"
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Pagamento pendente
              </Link>
            )}
            {billingStatus?.plan === 'TRIAL' && (
              <Link
                to={isManager ? '/billing' : '/cases'}
                className="oitiva-focus inline-flex items-center gap-1.5 rounded-full border border-[#B5893D]/45 bg-[#FBF6EB] px-3 py-1 text-xs font-semibold text-[#6B1D33] transition hover:bg-[#F5EBD6]"
              >
                <Crown className="h-3.5 w-3.5 text-[#B5893D]" aria-hidden="true" />
                Trial: {billingStatus.trialDaysRemaining ?? 0}d restante(s)
                {isManager ? ' · Planos & Pacotes' : ''}
              </Link>
            )}
            {highUsageAlert && billingStatus?.plan !== 'TRIAL' && (
              <Link
                to={isManager ? '/billing' : '/cases'}
                className="oitiva-focus inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Franquia acima de 85%
              </Link>
            )}
            {(billingStatus?.creditMinutesBalance ?? 0) > 0 && (
              <Link
                to={isManager ? '/billing' : '/cases'}
                className="oitiva-focus inline-flex items-center gap-1.5 rounded-full border border-[#E5DEC9] bg-[#F7F4EE] px-3 py-1 font-mono text-[11px] font-semibold text-[#521426] transition hover:border-[#B5893D]"
              >
                +{Math.floor((billingStatus?.creditMinutesBalance ?? 0) / 60)}h
                {(billingStatus?.creditMinutesBalance ?? 0) % 60 > 0
                  ? ` ${(billingStatus?.creditMinutesBalance ?? 0) % 60}m`
                  : ''}{' '}
                crédito
              </Link>
            )}
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5DEC9] bg-[#FAF8F4] px-3 py-1 text-xs font-medium text-[#5A4D52]">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
              </span>
              Tempo real ativo
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-6 py-8 lg:px-10">
          <Outlet />
        </div>
      </div>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        isManager={isManager}
      />
    </div>
  );
}
