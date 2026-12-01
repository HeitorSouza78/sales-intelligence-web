import {
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router-dom';
import {
  AudioLines,
  CheckCircle2,
  Cloud,
  KeyRound,
  Shield,
  ShieldCheck,
  Webhook,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  mode: 'login' | 'register';
  children: ReactNode;
  footer?: ReactNode;
}

type FeatureId = 'compliance' | 'next-steps' | 'webhooks';

interface PreviewScenario {
  id: FeatureId;
  selectorLabel: string;
  selectorShort: string;
  headline: string;
  dealName: string;
  score: number;
  scoreTone: 'emerald' | 'amber' | 'cyan';
  scoreLabel: string;
  webhookStatus: string;
  webhookTarget: string;
  webhookLatency: string;
  highlights: string[];
  audioDuration: string;
}

const SCENARIOS: PreviewScenario[] = [
  {
    id: 'compliance',
    selectorLabel: 'Conformidade',
    selectorShort: 'Score de script',
    headline: 'Negociação Enterprise — 92/100',
    dealName: 'Acme Corp • Discovery Executivo',
    score: 92,
    scoreTone: 'emerald',
    scoreLabel: 'Alta aderência ao playbook',
    webhookStatus: '200 OK',
    webhookTarget: 'HubSpot CRM',
    webhookLatency: '118 ms',
    highlights: [
      'Abertura e diagnóstico validados pela IA',
      'Próximo passo com decisor confirmado',
    ],
    audioDuration: '18:42',
  },
  {
    id: 'next-steps',
    selectorLabel: 'Próximos Passos',
    selectorShort: 'Objeções e tarefas',
    headline: 'Objeção detectada — 64/100',
    dealName: 'Vortex Tech • Revisão de Proposta',
    score: 64,
    scoreTone: 'amber',
    scoreLabel: 'Atenção: objeção de orçamento',
    webhookStatus: '200 OK',
    webhookTarget: 'Alerta Slack #vendas',
    webhookLatency: '94 ms',
    highlights: [
      'Objeção: prazo de implantação de 45 dias',
      'Tarefa: enviar cronograma revisado até sexta',
    ],
    audioDuration: '24:15',
  },
  {
    id: 'webhooks',
    selectorLabel: 'Webhooks',
    selectorShort: 'CRM & HMAC',
    headline: 'Sincronização CRM — 3 tarefas entregues',
    dealName: 'NovaCloud • Fechamento Comercial',
    score: 92,
    scoreTone: 'cyan',
    scoreLabel: 'Assinatura HMAC-SHA256 verificada',
    webhookStatus: '200 OK',
    webhookTarget: 'Zapier → Pipedrive',
    webhookLatency: '106 ms',
    highlights: [
      '3 itens de ação sincronizados no negócio',
      'Resumo executivo anexado automaticamente',
    ],
    audioDuration: '15:09',
  },
];

const FEATURE_ICONS: Record<FeatureId, typeof ShieldCheck> = {
  compliance: ShieldCheck,
  'next-steps': CheckCircle2,
  webhooks: Webhook,
};

const WAVE_BAR_HEIGHTS = [
  38, 66, 48, 86, 62, 95, 54, 78, 42, 88, 70, 52, 92, 60, 74, 46,
];

const ROTATION_INTERVAL_MS = 4500;

export function AuthLayout({
  title,
  subtitle,
  mode,
  children,
  footer,
}: AuthLayoutProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const leftPanelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (isPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SCENARIOS.length);
    }, ROTATION_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [isPaused]);

  const handleMouseMove = (event: MouseEvent<HTMLElement>) => {
    const panel = leftPanelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    panel.style.setProperty('--spot-x', `${x}px`);
    panel.style.setProperty('--spot-y', `${y}px`);
  };

  const activeScenario = SCENARIOS[activeIndex];

  const scoreAccentClass =
    activeScenario.scoreTone === 'emerald'
      ? 'text-emerald-400'
      : activeScenario.scoreTone === 'amber'
        ? 'text-amber-300'
        : 'text-cyan-300';

  const scoreBarClass =
    activeScenario.scoreTone === 'emerald'
      ? 'bg-emerald-400'
      : activeScenario.scoreTone === 'amber'
        ? 'bg-amber-400'
        : 'bg-cyan-400';

  return (
    <div className="grid min-h-screen grid-cols-1 bg-slate-50 text-slate-950 md:grid-cols-[48%_52%] lg:grid-cols-[55%_45%]">
      {/* Painel Esquerdo Escuro (55% Desktop / 48% Tablet) */}
      <aside
        ref={leftPanelRef}
        onMouseMove={handleMouseMove}
        className="relative hidden flex-col overflow-hidden border-r border-white/[0.08] bg-[#09090b] px-8 py-8 text-white md:flex lg:px-12 lg:py-10 xl:px-14"
      >
        {/* Textura dot-grid mascarada + Brilho difuso atrás do showcase + Spotlight */}
        <div
          aria-hidden="true"
          className="auth-dot-grid pointer-events-none absolute inset-0 opacity-65"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 h-[440px] w-[520px] -translate-x-1/2 -translate-y-1/3 rounded-full bg-indigo-600/18 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -left-20 h-72 w-72 rounded-full bg-violet-600/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="auth-spotlight pointer-events-none absolute inset-0"
        />

        {/* Barra superior: BrandLogo + selo discreto */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <BrandLogo theme="dark" showSubtitle />

          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-zinc-400">
            <span
              className="h-1.5 w-1.5 rounded-full bg-cyan-400"
              aria-hidden="true"
            />
            Demonstração ilustrativa
          </span>
        </div>

        {/* Bloco central unificado (elimina o vazio no centro do painel) */}
        <div className="relative z-10 my-auto flex flex-col gap-7 py-8">
          <div>
            <h2 className="max-w-xl text-3xl font-semibold leading-[1.1] tracking-tight text-white lg:text-4xl">
              Transforme gravações comerciais em{' '}
              <span className="bg-gradient-to-r from-indigo-300 via-violet-300 to-cyan-300 bg-clip-text text-transparent">
                receita previsível.
              </span>
            </h2>
            <p className="mt-3.5 max-w-lg text-sm leading-relaxed text-zinc-400">
              Auditoria de script por IA, extração automática de próximos passos
              e sincronização segura com CRM em um só fluxo.
            </p>
          </div>

          {/* Showcase Interativo + Bento Grid */}
          <div
            className="space-y-3.5"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onFocusCapture={() => setIsPaused(true)}
            onBlurCapture={() => setIsPaused(false)}
          >
            {/* 3 Seletores Interativos */}
            <div
              role="tablist"
              aria-label="Recursos em destaque"
              className="grid grid-cols-3 gap-2"
            >
              {SCENARIOS.map((scenario, idx) => {
                const Icon = FEATURE_ICONS[scenario.id];
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={scenario.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveIndex(idx)}
                    className={`relative cursor-pointer overflow-hidden rounded-xl border px-3 py-2.5 text-left transition ${
                      isSelected
                        ? 'border-indigo-400/45 bg-white/[0.07] text-white shadow-sm'
                        : 'border-white/[0.08] bg-white/[0.025] text-zinc-400 hover:border-white/[0.16] hover:bg-white/[0.045] hover:text-zinc-200'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isSelected ? 'text-indigo-300' : 'text-zinc-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate text-xs font-semibold tracking-tight">
                        {scenario.selectorLabel}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                      {scenario.selectorShort}
                    </p>

                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[2px] bg-white/10"
                      >
                        <span
                          key={`${scenario.id}-${isPaused ? 'paused' : 'running'}`}
                          className={`block h-full bg-gradient-to-r from-indigo-400 via-violet-400 to-cyan-400 ${
                            isPaused ? 'w-full' : 'auth-scenario-progress'
                          }`}
                        />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Bento Grid */}
            <div className="grid grid-cols-12 gap-3">
              {/* Card Principal do Cenário Ativo */}
              <div
                key={activeScenario.id}
                className="auth-fade-in col-span-12 rounded-2xl border border-white/[0.09] bg-white/[0.035] p-4.5 backdrop-blur-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-indigo-300/90">
                      {activeScenario.dealName}
                    </p>
                    <p className="mt-1 text-sm font-semibold tracking-tight text-white">
                      {activeScenario.headline}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
                    {activeScenario.scoreLabel}
                  </span>
                </div>

                <ul className="mt-3.5 space-y-1.5">
                  {activeScenario.highlights.map((line) => (
                    <li
                      key={line}
                      className="flex items-center gap-2 text-xs text-zinc-300"
                    >
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400"
                        aria-hidden="true"
                      />
                      <span className="truncate">{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Mini-card 1: Waveform de Áudio */}
              <div className="col-span-12 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 backdrop-blur-md lg:col-span-5">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span className="inline-flex items-center gap-1.5 font-medium text-zinc-300">
                    <AudioLines
                      className="h-3.5 w-3.5 text-indigo-300"
                      aria-hidden="true"
                    />
                    Áudio IA
                  </span>
                  <span className="font-mono text-[10px] tabular-nums text-zinc-400">
                    {activeScenario.audioDuration}
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="mt-3.5 flex h-9 items-center justify-between gap-1"
                >
                  {WAVE_BAR_HEIGHTS.map((height, i) => (
                    <span
                      key={i}
                      className="auth-wave-bar w-1 rounded-full bg-gradient-to-t from-indigo-500/80 via-violet-400 to-cyan-300/90"
                      style={{
                        height: `${height}%`,
                        animationDelay: `${i * 90}ms`,
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Mini-card 2: Score IA */}
              <div className="col-span-6 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 backdrop-blur-md lg:col-span-3">
                <p className="text-[11px] font-medium text-zinc-400">
                  Score IA
                </p>
                <div className="mt-2 flex items-baseline gap-1 font-mono tabular-nums">
                  <span
                    className={`text-2xl font-semibold tracking-tight transition-colors duration-300 ${scoreAccentClass}`}
                  >
                    {activeScenario.score}
                  </span>
                  <span className="text-xs text-zinc-500">/100</span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${scoreBarClass}`}
                    style={{ width: `${activeScenario.score}%` }}
                  />
                </div>
              </div>

              {/* Mini-card 3: Status de Entrega CRM Webhook */}
              <div className="col-span-6 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 backdrop-blur-md lg:col-span-4">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[11px] font-medium text-zinc-400">
                    Webhook CRM
                  </p>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-emerald-300 ring-1 ring-emerald-500/25">
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                      aria-hidden="true"
                    />
                    {activeScenario.webhookStatus}
                  </span>
                </div>
                <p className="mt-2 truncate text-xs font-medium text-zinc-200">
                  {activeScenario.webhookTarget}
                </p>
                <p className="mt-1 font-mono text-[10px] tabular-nums text-zinc-400">
                  HMAC-SHA256 • {activeScenario.webhookLatency}
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Painel Direito Claro com dot-grid quase imperceptível */}
      <main className="auth-dot-grid-light relative flex flex-col items-center justify-center bg-slate-50/80 px-5 py-10 sm:px-8 lg:px-12">
        <div key={mode} className="auth-fade-in w-full max-w-[420px]">
          {/* Cabeçalho compacto no Mobile */}
          <div className="mb-7 flex items-center justify-between md:hidden">
            <BrandLogo theme="light" size="sm" />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
              <span
                className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                aria-hidden="true"
              />
              AI SaaS
            </span>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-8px_rgba(15,23,42,0.08)] sm:p-8">
            {/* Segmented Control (Entrar | Criar conta) */}
            <nav
              aria-label="Alternar entre entrar e criar conta"
              className="mb-6 grid grid-cols-2 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1"
            >
              <Link
                to="/login"
                aria-current={mode === 'login' ? 'page' : undefined}
                className={`rounded-lg py-2 text-center text-xs font-semibold transition ${
                  mode === 'login'
                    ? 'bg-white text-slate-950 shadow-xs ring-1 ring-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Entrar
              </Link>
              <Link
                to="/register"
                aria-current={mode === 'register' ? 'page' : undefined}
                className={`rounded-lg py-2 text-center text-xs font-semibold transition ${
                  mode === 'register'
                    ? 'bg-white text-slate-950 shadow-xs ring-1 ring-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Criar conta
              </Link>
            </nav>

            <div className="mb-6">
              <h1 className="text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">
                {title}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {subtitle}
              </p>
            </div>

            {children}
          </div>

          {footer && (
            <div className="mt-5 text-center text-sm text-slate-600">
              {footer}
            </div>
          )}

          {/* Rodapé de confiança B2B em linha única no desktop */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 text-[11px] font-medium text-slate-500 sm:flex-nowrap sm:whitespace-nowrap">
            <span className="inline-flex items-center gap-1">
              <Shield className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              Isolamento Multi-tenant
            </span>
            <span aria-hidden="true" className="text-slate-300">
              •
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[10.5px]">
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              Assinatura HMAC-SHA256
            </span>
            <span aria-hidden="true" className="text-slate-300">
              •
            </span>
            <span className="inline-flex items-center gap-1">
              <Cloud className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              Infra AWS
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
