import {
  type ReactNode,
  useEffect,
  useState,
} from 'react';
import { Link } from 'react-router-dom';
import {
  AudioLines,
  CheckCircle2,
  FileText,
  Lock,
  Scale,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { OitivaLogo } from './ui/OitivaLogo';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  mode: 'login' | 'register';
  children: ReactNode;
  footer?: ReactNode;
}

type FeatureId = 'contradiction' | 'speakers' | 'docx';

interface PreviewScenario {
  id: FeatureId;
  selectorLabel: string;
  selectorShort: string;
  headline: string;
  caseLabel: string;
  badge: string;
  badgeTone: 'amber' | 'gold' | 'emerald';
  quote: string;
  highlights: string[];
  audioDuration: string;
}

const SCENARIOS: PreviewScenario[] = [
  {
    id: 'contradiction',
    selectorLabel: 'Contradições',
    selectorShort: 'Áudio × Peças',
    headline: 'Preposto contradiz Contestação (fls. 14)',
    caseLabel: 'TRT-15 · Processo 0010452-18.2025.5.15.0042',
    badge: 'Ancorada no áudio — conferir',
    badgeTone: 'amber',
    quote:
      '“O sistema de ponto travava às 18h, mas o pessoal ficava fechando o caixa até 19h30.”',
    highlights: [
      'Citação literal verificada no segmento S014 (14:22)',
      'Contrasta com a tese de jornada britânica na contestação',
    ],
    audioDuration: '42:18',
  },
  {
    id: 'speakers',
    selectorLabel: 'Depoentes',
    selectorShort: 'Peso probatório',
    headline: 'Amostra de 5s + Rotulação por Papel Jurídico',
    caseLabel: 'Audiência de Instrução · 4 participantes',
    badge: 'Confissão possível (CLT)',
    badgeTone: 'gold',
    quote:
      'Speaker 1 → Preposto da Reclamada (Art. 843 §1º CLT) · Speaker 2 → Informante (peso reduzido).',
    highlights: [
      'Ouça 5 segundos de cada voz e rotule o depoente em 1 clique',
      'Edição inline da transcrição preservando o texto bruto original',
    ],
    audioDuration: '31:05',
  },
  {
    id: 'docx',
    selectorLabel: 'Word (.docx)',
    selectorShort: 'Caderno de Prova',
    headline: 'Alegações Finais com carimbo de conferência',
    caseLabel: 'Exportação Forense ABNT · A4',
    badge: 'Conferida por humano',
    badgeTone: 'emerald',
    quote:
      '[CONFERIDA NO ÁUDIO POR Dra. Helena Costa EM 18/12/2026 14:22] — pronto para protocolar.',
    highlights: [
      'Matriz de Prova por Tese + Índice de Depoentes + Incidentes',
      'Selo automático de Segredo de Justiça no cabeçalho quando ativo',
    ],
    audioDuration: '19:44',
  },
];

const FEATURE_ICONS: Record<FeatureId, typeof Scale> = {
  contradiction: Scale,
  speakers: AudioLines,
  docx: FileText,
};

const WAVE_BAR_HEIGHTS = [
  36, 64, 48, 88, 60, 96, 52, 78, 42, 86, 68, 50, 90, 58, 74, 44,
];

const ROTATION_INTERVAL_MS = 5000;

export function AuthLayout({
  title,
  subtitle,
  mode,
  children,
  footer,
}: AuthLayoutProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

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

  const activeScenario = SCENARIOS[activeIndex];

  const badgeClass =
    activeScenario.badgeTone === 'emerald'
      ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
      : activeScenario.badgeTone === 'gold'
        ? 'border-[#C99D4E]/45 bg-[#C99D4E]/15 text-[#E8CF9C]'
        : 'border-amber-400/40 bg-amber-500/15 text-amber-200';

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#F7F4EE] text-[#1F191C] md:grid-cols-[48%_52%] lg:grid-cols-[54%_46%]">
      {/* Painel Esquerdo Vinho Profundo */}
      <aside className="relative hidden flex-col overflow-hidden border-r border-white/10 bg-[#2B0F18] px-8 py-8 text-white md:flex lg:px-12 lg:py-10 xl:px-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -left-24 h-80 w-80 rounded-full bg-[#6B1D33]/45 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 bottom-0 h-80 w-80 rounded-full bg-[#B5893D]/14 blur-[120px]"
        />

        {/* Topo */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link to="/" className="oitiva-focus-dark rounded-lg">
            <OitivaLogo variant="light" showSubtitle subtitle="Auditoria de Prova Oral" />
          </Link>

          <Link
            to="/seguranca"
            className="oitiva-focus-dark inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 text-[11px] font-medium text-[#EFEAE0] transition hover:border-[#C99D4E]/50 hover:bg-white/10"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#C99D4E]" aria-hidden="true" />
            LGPD &amp; Segredo de Justiça
          </Link>
        </div>

        {/* Bloco Central Editorial */}
        <div className="relative z-10 my-auto flex flex-col gap-7 py-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C99D4E]">
              Plataforma Forense · Trabalhista &amp; Cível
            </p>
            <h2 className="font-editorial mt-3 max-w-xl text-3xl font-semibold leading-[1.12] tracking-tight text-white lg:text-[2.35rem]">
              Transforme horas de audiência em{' '}
              <span className="text-[#E3C17A]">
                Caderno de Prova pronto para o Word.
              </span>
            </h2>
            <p className="mt-3.5 max-w-lg text-sm leading-relaxed text-[#E3D8DC]">
              Transcreva com diarização jurídica, cruze depoimentos contra a
              Inicial e a Contestação e confira cada citação no áudio original
              antes de protocolar.
            </p>
          </div>

          {/* Showcase Interativo */}
          <div
            className="space-y-3.5"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onFocusCapture={() => setIsPaused(true)}
            onBlurCapture={() => setIsPaused(false)}
          >
            <div
              role="tablist"
              aria-label="Recursos da Oitiva"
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
                    className={`oitiva-focus-dark relative cursor-pointer overflow-hidden rounded-xl border px-3 py-2.5 text-left transition ${
                      isSelected
                        ? 'border-[#C99D4E]/60 bg-white/[0.09] text-white shadow-xs'
                        : 'border-white/10 bg-white/[0.03] text-[#CFC1C6] hover:border-white/20 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isSelected ? 'text-[#C99D4E]' : 'text-[#9F8C93]'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate text-xs font-semibold">
                        {scenario.selectorLabel}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#BBAAB0]">
                      {scenario.selectorShort}
                    </p>
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[2px] bg-[#C99D4E]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div
              key={activeScenario.id}
              className="oitiva-fade-up rounded-2xl border border-white/12 bg-white/[0.05] p-5 backdrop-blur-md"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-[10.5px] uppercase tracking-wider text-[#C99D4E]">
                    {activeScenario.caseLabel}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    {activeScenario.headline}
                  </p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}
                >
                  {activeScenario.badge}
                </span>
              </div>

              <blockquote className="mt-3.5 rounded-r-xl border-l-[3px] border-[#C99D4E] bg-black/20 px-3.5 py-2.5 text-xs italic leading-relaxed text-[#F5EFE4]">
                {activeScenario.quote}
              </blockquote>

              <div className="mt-3.5 flex items-end justify-between gap-4">
                <ul className="space-y-1.5">
                  {activeScenario.highlights.map((line) => (
                    <li
                      key={line}
                      className="flex items-center gap-2 text-xs text-[#E3D8DC]"
                    >
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0 text-[#C99D4E]"
                        aria-hidden="true"
                      />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>

                <div className="hidden shrink-0 flex-col items-end lg:flex">
                  <span className="font-mono text-[10px] text-[#C99D4E]">
                    {activeScenario.audioDuration}
                  </span>
                  <div
                    aria-hidden="true"
                    className="mt-1.5 flex h-7 items-center gap-0.5"
                  >
                    {WAVE_BAR_HEIGHTS.slice(0, 10).map((h, i) => (
                      <span
                        key={i}
                        className="w-1 rounded-full bg-[#C99D4E]/75"
                        style={{ height: `${h}%` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Rodapé do painel vinho */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-[11px] text-[#C7B5BC]">
          <span>Sem robôs intrusivos nas audiências</span>
          <span>Zero treinamento em modelos de IA</span>
        </div>
      </aside>

      {/* Painel Direito — Papel Quente */}
      <main className="relative flex flex-col items-center justify-center bg-[#F7F4EE] px-5 py-10 sm:px-8 lg:px-12">
        <div key={mode} className="oitiva-fade-up w-full max-w-[430px]">
          <div className="mb-7 flex items-center justify-between md:hidden">
            <Link to="/">
              <OitivaLogo variant="dark" size="sm" />
            </Link>
            <Link
              to="/seguranca"
              className="inline-flex items-center gap-1 rounded-full border border-[#E5DEC9] bg-white px-2.5 py-1 text-[11px] font-medium text-[#5A4D52]"
            >
              <Shield className="h-3 w-3 text-[#6B1D33]" aria-hidden="true" />
              Sigilo &amp; LGPD
            </Link>
          </div>

          <div className="rounded-2xl border border-[#E5DEC9] bg-white p-7 shadow-[0_1px_2px_rgba(43,15,24,0.04),0_14px_32px_-12px_rgba(43,15,24,0.1)] sm:p-8">
            <nav
              aria-label="Alternar entre entrar e criar conta"
              className="mb-6 grid grid-cols-2 rounded-xl border border-[#E5DEC9] bg-[#F7F4EE] p-1"
            >
              <Link
                to="/login"
                aria-current={mode === 'login' ? 'page' : undefined}
                className={`oitiva-focus rounded-lg py-2 text-center text-xs font-semibold transition ${
                  mode === 'login'
                    ? 'bg-[#6B1D33] text-white shadow-xs'
                    : 'text-[#5A4D52] hover:text-[#1F191C]'
                }`}
              >
                Entrar
              </Link>
              <Link
                to="/register"
                aria-current={mode === 'register' ? 'page' : undefined}
                className={`oitiva-focus rounded-lg py-2 text-center text-xs font-semibold transition ${
                  mode === 'register'
                    ? 'bg-[#6B1D33] text-white shadow-xs'
                    : 'text-[#5A4D52] hover:text-[#1F191C]'
                }`}
              >
                Criar conta
              </Link>
            </nav>

            <div className="mb-6">
              <h1 className="font-editorial text-2xl font-semibold tracking-tight text-[#1F191C]">
                {title}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[#5A4D52]">
                {subtitle}
              </p>
            </div>

            {children}
          </div>

          {footer && (
            <div className="mt-5 text-center text-sm text-[#5A4D52]">
              {footer}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px] font-medium text-[#5A4D52]">
            <span className="inline-flex items-center gap-1">
              <Lock className="h-3.5 w-3.5 text-[#6B1D33]" aria-hidden="true" />
              Art. 189 CPC · ACL por Processo
            </span>
            <span aria-hidden="true" className="text-[#D4CBB8]">
              •
            </span>
            <Link
              to="/seguranca"
              className="oitiva-focus inline-flex items-center gap-1 rounded text-[#6B1D33] hover:underline"
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              Política de Sigilo &amp; LGPD
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
