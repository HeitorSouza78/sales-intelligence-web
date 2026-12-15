import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  Crown,
  LogOut,
  Menu,
  Swords,
  Users,
  Video,
  Webhook,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  type BillingStatusResponse,
  fetchActions,
  fetchBillingStatus,
} from '../services/api';
import { BrandLogo } from './BrandLogo';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppShell() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [billingStatus, setBillingStatus] =
    useState<BillingStatusResponse | null>(null);
  const [pendingActionsCount, setPendingActionsCount] = useState(0);

  useEffect(() => {
    let active = true;
    fetchBillingStatus()
      .then((data) => {
        if (active) setBillingStatus(data);
      })
      .catch(() => {
        // Indicador de billing é complementar e não bloqueia a navegação
      });
    fetchActions({ status: 'PROPOSED', limit: 1 })
      .then((res) => {
        if (active) setPendingActionsCount(res.summary.proposedCount);
      })
      .catch(() => {
        // Badge de ações pendentes é complementar
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  const isManager = user?.role === 'MANAGER';
  const organizationName = user?.organization?.name || 'Workspace Comercial';

  const isIntegrationsRoute = pathname.startsWith('/integrations');
  const isTeamRoute = pathname.startsWith('/team');
  const isPlaybooksRoute = pathname.startsWith('/playbooks');
  const isCoachingRoute = pathname.startsWith('/coaching');
  const isRoleplayRoute = pathname.startsWith('/roleplay');
  const isActionsRoute = pathname.startsWith('/actions');
  const isAccountsRoute = pathname.startsWith('/accounts');
  const isBillingRoute = pathname.startsWith('/billing');
  const isMeetingDetailRoute = pathname.startsWith('/meetings/');

  const highUsageAlert =
    billingStatus !== null &&
    ((billingStatus.limits.uploadMinutesPerCycle > 0 &&
      billingStatus.usage.uploadMinutes /
        billingStatus.limits.uploadMinutesPerCycle >=
        0.85) ||
      (billingStatus.limits.botMinutesPerCycle > 0 &&
        billingStatus.usage.botMinutes /
          billingStatus.limits.botMinutesPerCycle >=
          0.85));

  const navItems: Array<{
    to: string;
    label: string;
    icon: typeof Video;
    end: boolean;
    badge?: number;
  }> = [
    { to: '/', label: 'Reuniões & SLA', icon: Video, end: true },
    {
      to: '/actions',
      label: 'Ações & CRM',
      icon: ClipboardList,
      end: false,
      badge: pendingActionsCount > 0 ? pendingActionsCount : undefined,
    },
    {
      to: '/accounts',
      label: 'Contas & Briefings',
      icon: Building2,
      end: false,
    },
    { to: '/roleplay', label: 'Roleplay IA', icon: Swords, end: false },
    ...(isManager
      ? [
          {
            to: '/coaching',
            label: 'Coaching',
            icon: BarChart3,
            end: false,
          },
          {
            to: '/playbooks',
            label: 'Playbooks',
            icon: ClipboardCheck,
            end: false,
          },
        ]
      : []),
    {
      to: '/integrations',
      label: 'Integrações',
      icon: Webhook,
      end: false,
    },
    ...(isManager
      ? [
          { to: '/team', label: 'Equipe', icon: Users, end: false },
          {
            to: '/billing',
            label: 'Plano & Consumo',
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
    <div className="flex h-full flex-col justify-between bg-[#09090b] text-white">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-5">
          <BrandLogo
            theme="dark"
            showSubtitle
            subtitle={organizationName}
          />

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Fechar menu"
            className="cursor-pointer rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Menu principal" className="space-y-1 px-3 py-5">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Plataforma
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
                  `group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-white/10 text-white shadow-xs ring-1 ring-inset ring-white/10'
                      : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1/2 left-0 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-indigo-400"
                      />
                    )}
                    <Icon
                      className={`h-4 w-4 shrink-0 transition ${
                        isActive
                          ? 'text-indigo-300'
                          : 'text-zinc-500 group-hover:text-zinc-300'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.badge !== undefined && (
                      <span className="rounded-full bg-indigo-500/25 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-indigo-200 ring-1 ring-inset ring-indigo-400/30">
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* User card & Logout (Dark Mode) */}
      <div className="border-t border-slate-800/80 p-4">
        {user && (
          <div className="mb-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-xs font-semibold text-indigo-200 ring-1 ring-indigo-400/30">
                {getInitials(user.name)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">
                  {user.name}
                </p>
                <p className="truncate text-xs text-zinc-400">{user.email}</p>
              </div>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-semibold ring-1 ring-inset ${
                  user.plan === 'ENTERPRISE'
                    ? 'bg-violet-500/15 text-violet-200 ring-violet-400/30'
                    : 'bg-indigo-500/15 text-indigo-200 ring-indigo-400/30'
                }`}
              >
                Plano {user.plan}
              </span>
              <span className="inline-flex items-center rounded-full bg-white/[0.06] px-2 py-0.5 text-[10.5px] font-medium text-zinc-300 ring-1 ring-inset ring-white/10">
                {user.role === 'MANAGER' ? 'Gestor' : 'Vendedor'}
              </span>
            </div>
          </div>
        )}

        <button
          type="button"
          disabled={isLoggingOut}
          onClick={handleLogout}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/[0.09] bg-white/[0.04] px-3.5 py-2 text-sm font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          {isLoggingOut ? 'Saindo...' : 'Sair'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4f5f7] text-slate-900">
      {/* Desktop Dark Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-800/80 bg-[#09090b] lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Dark Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-800/80 bg-[#09090b]/95 px-4 py-3 text-white backdrop-blur-sm lg:hidden">
        <BrandLogo theme="dark" size="sm" />
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Abrir menu de navegação"
          className="cursor-pointer rounded-lg border border-white/10 p-2 text-zinc-300 hover:bg-white/10 hover:text-white"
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
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-slate-800/80 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="lg:pl-64">
        {/* Topbar Discreta */}
        <div className="sticky top-0 z-20 hidden h-14 items-center justify-between border-b border-slate-200/80 bg-white/90 px-6 backdrop-blur-sm lg:flex lg:px-8">
          <nav
            aria-label="Localização atual"
            className="flex items-center gap-1.5 text-xs font-medium text-slate-500"
          >
            <span className="max-w-[240px] truncate">{organizationName}</span>
            <ChevronRight
              className="h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
            {isIntegrationsRoute ? (
              <span className="font-semibold text-slate-900">Integrações</span>
            ) : isBillingRoute ? (
              <span className="font-semibold text-slate-900">
                Plano &amp; Consumo
              </span>
            ) : isActionsRoute ? (
              <span className="font-semibold text-slate-900">
                Ações &amp; CRM
              </span>
            ) : isAccountsRoute ? (
              <span className="font-semibold text-slate-900">
                Contas &amp; Briefings
              </span>
            ) : isRoleplayRoute ? (
              <span className="font-semibold text-slate-900">Roleplay IA</span>
            ) : isCoachingRoute ? (
              <span className="font-semibold text-slate-900">Coaching</span>
            ) : isPlaybooksRoute ? (
              <span className="font-semibold text-slate-900">Playbooks</span>
            ) : isTeamRoute ? (
              <span className="font-semibold text-slate-900">Equipe</span>
            ) : isMeetingDetailRoute ? (
              <>
                <Link to="/" className="transition hover:text-slate-900">
                  Reuniões
                </Link>
                <ChevronRight
                  className="h-3.5 w-3.5 text-slate-400"
                  aria-hidden="true"
                />
                <span className="font-semibold text-slate-900">Detalhes</span>
              </>
            ) : (
              <span className="font-semibold text-slate-900">Reuniões</span>
            )}
          </nav>

          <div className="flex items-center gap-2.5">
            {billingStatus?.subscriptionStatus === 'PAST_DUE' && (
              <Link
                to={isManager ? '/billing' : '/'}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Pagamento pendente
              </Link>
            )}
            {billingStatus?.plan === 'TRIAL' && (
              <Link
                to={isManager ? '/billing' : '/'}
                className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
              >
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                Trial: {billingStatus.trialDaysRemaining ?? 0}d restante(s)
                {isManager ? ' · Fazer upgrade' : ''}
              </Link>
            )}
            {highUsageAlert && billingStatus?.plan !== 'TRIAL' && (
              <Link
                to={isManager ? '/billing' : '/'}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Consumo acima de 85%
              </Link>
            )}
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-slate-50/90 px-3 py-1 text-xs font-medium text-slate-600">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Tempo real ativo
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-6 py-8 lg:px-8">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
