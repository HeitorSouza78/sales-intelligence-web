import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BarChart3,
  ClipboardCheck,
  ExternalLink,
  MessageSquareWarning,
  Play,
  ShieldCheck,
  Swords,
  TrendingUp,
  Video,
} from 'lucide-react';
import { PlanLimitBanner } from '../components/PlanLimitBanner';
import {
  type CoachingDaysWindow,
  type CoachingOverviewResponse,
  fetchCoachingOverview,
  fetchPlaybooks,
  type PlaybookItem,
  PlanLimitError,
  type WeeklyEvolutionPoint,
} from '../services/api';

const DAY_WINDOWS: Array<{ value: CoachingDaysWindow; label: string }> = [
  { value: 7, label: '7 dias' },
  { value: 30, label: '30 dias' },
  { value: 90, label: '90 dias' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'V';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatMmSs(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function WeeklyEvolutionChart({ points }: { points: WeeklyEvolutionPoint[] }) {
  const width = 680;
  const height = 220;
  const padLeft = 42;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 38;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const validPoints = points.map((p, idx) => {
    const x =
      points.length === 1
        ? padLeft + innerW / 2
        : padLeft + (idx / (points.length - 1)) * innerW;
    const score = p.avgScore ?? 0;
    const y = padTop + innerH - (Math.min(100, Math.max(0, score)) / 100) * innerH;
    return { ...p, x, y, score };
  });

  const maxMeetings = Math.max(1, ...points.map((p) => p.meetingsCount));

  const linePath = validPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    validPoints.length > 0
      ? `${linePath} L ${validPoints[validPoints.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${validPoints[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : '';

  const yTicks = [0, 25, 50, 75, 100];

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Gráfico de evolução semanal de conformidade e volume de reuniões"
        className="h-56 w-full min-w-[460px]"
      >
        <defs>
          <linearGradient id="coachingAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Linhas de grade horizontais */}
        {yTicks.map((tick) => {
          const y = padTop + innerH - (tick / 100) * innerH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray={tick === 0 ? undefined : '4 4'}
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 font-mono text-[10px]"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {/* Barras sutis de volume de calls */}
        {validPoints.map((p) => {
          const barH = (p.meetingsCount / maxMeetings) * (innerH * 0.35);
          const barW = Math.min(28, Math.max(12, innerW / (points.length * 3)));
          return (
            <rect
              key={`bar-${p.weekStart}`}
              x={p.x - barW / 2}
              y={padTop + innerH - barH}
              width={barW}
              height={barH}
              rx={4}
              fill="#e2e8f0"
              opacity={0.75}
            />
          );
        })}

        {/* Área e curva de conformidade */}
        {validPoints.length > 1 && (
          <path d={areaPath} fill="url(#coachingAreaGrad)" />
        )}
        {validPoints.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#4f46e5"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Pontos e rótulos */}
        {validPoints.map((p) => (
          <g key={`pt-${p.weekStart}`}>
            <circle
              cx={p.x}
              cy={p.y}
              r={4.5}
              fill="#ffffff"
              stroke="#4f46e5"
              strokeWidth="2.5"
            />
            <text
              x={p.x}
              y={Math.max(12, p.y - 10)}
              textAnchor="middle"
              className="fill-slate-800 font-mono text-[10.5px] font-semibold"
            >
              {p.avgScore !== null ? `${Math.round(p.avgScore)}%` : '—'}
            </text>
            <text
              x={p.x}
              y={height - 16}
              textAnchor="middle"
              className="fill-slate-500 font-mono text-[10px]"
            >
              {p.weekLabel}
            </text>
            <text
              x={p.x}
              y={height - 4}
              textAnchor="middle"
              className="fill-slate-400 text-[9.5px]"
            >
              {p.meetingsCount} {p.meetingsCount === 1 ? 'call' : 'calls'}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function CoachingPage() {
  const [days, setDays] = useState<CoachingDaysWindow>(30);
  const [selectedPlaybookId, setSelectedPlaybookId] = useState<string>('');
  const [playbooks, setPlaybooks] = useState<PlaybookItem[]>([]);
  const [overview, setOverview] = useState<CoachingOverviewResponse | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [planLimitError, setPlanLimitError] = useState<PlanLimitError | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    fetchPlaybooks()
      .then((list) => {
        if (active) setPlaybooks(list);
      })
      .catch(() => {
        // Filtro de playbook opcional
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchCoachingOverview({
      days,
      ...(selectedPlaybookId ? { playbookId: selectedPlaybookId } : {}),
    })
      .then((data) => {
        if (active) {
          setOverview(data);
          setLoadError(null);
          setPlanLimitError(null);
        }
      })
      .catch((err: Error) => {
        if (!active) return;
        if (err instanceof PlanLimitError) {
          setPlanLimitError(err);
          setLoadError(null);
        } else {
          setLoadError(err.message);
          setPlanLimitError(null);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [days, selectedPlaybookId]);

  const handleDaysChange = (nextDays: CoachingDaysWindow) => {
    if (nextDays === days) return;
    setIsLoading(true);
    setDays(nextDays);
  };

  const handlePlaybookChange = (nextPlaybookId: string) => {
    setIsLoading(true);
    setSelectedPlaybookId(nextPlaybookId);
  };

  const kpis = overview?.kpis;
  const hasMeetings = (kpis?.totalMeetings ?? 0) > 0;

  return (
    <div className="space-y-8">
      {/* Cabeçalho e Filtros */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
            Coaching da Equipe
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Acompanhe evolução semanal, ranking de vendedores, objeções
            recorrentes e gargalos de playbook da sua organização.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {playbooks.length > 0 && (
            <select
              aria-label="Filtrar por Playbook"
              value={selectedPlaybookId}
              onChange={(e) => handlePlaybookChange(e.target.value)}
              className="h-10 rounded-xl border border-slate-200/90 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            >
              <option value="">Todos os playbooks</option>
              {playbooks.map((pb) => (
                <option key={pb.id} value={pb.id}>
                  {pb.name} ({pb.methodology})
                </option>
              ))}
            </select>
          )}

          <div
            role="tablist"
            aria-label="Filtrar por período"
            className="inline-flex rounded-xl border border-slate-200/90 bg-white p-1 shadow-xs"
          >
            {DAY_WINDOWS.map((option) => {
              const active = days === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleDaysChange(option.value)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-slate-950 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {planLimitError && <PlanLimitBanner error={planLimitError} />}

      {loadError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {loadError}
        </div>
      )}

      {/* 4 Cards de KPI */}
      <section
        aria-label="Indicadores de coaching"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Reuniões Auditadas
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <Video className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-slate-950">
            {isLoading ? '—' : (kpis?.totalMeetings ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Calls concluídas nos últimos {days} dias
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Conformidade Média
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2.5">
            <p className="font-mono text-2xl font-semibold tabular-nums text-slate-950">
              {isLoading
                ? '—'
                : kpis?.avgComplianceScore !== null &&
                    kpis?.avgComplianceScore !== undefined
                  ? `${kpis.avgComplianceScore}%`
                  : '—'}
            </p>
            {!isLoading &&
              kpis?.avgScoreDelta !== null &&
              kpis?.avgScoreDelta !== undefined && (
                <span
                  className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ring-1 ring-inset ${
                    kpis.avgScoreDelta >= 0
                      ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                      : 'bg-rose-50 text-rose-700 ring-rose-600/20'
                  }`}
                >
                  {kpis.avgScoreDelta >= 0 ? (
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                  )}
                  {kpis.avgScoreDelta >= 0 ? '+' : ''}
                  {kpis.avgScoreDelta} pts
                </span>
              )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Comparado aos {days} dias anteriores
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Objeções Mapeadas
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <MessageSquareWarning className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-slate-950">
            {isLoading ? '—' : (kpis?.totalObjections ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Pontos de atrito detectados pela IA
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Top Performer
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Award className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 truncate text-lg font-semibold text-slate-950">
            {isLoading ? '—' : (kpis?.topPerformer?.name ?? '—')}
          </p>
          <p className="mt-1 font-mono text-xs text-slate-500">
            {!isLoading && kpis?.topPerformer
              ? `${kpis.topPerformer.avgScore}% média · ${kpis.topPerformer.meetingsCount} call(s)`
              : 'Sem destaque no período'}
          </p>
        </div>
      </section>

      {isLoading ? (
        <div
          role="status"
          className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs"
        >
          <div className="h-52 w-full animate-pulse rounded-xl bg-slate-100" />
          <div className="h-36 w-full animate-pulse rounded-xl bg-slate-100" />
        </div>
      ) : !hasMeetings ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <BarChart3 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900">
            Nenhuma reunião concluída nos últimos {days} dias
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
            Assim que sua equipe enviar e concluir análises de gravações neste
            período, o ranking de vendedores, a curva semanal e o mapa de
            objeções aparecerão automaticamente aqui.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Ir para Reuniões
          </Link>
        </section>
      ) : (
        <>
          {/* Gráfico de Evolução Semanal */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp
                  className="h-5 w-5 text-indigo-600"
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold text-slate-950">
                  Evolução Semanal da Equipe
                </h2>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
                  Conformidade média (%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />
                  Volume de calls
                </span>
              </div>
            </div>

            {overview && overview.weeklyEvolution.length > 0 ? (
              <WeeklyEvolutionChart points={overview.weeklyEvolution} />
            ) : (
              <p className="py-8 text-center text-sm text-slate-500">
                Sem pontos suficientes para traçar a curva semanal.
              </p>
            )}
          </section>

          {/* Ranking de Vendedores */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-950">
                  Ranking de Vendedores
                </h2>
                <p className="text-xs text-slate-500">
                  Top-performers vs. oportunidades diretas de coaching 1:1
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-600">
                {overview?.sellerRanking.length ?? 0} vendedor(es)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Vendedor</th>
                    <th className="px-4 py-3">Calls</th>
                    <th className="px-4 py-3">Conformidade</th>
                    <th className="px-4 py-3">Evolução</th>
                    <th className="px-4 py-3">Ponto de Melhoria</th>
                    <th className="px-6 py-3 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overview?.sellerRanking.map((seller, idx) => {
                    const scoreVal = seller.avgScore ?? 0;
                    const barColor =
                      scoreVal >= 80
                        ? 'bg-emerald-500'
                        : scoreVal >= 60
                          ? 'bg-amber-500'
                          : 'bg-rose-500';
                    return (
                      <tr
                        key={seller.userId}
                        className="transition hover:bg-slate-50/70"
                      >
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 font-mono text-xs font-semibold text-white">
                              {getInitials(seller.name)}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-950">
                                {idx === 0 && '★ '}
                                {seller.name}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                {seller.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-700">
                          {seller.meetingsCount}
                        </td>
                        <td className="px-4 py-3.5">
                          {seller.avgScore !== null ? (
                            <div className="flex items-center gap-2.5">
                              <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className={`h-full rounded-full ${barColor}`}
                                  style={{
                                    width: `${Math.min(100, Math.max(0, scoreVal))}%`,
                                  }}
                                />
                              </div>
                              <span className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                                {seller.avgScore}%
                              </span>
                            </div>
                          ) : (
                            <span className="font-mono text-xs text-slate-400">
                              —
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {seller.trendDelta !== null ? (
                            <span
                              className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ring-1 ring-inset ${
                                seller.trendDelta >= 0
                                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                                  : 'bg-rose-50 text-rose-700 ring-rose-600/20'
                              }`}
                            >
                              {seller.trendDelta >= 0 ? '+' : ''}
                              {seller.trendDelta} pts
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">Novo</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {seller.weakestCriterion ? (
                            <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20">
                              {seller.weakestCriterion}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">
                              Sem scorecard no período
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <Link
                            to={`/?userId=${seller.userId}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                          >
                            Ver reuniões
                            <ExternalLink
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Grade Inferior (2 colunas): Top Objeções + Gargalos do Playbook */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Mapa de Top Objeções */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle
                    className="h-5 w-5 text-amber-600"
                    aria-hidden="true"
                  />
                  <h2 className="text-base font-semibold text-slate-950">
                    Mapa de Top Objeções
                  </h2>
                </div>
                <span className="font-mono text-xs text-slate-500">
                  {overview?.topObjections.length ?? 0} categoria(s)
                </span>
              </div>

              {overview && overview.topObjections.length > 0 ? (
                <ul className="space-y-4">
                  {overview.topObjections.map((obj) => {
                    const targetHref =
                      obj.sampleTimestampSeconds !== null
                        ? `/meetings/${obj.sampleMeetingId}?t=${obj.sampleTimestampSeconds}`
                        : `/meetings/${obj.sampleMeetingId}`;
                    return (
                      <li key={obj.category} className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-900">
                            {obj.category}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-semibold text-slate-600">
                              {obj.count} ({obj.percentage}%)
                            </span>
                            <Link
                              to={targetHref}
                              title={`Abrir ${obj.sampleMeetingTitle}`}
                              className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20 transition hover:bg-indigo-100"
                            >
                              <Play
                                className="h-2.5 w-2.5 fill-current"
                                aria-hidden="true"
                              />
                              Ouvir exemplo
                              {obj.sampleTimestampSeconds !== null
                                ? ` (${formatMmSs(obj.sampleTimestampSeconds)})`
                                : ''}
                            </Link>
                            <Link
                              to={`/roleplay?meetingId=${encodeURIComponent(obj.sampleMeetingId)}&category=${encodeURIComponent(obj.category)}`}
                              className="inline-flex items-center gap-1 rounded-full bg-slate-950 px-2.5 py-0.5 text-[11px] font-semibold text-white transition hover:bg-slate-800"
                            >
                              <Swords className="h-2.5 w-2.5" aria-hidden="true" />
                              Praticar no Roleplay
                            </Link>
                          </div>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-amber-500"
                            style={{
                              width: `${Math.min(100, Math.max(4, obj.percentage))}%`,
                            }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">
                  Nenhuma objeção estruturada registrada nas reuniões deste
                  período.
                </p>
              )}
            </section>

            {/* Gargalos do Playbook */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ClipboardCheck
                    className="h-5 w-5 text-indigo-600"
                    aria-hidden="true"
                  />
                  <h2 className="text-base font-semibold text-slate-950">
                    Gargalos do Playbook
                  </h2>
                </div>
                <span className="font-mono text-xs text-slate-500">
                  Taxa de falha
                </span>
              </div>

              {overview && overview.scorecardGaps.length > 0 ? (
                <ul className="space-y-4">
                  {overview.scorecardGaps.map((gap) => (
                    <li key={gap.criterionTitle} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900">
                          {gap.criterionTitle}
                        </span>
                        <span className="shrink-0 font-mono text-slate-600">
                          <strong className="text-rose-700">
                            {gap.missRate}% falha
                          </strong>{' '}
                          · média {gap.avgScore}/100 ({gap.evaluatedCount}{' '}
                          avaliações)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${
                            gap.missRate >= 50
                              ? 'bg-rose-500'
                              : gap.missRate >= 25
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                          }`}
                          style={{
                            width: `${Math.min(100, Math.max(4, gap.missRate))}%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">
                  Nenhum scorecard de playbook avaliado neste período. Selecione
                  um playbook ao enviar novos vídeos para mapear gargalos do
                  time.
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
