import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  CreditCard,
  Crown,
  ExternalLink,
  RefreshCw,
  Sparkles,
  Swords,
  Upload,
  Users,
} from 'lucide-react';
import {
  type BillingStatusResponse,
  createBillingPortalSession,
  createCheckoutSession,
  fetchBillingStatus,
  type PaidPlanCode,
  type SubscriptionStatus,
} from '../services/api';

const SUBSCRIPTION_STATUS_META: Record<
  SubscriptionStatus,
  { label: string; badgeClass: string }
> = {
  ACTIVE: {
    label: 'Ativo',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  },
  TRIALING: {
    label: 'Trial (7 dias)',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  },
  PAST_DUE: {
    label: 'Pagamento Pendente',
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  },
  CANCELED: {
    label: 'Cancelado',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  },
  EXPIRED: {
    label: 'Expirado',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  },
};

function formatMinutesAsHours(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function formatDatePtBr(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function UsageBar({
  label,
  icon,
  usedLabel,
  limitLabel,
  percent,
  lockedBadge,
}: {
  label: string;
  icon: React.ReactNode;
  usedLabel: string;
  limitLabel: string;
  percent: number;
  lockedBadge?: string;
}) {
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));
  const barColor =
    clamped >= 90
      ? 'bg-rose-500'
      : clamped >= 75
        ? 'bg-amber-500'
        : 'bg-indigo-600';

  return (
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
          {icon}
          <span>{label}</span>
        </div>
        {lockedBadge ? (
          <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700">
            {lockedBadge}
          </span>
        ) : (
          <span className="font-mono text-xs font-semibold tabular-nums text-slate-900">
            {usedLabel}{' '}
            <span className="font-normal text-slate-500">/ {limitLabel}</span>
          </span>
        )}
      </div>
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full rounded-full transition-all duration-500 ${lockedBadge ? 'bg-slate-300' : barColor}`}
          style={{ width: lockedBadge ? '0%' : `${clamped}%` }}
        />
      </div>
    </div>
  );
}

export function BillingPage() {
  const [searchParams] = useSearchParams();
  const checkoutParam = searchParams.get('checkout');

  const [status, setStatus] = useState<BillingStatusResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingPlan, setPendingPlan] = useState<PaidPlanCode | null>(null);
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);

  useEffect(() => {
    let active = true;
    fetchBillingStatus()
      .then((data) => {
        if (active) {
          setStatus(data);
          setError(null);
        }
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubscribe = async (plan: PaidPlanCode) => {
    setPendingPlan(plan);
    setActionError(null);
    try {
      const { url } = await createCheckoutSession(plan);
      window.location.assign(url);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Não foi possível iniciar o checkout.',
      );
      setPendingPlan(null);
    }
  };

  const handleOpenPortal = async () => {
    setIsOpeningPortal(true);
    setActionError(null);
    try {
      const { url } = await createBillingPortalSession();
      window.location.assign(url);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Não foi possível abrir o portal de faturamento.',
      );
      setIsOpeningPortal(false);
    }
  };

  const subMeta = status
    ? SUBSCRIPTION_STATUS_META[status.subscriptionStatus]
    : null;

  return (
    <div className="space-y-8">
      <header>
        <div className="flex items-center gap-2">
          <CreditCard className="h-6 w-6 text-indigo-600" aria-hidden="true" />
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
            Plano &amp; Consumo
          </h1>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Acompanhe o consumo da sua franquia de Upload MP4, Bot automático,
          equipe e Roleplay IA, e gerencie sua assinatura Stripe.
        </p>
      </header>

      {checkoutParam === 'success' && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          Assinatura confirmada! Seu novo plano e franquias já estão sendo
          ativados automaticamente.
        </div>
      )}

      {checkoutParam === 'canceled' && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          Checkout cancelado. Nenhuma cobrança foi realizada — você pode escolher
          um plano quando estiver pronto.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
            aria-hidden="true"
          />
          <span>{actionError}</span>
        </div>
      )}

      {isLoading || !status ? (
        <div className="space-y-6">
          <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Card Plano Atual + Consumo do Ciclo */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Plano Atual
                  </span>
                  {subMeta && (
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${subMeta.badgeClass}`}
                    >
                      {subMeta.label}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <Crown className="h-5 w-5 text-indigo-600" aria-hidden="true" />
                  <h2 className="text-2xl font-bold tracking-tight text-slate-950">
                    {status.planName}
                  </h2>
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                  {status.plan === 'TRIAL' && status.trialEndsAt ? (
                    <p>
                      Expira em{' '}
                      <strong className="font-mono text-slate-900">
                        {formatDatePtBr(status.trialEndsAt)}
                      </strong>{' '}
                      ({status.trialDaysRemaining ?? 0} dia(s) restante(s))
                    </p>
                  ) : status.currentPeriodEnd ? (
                    <p>
                      {status.cancelAtPeriodEnd
                        ? 'Encerra em '
                        : 'Renovação do ciclo em '}
                      <strong className="font-mono text-slate-900">
                        {formatDatePtBr(status.currentPeriodEnd)}
                      </strong>
                    </p>
                  ) : (
                    <p>Ciclo mensal ativo com renovação automática.</p>
                  )}

                  {status.features.enterpriseModel && (
                    <p className="inline-flex items-center gap-1 font-medium text-violet-700">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      IA Enterprise (Claude Sonnet 4.5) ativa
                    </p>
                  )}
                </div>
              </div>

              {status.hasStripeCustomer && (
                <button
                  type="button"
                  disabled={isOpeningPortal}
                  onClick={() => void handleOpenPortal()}
                  className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  {isOpeningPortal ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Abrindo portal...
                    </>
                  ) : (
                    <>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      Gerenciar Assinatura e Faturas
                    </>
                  )}
                </button>
              )}
            </section>

            {/* Consumo do Ciclo Atual */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-950">
                  Consumo do Ciclo Atual
                </h2>
                {status.limits.maxMeetingsTotal !== null && (
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-700">
                    {status.usage.meetingsCount}/{status.limits.maxMeetingsTotal}{' '}
                    reuniões no Trial
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <UsageBar
                  label="Upload / Link MP4"
                  icon={<Upload className="h-4 w-4 text-indigo-600" aria-hidden="true" />}
                  usedLabel={formatMinutesAsHours(status.usage.uploadMinutes)}
                  limitLabel={formatMinutesAsHours(
                    status.limits.uploadMinutesPerCycle,
                  )}
                  percent={
                    status.limits.uploadMinutesPerCycle > 0
                      ? (status.usage.uploadMinutes /
                          status.limits.uploadMinutesPerCycle) *
                        100
                      : 0
                  }
                />

                <UsageBar
                  label="Bot Automático"
                  icon={<Bot className="h-4 w-4 text-indigo-600" aria-hidden="true" />}
                  usedLabel={formatMinutesAsHours(status.usage.botMinutes)}
                  limitLabel={formatMinutesAsHours(
                    status.limits.botMinutesPerCycle,
                  )}
                  percent={
                    status.limits.botMinutesPerCycle > 0
                      ? (status.usage.botMinutes /
                          status.limits.botMinutesPerCycle) *
                        100
                      : 0
                  }
                  lockedBadge={
                    !status.features.bot ? 'Exclusivo planos pagos' : undefined
                  }
                />

                <UsageBar
                  label="Equipe (Assentos)"
                  icon={<Users className="h-4 w-4 text-indigo-600" aria-hidden="true" />}
                  usedLabel={String(status.usage.seats)}
                  limitLabel={`${status.limits.maxUsers} usuário(s)`}
                  percent={
                    status.limits.maxUsers > 0
                      ? (status.usage.seats / status.limits.maxUsers) * 100
                      : 0
                  }
                />

                <UsageBar
                  label="Simulações de Roleplay"
                  icon={<Swords className="h-4 w-4 text-indigo-600" aria-hidden="true" />}
                  usedLabel={String(status.usage.roleplaySessions)}
                  limitLabel={`${status.limits.roleplaySessionsPerCycle} sessões`}
                  percent={
                    status.limits.roleplaySessionsPerCycle > 0
                      ? (status.usage.roleplaySessions /
                          status.limits.roleplaySessionsPerCycle) *
                        100
                      : 0
                  }
                />
              </div>
            </section>
          </div>

          {/* Grade de Planos (4 colunas) */}
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">
                Planos Comerciais
              </h2>
              <p className="text-xs text-slate-500">
                Escolha o plano ideal para o volume de reuniões e tamanho da sua
                operação comercial.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
              {status.catalog.map((planItem) => {
                const code = planItem.code as PaidPlanCode;
                const isCurrent = status.plan === code;
                const isBusy = pendingPlan === code;

                return (
                  <div
                    key={code}
                    className={`relative flex flex-col justify-between rounded-2xl border p-6 shadow-xs transition ${
                      planItem.popular
                        ? 'border-indigo-500 bg-white ring-2 ring-indigo-500/15'
                        : 'border-slate-200/90 bg-white'
                    }`}
                  >
                    {planItem.popular && (
                      <span className="absolute -top-3 left-5 inline-flex items-center rounded-full bg-indigo-600 px-3 py-0.5 text-[11px] font-semibold text-white shadow-xs">
                        Mais Popular
                      </span>
                    )}

                    <div>
                      <h3 className="text-base font-semibold text-slate-950">
                        {planItem.name}
                      </h3>
                      <div className="mt-3 flex items-baseline gap-1">
                        <span className="font-mono text-3xl font-bold tracking-tight tabular-nums text-slate-950">
                          R$ {planItem.priceMonthlyBrl}
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          /mês
                        </span>
                      </div>

                      <ul className="mt-5 space-y-2.5">
                        {planItem.highlights.map((hl, idx) => (
                          <li
                            key={`${code}-hl-${idx}`}
                            className="flex items-start gap-2 text-xs leading-relaxed text-slate-700"
                          >
                            <Check
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                              aria-hidden="true"
                            />
                            <span>{hl}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      disabled={isCurrent || pendingPlan !== null}
                      onClick={() => void handleSubscribe(code)}
                      className={`mt-6 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                        isCurrent
                          ? 'cursor-default border border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'cursor-pointer bg-slate-950 text-white hover:bg-slate-800 disabled:opacity-50'
                      }`}
                    >
                      {isCurrent
                        ? 'Plano atual'
                        : isBusy
                          ? 'Redirecionando...'
                          : status.plan === 'TRIAL'
                            ? 'Assinar agora'
                            : 'Fazer upgrade'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
