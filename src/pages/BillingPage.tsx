import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  CreditCard,
  Crown,
  ExternalLink,
  History,
  Loader2,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  type BillingStatusResponse,
  type CreditPackKey,
  type PaidPlanCode,
  createBillingPortalSession,
  createCheckoutSession,
  createCreditPackCheckout,
  updateOrganizationPrivacy,
} from '../services/api';
import {
  getCachedBillingStatus,
  publishBillingStatus,
  subscribeBillingStatus,
} from '../services/billingCache';
import {
  AnimatedNumber,
  Button,
  Card,
  CardsGridSkeleton,
  EmptyState,
  ErrorState,
  SpotlightCard,
  useToast,
} from '../components/ui';

function formatHoursAndMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}min`;
}

function formatDateBr(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatBrl(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function progressPercent(used: number, limit: number): number {
  if (limit <= 0) return used > 0 ? 100 : 0;
  return Math.min(100, Math.round((used / limit) * 100));
}

function subscriptionBadge(status: BillingStatusResponse['subscriptionStatus']) {
  switch (status) {
    case 'ACTIVE':
      return {
        label: 'Assinatura ativa',
        classes: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
      };
    case 'TRIALING':
      return {
        label: 'Período de teste (Trial)',
        classes: 'bg-[#FBF6EB] text-[#6B1D33] ring-[#B5893D]/40',
      };
    case 'PAST_DUE':
      return {
        label: 'Pagamento pendente',
        classes: 'bg-rose-50 text-rose-800 ring-rose-600/20',
      };
    case 'CANCELED':
      return {
        label: 'Cancelada',
        classes: 'bg-[#F3EFE6] text-[#5A4D52] ring-[#D4CBB8]',
      };
    default:
      return {
        label: 'Trial expirado',
        classes: 'bg-amber-50 text-amber-900 ring-amber-600/25',
      };
  }
}

export function BillingPage() {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const checkoutParam = searchParams.get('checkout');
  const packParam = searchParams.get('pack');

  const [status, setStatus] = useState<BillingStatusResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkoutPlanLoading, setCheckoutPlanLoading] =
    useState<PaidPlanCode | null>(null);
  const [checkoutPackLoading, setCheckoutPackLoading] =
    useState<CreditPackKey | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [savingRetention, setSavingRetention] = useState(false);
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);
  const [simHoursNeeded, setSimHoursNeeded] = useState(18);

  const loadStatus = useCallback(async (force = true) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getCachedBillingStatus({ force });
      setStatus(data);
      publishBillingStatus(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os dados de plano e créditos.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeBillingStatus((next) => {
      if (active && next) {
        setStatus(next);
      }
    });

    // Força atualização apenas após retorno de checkout confirmado; caso contrário usa cache compartilhado (TTL 60s)
    const shouldForce = checkoutParam === 'success';
    getCachedBillingStatus({ force: shouldForce })
      .then((data) => {
        if (active) {
          setStatus(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar os dados de plano e créditos.',
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [checkoutParam]);

  const handleCheckoutPlan = async (plan: PaidPlanCode) => {
    setActionError(null);
    setCheckoutPlanLoading(plan);
    try {
      const { url } = await createCheckoutSession(plan);
      window.location.assign(url);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível iniciar o checkout da assinatura.';
      setActionError(msg);
      showToast(msg, 'error');
      setCheckoutPlanLoading(null);
    }
  };

  const handleCheckoutPack = async (packKey: CreditPackKey) => {
    setActionError(null);
    setCheckoutPackLoading(packKey);
    try {
      const { url } = await createCreditPackCheckout(packKey);
      window.location.assign(url);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível iniciar a compra do pacote de horas.';
      setActionError(msg);
      showToast(msg, 'error');
      setCheckoutPackLoading(null);
    }
  };

  const handleOpenPortal = async () => {
    setActionError(null);
    setPortalLoading(true);
    try {
      const { url } = await createBillingPortalSession();
      window.location.assign(url);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível abrir o portal Stripe.';
      setActionError(msg);
      showToast(msg, 'error');
      setPortalLoading(false);
    }
  };

  const handleRetentionChange = async (days: 30 | 60 | 90) => {
    setActionError(null);
    setSavingRetention(true);
    try {
      await updateOrganizationPrivacy({ retentionDays: days });
      await loadStatus();
      showToast(`Retenção padrão atualizada para ${days} dias.`, 'success');
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar a política de retenção.',
      );
    } finally {
      setSavingRetention(false);
    }
  };

  const dismissCheckoutNotice = () => {
    searchParams.delete('checkout');
    searchParams.delete('pack');
    setSearchParams(searchParams, { replace: true });
  };

  if (isLoading) {
    return (
      <CardsGridSkeleton
        cards={3}
        label="Carregando plano, franquia e créditos pré-pagos"
      />
    );
  }

  if (error || !status) {
    return (
      <ErrorState
        title="Erro ao carregar faturamento"
        message={error ?? 'Resposta inválida do servidor.'}
        action={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadStatus(true)}
          >
            Tentar novamente
          </Button>
        }
      />
    );
  }

  const badge = subscriptionBadge(status.subscriptionStatus);
  const monthlyUsed = status.monthlyMinutesUsed ?? status.usage.uploadMinutes;
  const monthlyLimit =
    status.monthlyMinutesLimit ?? status.limits.uploadMinutesPerCycle;
  const monthlyRemaining = Math.max(0, monthlyLimit - monthlyUsed);
  const monthlyPct = progressPercent(monthlyUsed, monthlyLimit);
  const creditBalance = status.creditMinutesBalance ?? 0;
  const creditExpiresAt = status.creditMinutesExpiresAt ?? null;
  const subscriptionPlans =
    status.subscriptionPlans ??
    status.catalog.filter((p) => p.code === 'GROWTH' || p.code === 'SCALE');
  const creditPacks = status.creditPacks ?? [];
  const creditHistory = status.creditHistory ?? [];
  const isActiveSubscriber = status.subscriptionStatus === 'ACTIVE';
  const isNearLimit = monthlyLimit > 0 && monthlyPct >= 80;

  return (
    <div className="min-w-0 space-y-8">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FBF6EB] px-3 py-1 text-xs font-semibold text-[#6B1D33] ring-1 ring-inset ring-[#B5893D]/40">
            <Crown className="h-3.5 w-3.5 text-[#B5893D]" aria-hidden="true" />
            Oitiva · Cobrança Híbrida
          </span>
          <h1 className="font-editorial mt-2 text-3xl font-semibold tracking-tight text-[#1F191C]">
            Plano, Franquia &amp; Créditos Pré-Pagos
          </h1>
          <p className="mt-1 text-sm text-[#5A4D52]">
            Consuma primeiro sua franquia mensal (ou Trial) e utilize pacotes de
            horas com validade de 12 meses sempre que precisar.
          </p>
        </div>

        {status.hasStripeCustomer && (
          <Button
            variant="outline"
            size="md"
            loading={portalLoading}
            onClick={() => void handleOpenPortal()}
            leftIcon={
              !portalLoading ? (
                <CreditCard className="h-3.5 w-3.5 text-[#6B1D33]" />
              ) : undefined
            }
            rightIcon={<ExternalLink className="h-3.5 w-3.5 text-[#8D8186]" />}
          >
            Gerenciar assinatura no Stripe
          </Button>
        )}
      </div>

      {/* Alertas de estado financeiro real */}
      {status.subscriptionStatus === 'PAST_DUE' && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#9F1239]/25 bg-[#FFF1F2] p-4 text-xs text-[#9F1239]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                Pagamento pendente na sua assinatura
              </p>
              <p className="mt-0.5">
                Atualize o método de pagamento no portal Stripe para evitar
                interrupção no processamento de novas audiências.
              </p>
            </div>
          </div>
          {status.hasStripeCustomer && (
            <Button
              variant="destructive"
              size="sm"
              loading={portalLoading}
              onClick={() => void handleOpenPortal()}
            >
              Regularizar no Stripe
            </Button>
          )}
        </div>
      )}

      {isNearLimit && creditBalance === 0 && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-[#B5893D]/40 bg-[#FFFBEB] p-4 text-xs text-[#92400E]"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">
              Franquia mensal próxima do limite ({monthlyPct}% utilizada)
            </p>
            <p className="mt-0.5">
              Restam {formatHoursAndMinutes(monthlyRemaining)} neste ciclo. Você
              pode adquirir um pacote avulso de horas ou fazer upgrade abaixo.
            </p>
          </div>
        </div>
      )}

      {/* Banners pós-checkout */}
      {checkoutParam === 'success' && (
        <div className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <p className="font-semibold">
                {packParam
                  ? 'Compra de pacote de horas confirmada!'
                  : 'Assinatura confirmada com sucesso!'}
              </p>
              <p className="mt-0.5 text-xs text-emerald-800">
                {packParam
                  ? 'Os minutos pré-pagos foram creditados na sua organização com validade de 12 meses.'
                  : 'Seu plano mensal foi ativado e os novos limites já estão liberados.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissCheckoutNotice}
            className="cursor-pointer text-xs font-semibold text-emerald-800 hover:underline"
          >
            Fechar
          </button>
        </div>
      )}

      {checkoutParam === 'canceled' && (
        <div className="flex items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">Checkout cancelado</p>
              <p className="mt-0.5 text-xs text-amber-800">
                Nenhuma cobrança foi realizada. Você pode escolher uma assinatura
                ou pacote de horas quando preferir.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissCheckoutNotice}
            className="cursor-pointer text-xs font-semibold text-amber-900 hover:underline"
          >
            Fechar
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* 2 Cards de Saldo: Franquia Mensal + Créditos Pré-Pagos */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Card 1: Franquia Mensal / Trial */}
        <section className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8D8186]">
                1 · Franquia Mensal / Ciclo Atual
              </p>
              <div className="mt-1 flex items-center gap-2.5">
                <h2 className="font-editorial text-2xl font-semibold text-[#1F191C]">
                  {status.planName}
                </h2>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${badge.classes}`}
                >
                  {badge.label}
                </span>
              </div>
            </div>
            <div className="text-right text-xs text-[#5A4D52]">
              {status.plan === 'TRIAL' && status.trialEndsAt ? (
                <p>
                  Expira em{' '}
                  <strong className="text-[#1F191C]">
                    {formatDateBr(status.trialEndsAt)}
                  </strong>
                </p>
              ) : status.currentPeriodEnd ? (
                <p>
                  Renova em{' '}
                  <strong className="text-[#1F191C]">
                    {formatDateBr(status.currentPeriodEnd)}
                  </strong>
                </p>
              ) : null}
              <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px]">
                <Users className="h-3 w-3 text-[#6B1D33]" />
                {status.usage.seats} / {status.limits.maxUsers} usuário(s)
              </p>
            </div>
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#1F191C]">
                Horas de audiência consumidas
              </span>
              <span className="font-mono text-[#5A4D52]">
                {formatHoursAndMinutes(monthlyUsed)} /{' '}
                {formatHoursAndMinutes(monthlyLimit)} ({monthlyPct}%)
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EFEAE0]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${monthlyPct}%` }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className={`h-full rounded-full ${
                  monthlyPct >= 90
                    ? 'bg-rose-600'
                    : monthlyPct >= 75
                      ? 'bg-[#B5893D]'
                      : 'bg-[#6B1D33]'
                }`}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A4D52]">
              <span>
                Restantes no ciclo:{' '}
                <strong className="font-mono text-[#1F191C]">
                  <AnimatedNumber
                    value={monthlyRemaining / 60}
                    format="hours"
                  />
                </strong>
              </span>
              <span>
                Demo TRT-15 não desconta minutos da franquia.
              </span>
            </div>
          </div>
        </section>

        {/* Card 2: Saldo de Créditos Pré-Pagos */}
        <section className="rounded-2xl border border-[#3E1825] bg-[#2B0F18] p-6 text-white shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C99D4E]">
                2 · Créditos Pré-Pagos (Validade 12 meses)
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold text-white">
                  {creditBalance === 0 ? (
                    '0 min'
                  ) : (
                    <AnimatedNumber
                      value={creditBalance / 60}
                      format="hours"
                    />
                  )}
                </span>
                <span className="text-xs text-[#D6C3C9]">disponíveis</span>
              </div>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[#C99D4E]">
              <Coins className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>

          <div className="mt-5 space-y-1.5 text-xs text-[#E3D8DC]">
            <p className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#C99D4E]" />
              {creditBalance > 0 && creditExpiresAt
                ? `Válidos até ${formatDateBr(creditExpiresAt)} (renova +12m a cada nova compra).`
                : 'Compre um pacote avulso de 5h ou 15h sem precisar de assinatura mensal.'}
            </p>
            <p className="text-[11px] text-[#C7B5BC]">
              Ordem de consumo automática: franquia mensal primeiro → créditos
              pré-pagos apenas se exceder ou se não houver assinatura ativa.
            </p>
          </div>
        </section>
      </div>

      {/* Mini-Simulador Recolhível de Pacote / Upgrade */}
      <Card padding="md">
        <button
          type="button"
          onClick={() => setIsSimulatorOpen((v) => !v)}
          aria-expanded={isSimulatorOpen}
          className="oitiva-focus flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg text-left"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FBF6EB] text-[#6B1D33] ring-1 ring-[#DFC99B]">
              <Calculator className="h-4 w-4 text-[#B5893D]" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold text-[#1F191C] sm:text-sm">
                Calcular quantas horas meu escritório precisa
              </p>
              <p className="text-[11px] text-[#5A4D52]">
                Compare Recarga +10h, Escritório (50h/mês) e Banca (150h/mês)
                conforme sua pauta mensal.
              </p>
            </div>
          </div>
          {isSimulatorOpen ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-[#5A4D52]" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-[#5A4D52]" />
          )}
        </button>

        <AnimatePresence initial={false}>
          {isSimulatorOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden"
            >
              <div className="mt-4 grid gap-4 border-t border-[#EFEAE0] pt-4 sm:grid-cols-12 sm:items-center">
                <div className="sm:col-span-7">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="billing-hours-simulator"
                      className="font-semibold text-[#1F191C]"
                    >
                      Volume mensal estimado de mídia
                    </label>
                    <span className="rounded-md bg-[#2B0F18] px-2 py-0.5 font-mono text-xs font-bold text-[#EAD09B]">
                      <AnimatedNumber value={simHoursNeeded} format="hours" />
                      /mês
                    </span>
                  </div>
                  <input
                    id="billing-hours-simulator"
                    type="range"
                    min={2}
                    max={140}
                    step={2}
                    value={simHoursNeeded}
                    onChange={(e) => setSimHoursNeeded(Number(e.target.value))}
                    className="mt-2.5 h-2 w-full cursor-pointer appearance-none rounded-full bg-[#EFEAE0] accent-[#6B1D33]"
                  />
                  <div className="mt-1 flex justify-between font-mono text-[10px] text-[#786B70]">
                    <span>2h</span>
                    <span>15h</span>
                    <span>50h</span>
                    <span>100h</span>
                    <span>140h</span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#DFC99B] bg-[#FAF8F4] p-3.5 sm:col-span-5">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#B5893D]">
                    Sugestão para {simHoursNeeded}h/mês
                  </p>
                  <p className="font-editorial mt-0.5 text-base font-semibold text-[#1F191C]">
                    {simHoursNeeded <= 10 && isActiveSubscriber
                      ? 'Recarga Assinante +10h (R$ 79)'
                      : simHoursNeeded <= 15
                        ? 'Pacote 15h Pré-Pago (R$ 149)'
                        : simHoursNeeded <= 50
                          ? 'Plano Escritório · 50h/mês (R$ 247)'
                          : 'Plano Banca · 150h/mês (R$ 597)'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#5A4D52]">
                    {simHoursNeeded <= 10 && isActiveSubscriber
                      ? 'Complemento ideal para picos pontuais sem mudar de plano.'
                      : simHoursNeeded <= 15
                        ? 'Validade de 12 meses sem renovação automática.'
                        : simHoursNeeded <= 50
                          ? 'Melhor custo por hora para pautas recorrentes de até 5 usuários.'
                          : 'Cobertura de alto volume com modelo avançado de IA.'}
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      {/* Seção A: Assinaturas Mensais (Escritório & Banca) */}
      <section className="space-y-4">
        <div>
          <h2 className="font-editorial text-2xl font-semibold text-[#1F191C]">
            Assinaturas Mensais
          </h2>
          <p className="text-xs text-[#5A4D52]">
            Melhor custo por hora para escritórios com pauta recorrente de
            audiências trabalhistas e cíveis.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {subscriptionPlans.map((plan) => {
            const isCurrent =
              status.plan === plan.code &&
              status.subscriptionStatus === 'ACTIVE';
            const paidCode = plan.code as PaidPlanCode;
            const isLoadingThis = checkoutPlanLoading === paidCode;

            return (
              <SpotlightCard
                key={plan.code}
                selected={isCurrent || Boolean(plan.popular)}
                className="flex flex-col justify-between p-6"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-editorial text-xl font-semibold text-[#1F191C]">
                      {plan.name}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      {plan.popular && (
                        <span className="rounded-full bg-[#B5893D] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                          Mais Popular
                        </span>
                      )}
                      {isCurrent && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                          <Check className="h-3 w-3" />
                          Plano atual
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className="font-mono text-3xl font-bold text-[#1F191C]">
                      R$ {plan.priceMonthlyBrl}
                    </span>
                    <span className="text-xs text-[#5A4D52]">/mês</span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[#6B1D33]">
                    {formatHoursAndMinutes(plan.uploadMinutesPerCycle)}/mês ·
                    até {plan.maxUsers} usuários
                  </p>

                  <ul className="mt-4 space-y-2 text-xs text-[#5A4D52]">
                    {plan.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1F6F50]" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isCurrent || isLoadingThis}
                  onClick={() => void handleCheckoutPlan(paidCode)}
                  className={`oitiva-focus oitiva-press mt-6 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                    isCurrent
                      ? 'cursor-default border border-emerald-200 bg-emerald-50 text-emerald-800'
                      : plan.popular
                        ? 'cursor-pointer bg-[#6B1D33] text-white hover:bg-[#521426] disabled:cursor-not-allowed disabled:opacity-60'
                        : 'cursor-pointer border border-[#6B1D33] bg-white text-[#6B1D33] hover:bg-[#6B1D33] hover:text-white disabled:cursor-not-allowed disabled:opacity-60'
                  }`}
                >
                  {isLoadingThis ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : isCurrent ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Plano ativo
                    </>
                  ) : (
                    <>
                      Assinar {plan.name}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </SpotlightCard>
            );
          })}
        </div>
      </section>

      {/* Seção B: Pacotes de Horas Avulsos (Validade 12 meses) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#1F191C]">
              Pacotes de Horas Pré-Pagos (Validade 12 meses)
            </h2>
            <p className="text-xs text-[#5A4D52]">
              Pagamento único via Stripe{status.pixEnabled ? ' (Cartão ou Pix)' : ''}.
              Sem renovação automática — use no seu ritmo durante 12 meses.
            </p>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {creditPacks.map((pack) => {
            const lockedForNonSubscribers =
              pack.subscribersOnly && !isActiveSubscriber;
            const isLoadingThis = checkoutPackLoading === pack.key;

            return (
              <SpotlightCard
                key={pack.key}
                selected={Boolean(pack.popular)}
                className="flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-editorial text-lg font-semibold text-[#1F191C]">
                      {pack.name}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      {pack.popular && (
                        <span className="rounded-full bg-[#B5893D] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                          Mais Econômico
                        </span>
                      )}
                      <span className="rounded-full bg-[#F7F4EE] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#6B1D33]">
                        {pack.hoursLabel}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-[#5A4D52]">{pack.tagline}</p>

                  <div className="mt-3 flex items-baseline gap-1.5">
                    <span className="font-mono text-2xl font-bold text-[#1F191C]">
                      R$ {pack.priceBrl}
                    </span>
                    <span className="text-[11px] text-[#5A4D52]">
                      pagamento único
                    </span>
                  </div>

                  <ul className="mt-4 space-y-1.5 text-xs text-[#5A4D52]">
                    {pack.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-1.5">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1F6F50]" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={lockedForNonSubscribers || isLoadingThis}
                  onClick={() => void handleCheckoutPack(pack.key)}
                  className={`oitiva-focus oitiva-press mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-55 ${
                    lockedForNonSubscribers
                      ? 'border border-[#E5DEC9] bg-[#F7F4EE] text-[#8D8186]'
                      : 'bg-[#2B0F18] text-white hover:bg-[#521426]'
                  }`}
                >
                  {isLoadingThis ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : lockedForNonSubscribers ? (
                    'Exclusivo para assinantes'
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5 text-[#C99D4E]" />
                      Comprar {pack.name}
                    </>
                  )}
                </button>
              </SpotlightCard>
            );
          })}
        </div>
      </section>

      {/* Extrato de Créditos (CreditLedger) */}
      <Card padding="lg">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#6B1D33]" aria-hidden="true" />
          <h2 className="font-editorial text-lg font-semibold text-[#1F191C]">
            Extrato de Créditos Pré-Pagos
          </h2>
        </div>

        {creditHistory.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={<Coins className="h-5 w-5" />}
              title="Nenhuma movimentação de créditos registrada"
              description="Quando você comprar um pacote avulso de horas ou consumir minutos excedentes da franquia, cada lançamento aparecerá aqui com data, saldo e validade auditáveis."
            />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5DEC9] text-[11px] font-semibold uppercase tracking-wider text-[#8D8186]">
                  <th className="py-2 pr-4">Data</th>
                  <th className="py-2 pr-4">Descrição</th>
                  <th className="py-2 pr-4">Movimento</th>
                  <th className="py-2 pr-4">Saldo após</th>
                  <th className="py-2">Validade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0]">
                {creditHistory.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-[#5A4D52]">
                      {formatDateBr(entry.createdAt)}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-[#1F191C]">
                      {entry.description}
                    </td>
                    <td
                      className={`py-2.5 pr-4 font-mono font-semibold ${
                        entry.minutesDelta >= 0
                          ? 'text-emerald-700'
                          : 'text-[#6B1D33]'
                      }`}
                    >
                      {entry.minutesDelta >= 0 ? '+' : ''}
                      {entry.minutesDelta} min
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[#1F191C]">
                      {formatHoursAndMinutes(entry.balanceAfter)}
                    </td>
                    <td className="py-2.5 font-mono text-[11px] text-[#5A4D52]">
                      {formatDateBr(entry.expiresAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Governança, Kill-Switch & Retenção LGPD */}
      {status.observability && (
        <section className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B1D33]">
                <Activity className="h-4 w-4" />
                Governança de IA, Custos &amp; LGPD
              </div>
              <h2 className="font-editorial mt-1 text-lg font-semibold text-[#1F191C]">
                Telemetria de Uso &amp; Retenção de Mídia
              </h2>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${
                status.observability.processingPaused
                  ? 'bg-rose-50 text-rose-800 ring-rose-300'
                  : 'bg-[#ECFDF5] text-[#0F6B4A] ring-[#0F6B4A]/25'
              }`}
            >
              {!status.observability.processingPaused && (
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0F6B4A] opacity-60 motion-reduce:animate-none" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#0F6B4A]" />
                </span>
              )}
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {status.observability.processingPaused
                ? 'Kill-Switch: Pausado'
                : 'Processamento IA Ativo'}
            </span>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div className="min-w-0 rounded-xl border border-[#EFEAE0] bg-[#FAF8F4] p-4">
              <p className="text-[11px] font-medium text-[#5A4D52]">
                Custo estimado IA no ciclo
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-[#1F191C]">
                <AnimatedNumber
                  value={status.observability.cycleCostBrlCents / 100}
                  format="currency"
                />
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#5A4D52]">
                Teto de segurança:{' '}
                {formatBrl(status.observability.costCapBrlCents)} (
                {progressPercent(
                  status.observability.cycleCostBrlCents,
                  status.observability.costCapBrlCents,
                )}
                %)
              </p>
            </div>

            <div className="min-w-0 rounded-xl border border-[#EFEAE0] bg-[#FAF8F4] p-4">
              <p className="text-[11px] font-medium text-[#5A4D52]">
                Guardrails Anti-Alucinação
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-[#1F191C]">
                <AnimatedNumber
                  value={status.observability.totalDiscardedUnverifiedPromises}
                  format="integer"
                />
              </p>
              <p className="mt-1 break-words text-[11px] leading-relaxed text-[#5A4D52]">
                citações não ancoradas descartadas automaticamente
              </p>
            </div>

            <div className="min-w-0 rounded-xl border border-[#EFEAE0] bg-[#FAF8F4] p-4">
              <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5A4D52]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#1F6F50]" />
                Retenção padrão de mídia (LGPD)
              </p>
              <div className="mt-2 flex items-center gap-1.5">
                {([30, 60, 90] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    disabled={savingRetention}
                    onClick={() => void handleRetentionChange(days)}
                    className={`oitiva-focus cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      status.observability?.retentionDays === days
                        ? 'bg-[#6B1D33] text-white'
                        : 'border border-[#E5DEC9] bg-white text-[#5A4D52] hover:border-[#6B1D33]'
                    }`}
                  >
                    {days}d
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[10.5px] text-[#5A4D52]">
                Você também pode definir retenção efêmera individual por
                processo.
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
