import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ChevronDown,
  CreditCard,
  Crown,
  LogOut,
  Menu,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  Search,
  ShieldCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import type { BillingStatusResponse } from '../services/api';
import {
  getCachedBillingStatus,
  invalidateBillingStatusCache,
  subscribeBillingStatus,
} from '../services/billingCache';
import { WorkspaceBreadcrumbs } from './WorkspaceBreadcrumbs';
import { CommandPalette } from './ui/CommandPalette';
import { OitivaLogo } from './ui/OitivaLogo';
import { fadeInVariants, slideUpVariants } from './ui/motion';

const SIDEBAR_STORAGE_KEY = 'oitiva_sidebar_collapsed';

function readInitialSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'O';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatPlanBadge(plan: string): string {
  if (plan === 'SCALE' || plan === 'ENTERPRISE') return 'Banca';
  if (plan === 'GROWTH') return 'Escritório';
  if (plan === 'STARTER') return 'Starter';
  if (plan === 'SOLO') return 'Solo';
  if (plan === 'TRIAL') return 'Trial';
  return plan;
}

interface NavGroup {
  id: string;
  label: string;
  items: Array<{
    to: string;
    label: string;
    icon: typeof Scale;
    end: boolean;
  }>;
}

export function AppShell() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    readInitialSidebarCollapsed,
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [billingStatus, setBillingStatus] =
    useState<BillingStatusResponse | null>(null);

  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignora ambientes sem localStorage
      }
      return next;
    });
  };

  // Atalho global Ctrl+K / Cmd+K e Escape para drawer/menu de perfil
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setProfileMenuOpen(false);
        setMobileMenuOpen(false);
        setCommandOpen((prev) => !prev);
        return;
      }
      if (event.key === 'Escape') {
        if (profileMenuOpen) setProfileMenuOpen(false);
        if (mobileMenuOpen) setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen, profileMenuOpen]);

  // Fecha menu de perfil ao clicar fora
  useEffect(() => {
    if (!profileMenuOpen) return;
    const onMouseDown = (event: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [profileMenuOpen]);

  // BillingStatus otimizado com cache (TTL 60s) + assinatura reativa sem refetch por mudança de rota
  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const unsubscribe = subscribeBillingStatus((updated) => {
      if (active) setBillingStatus(updated);
    });

    getCachedBillingStatus()
      .then((data) => {
        if (active) setBillingStatus(data);
      })
      .catch(() => {
        // Indicador complementar; não bloqueia a navegação
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [user?.id]);

  const isManager = user?.role === 'MANAGER';
  const organizationName = user?.organization?.name || 'Escritório Jurídico';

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

  const navGroups: NavGroup[] = [
    {
      id: 'forensic',
      label: 'Escritório Forense',
      items: [
        { to: '/cases', label: 'Processos', icon: Scale, end: false },
        { to: '/meetings', label: 'Audiências', icon: Video, end: false },
        {
          to: '/share-audio',
          label: 'Upload de Áudio',
          icon: Mic,
          end: false,
        },
      ],
    },
    ...(isManager
      ? [
          {
            id: 'admin',
            label: 'Gestão do Escritório',
            items: [
              { to: '/team', label: 'Equipe', icon: Users, end: false },
              {
                to: '/billing',
                label: 'Plano & Créditos',
                icon: CreditCard,
                end: false,
              },
            ],
          },
        ]
      : []),
    {
      id: 'compliance',
      label: 'Conformidade',
      items: [
        {
          to: '/seguranca',
          label: 'Segurança & Sigilo',
          icon: ShieldCheck,
          end: false,
        },
      ],
    },
  ];

  const handleLogout = async () => {
    setIsLoggingOut(true);
    setProfileMenuOpen(false);
    invalidateBillingStatusCache();
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const renderSidebarContent = (isCompact: boolean, isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col justify-between bg-[#2B0F18] text-white">
      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* Topo da Sidebar */}
        <div
          className={`flex items-center border-b border-white/10 ${
            isCompact ? 'justify-center px-3 py-4' : 'justify-between px-5 py-5'
          }`}
        >
          {isCompact ? (
            <Link
              to="/cases"
              title="Oitiva — Processos"
              aria-label="Oitiva — Ir para Processos"
              className="oitiva-focus-dark flex h-10 w-10 items-center justify-center rounded-xl bg-[#3D1623] ring-1 ring-inset ring-[#C99D4E]/35 transition hover:bg-[#4B1B2B]"
            >
              <Scale className="h-5 w-5 text-[#C99D4E]" aria-hidden="true" />
            </Link>
          ) : (
            <OitivaLogo
              variant="light"
              showSubtitle
              subtitle={organizationName}
            />
          )}

          {isMobileDrawer && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Fechar menu"
              className="oitiva-focus-dark cursor-pointer rounded-lg p-1.5 text-[#D8C5CC] hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Navegação Agrupada */}
        <nav
          aria-label="Menu principal"
          className={`space-y-5 py-5 ${isCompact ? 'px-2.5' : 'px-3'}`}
        >
          {navGroups.map((group) => (
            <div key={group.id}>
              {!isCompact ? (
                <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C99D4E]/80">
                  {group.label}
                </p>
              ) : (
                <div
                  aria-hidden="true"
                  className="mx-auto mb-2 h-px w-6 bg-white/10"
                />
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      title={isCompact ? item.label : undefined}
                      aria-label={isCompact ? item.label : undefined}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `oitiva-focus-dark group relative flex items-center rounded-xl text-sm font-medium transition ${
                          isCompact
                            ? 'justify-center p-2.5'
                            : 'gap-3 px-3.5 py-2.5'
                        } ${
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
                          {!isCompact && (
                            <span className="flex-1 truncate">{item.label}</span>
                          )}
                          {isCompact && (
                            <span
                              role="tooltip"
                              className="pointer-events-none absolute left-full z-40 ml-3 hidden whitespace-nowrap rounded-lg border border-[#C99D4E]/30 bg-[#1F0B12] px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:block group-hover:opacity-100"
                            >
                              {item.label}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Rodapé da Sidebar */}
      <div
        className={`border-t border-white/10 ${isCompact ? 'p-2.5' : 'p-4'}`}
      >
        {!isMobileDrawer && (
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            title={isCompact ? 'Expandir barra lateral' : 'Recolher barra lateral'}
            aria-label={
              isCompact ? 'Expandir barra lateral' : 'Recolher barra lateral'
            }
            className={`oitiva-focus-dark mb-3 flex w-full cursor-pointer items-center rounded-xl border border-white/10 bg-white/[0.04] text-xs font-medium text-[#D6C3C9] transition hover:bg-white/10 hover:text-white ${
              isCompact ? 'justify-center p-2' : 'justify-between px-3 py-2'
            }`}
          >
            {!isCompact && <span>Recolher menu</span>}
            {isCompact ? (
              <PanelLeftOpen className="h-4 w-4 text-[#C99D4E]" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4 text-[#C99D4E]" aria-hidden="true" />
            )}
          </button>
        )}

        {user && !isCompact && (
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
          title={isCompact ? 'Sair da conta' : undefined}
          aria-label="Sair da conta"
          className={`oitiva-focus-dark oitiva-press inline-flex w-full cursor-pointer items-center justify-center rounded-xl border border-white/12 bg-white/[0.05] text-sm font-medium text-[#E3D8DC] transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-60 ${
            isCompact ? 'p-2.5' : 'gap-2 px-3.5 py-2'
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!isCompact && <span>{isLoggingOut ? 'Saindo...' : 'Sair'}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F4EE] text-[#1F191C]">
      {/* Desktop Sidebar (Expansível / Recolhível) */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden border-r border-white/10 bg-[#2B0F18] transition-[width] duration-200 ease-out lg:block ${
          sidebarCollapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed, false)}
      </aside>

      {/* Mobile Header Compacto */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-white/10 bg-[#2B0F18]/95 px-4 py-3 text-white backdrop-blur-sm lg:hidden">
        <OitivaLogo variant="light" size="sm" />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Abrir busca rápida"
            className="oitiva-focus-dark cursor-pointer rounded-lg border border-white/15 p-2 text-[#E3D8DC] hover:bg-white/10 hover:text-white"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Abrir menu de navegação"
            className="oitiva-focus-dark cursor-pointer rounded-lg border border-white/15 p-2 text-[#E3D8DC] hover:bg-white/10 hover:text-white"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile Drawer Animado */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              variants={fadeInVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              aria-hidden="true"
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-[#1B090F]/65 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-72 max-w-[85vw] border-r border-white/10 shadow-2xl"
            >
              {renderSidebarContent(false, true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Área Principal */}
      <div
        className={`transition-[padding] duration-200 ease-out ${
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-64'
        }`}
      >
        {/* Topbar Minimalista Desktop */}
        <header className="oitiva-glass sticky top-0 z-20 hidden h-14 items-center justify-between gap-4 border-b border-[#E5DDD0] px-6 lg:flex lg:px-10">
          <WorkspaceBreadcrumbs
            pathname={pathname}
            organizationName={organizationName}
          />

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Abrir central de comandos (Ctrl+K)"
              className="oitiva-focus inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3 py-1.5 text-xs font-medium text-[#5A4D52] transition hover:border-[#B5893D] hover:bg-white hover:text-[#1F191C]"
            >
              <Search
                className="h-3.5 w-3.5 text-[#6B1D33]"
                aria-hidden="true"
              />
              <span className="hidden xl:inline">
                Buscar processo, audiência ou ação...
              </span>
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
                className="oitiva-focus inline-flex items-center gap-1.5 rounded-full border border-[#B5893D]/45 bg-[#FBF5E6] px-3 py-1 text-xs font-semibold text-[#6B1D33] transition hover:bg-[#F5EBD4]"
              >
                <Crown
                  className="h-3.5 w-3.5 text-[#B5893D]"
                  aria-hidden="true"
                />
                Trial: {billingStatus.trialDaysRemaining ?? 0}d
                {isManager ? ' · Planos' : ''}
              </Link>
            )}

            {highUsageAlert && billingStatus?.plan !== 'TRIAL' && (
              <Link
                to={isManager ? '/billing' : '/cases'}
                className="oitiva-focus inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Franquia &gt; 85%
              </Link>
            )}

            {(billingStatus?.creditMinutesBalance ?? 0) > 0 && (
              <Link
                to={isManager ? '/billing' : '/cases'}
                className="oitiva-focus inline-flex items-center gap-1.5 rounded-full border border-[#E5DDD0] bg-[#F7F4EE] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#531426] transition hover:border-[#B5893D]"
              >
                +{Math.floor((billingStatus?.creditMinutesBalance ?? 0) / 60)}h
                {(billingStatus?.creditMinutesBalance ?? 0) % 60 > 0
                  ? ` ${(billingStatus?.creditMinutesBalance ?? 0) % 60}m`
                  : ''}{' '}
                crédito
              </Link>
            )}

            {/* Menu discreto de Perfil & Configurações */}
            {user && (
              <div ref={profileMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  aria-label="Menu da conta"
                  className="oitiva-focus inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E5DDD0] bg-white px-2.5 py-1 text-xs font-semibold text-[#1F191C] transition hover:border-[#C99D4E]"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#6B1D33] text-[10px] font-bold text-[#F5E7C8]">
                    {getInitials(user.name)}
                  </span>
                  <span className="hidden max-w-[120px] truncate 2xl:inline">
                    {user.name.split(' ')[0]}
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-[#786A6F] transition-transform ${
                      profileMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence>
                  {profileMenuOpen && (
                    <motion.div
                      role="menu"
                      variants={fadeInVariants}
                      initial="hidden"
                      animate="visible"
                      exit="exit"
                      className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white p-1.5 shadow-[var(--shadow-oitiva-modal)]"
                    >
                      <div className="border-b border-[#EFEAE0] px-3 py-2.5">
                        <p className="truncate text-xs font-bold text-[#1F191C]">
                          {user.name}
                        </p>
                        <p className="truncate text-[11px] text-[#5A4D52]">
                          {user.email}
                        </p>
                        <p className="mt-1 font-mono text-[10px] font-semibold text-[#6B1D33]">
                          Plano {formatPlanBadge(user.plan)} ·{' '}
                          {isManager ? 'Sócio / Admin' : 'Advogado / Estagiário'}
                        </p>
                      </div>

                      <div className="py-1">
                        {isManager && (
                          <>
                            <Link
                              role="menuitem"
                              to="/team"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#1F191C] transition hover:bg-[#F7F4EE]"
                            >
                              <Users className="h-3.5 w-3.5 text-[#6B1D33]" />
                              Equipe do Escritório
                            </Link>
                            <Link
                              role="menuitem"
                              to="/billing"
                              onClick={() => setProfileMenuOpen(false)}
                              className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#1F191C] transition hover:bg-[#F7F4EE]"
                            >
                              <CreditCard className="h-3.5 w-3.5 text-[#6B1D33]" />
                              Plano &amp; Créditos
                            </Link>
                          </>
                        )}
                        <Link
                          role="menuitem"
                          to="/seguranca"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#1F191C] transition hover:bg-[#F7F4EE]"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-[#6B1D33]" />
                          Segurança &amp; Sigilo
                        </Link>
                      </div>

                      <div className="border-t border-[#EFEAE0] pt-1">
                        <button
                          role="menuitem"
                          type="button"
                          disabled={isLoggingOut}
                          onClick={handleLogout}
                          className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#9F1239] transition hover:bg-[#FFF1F2]"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          {isLoggingOut ? 'Saindo...' : 'Sair da conta'}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </header>

        {/* Conteúdo da Página com Transição Discreta */}
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
          <motion.div
            key={pathname}
            variants={slideUpVariants}
            initial="hidden"
            animate="visible"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        isManager={isManager}
      />
    </div>
  );
}
