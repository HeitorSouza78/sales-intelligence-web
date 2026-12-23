import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AudioLines,
  CheckCircle2,
  FileText,
  Lock,
  Scale,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { AmbientAurora } from './ui/AmbientAurora';
import { AnimatedTabs } from './ui/AnimatedTabs';
import { LiveWaveform } from './ui/LiveWaveform';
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

const ROTATION_INTERVAL_MS = 7000;

export function AuthLayout({
  title,
  subtitle,
  mode,
  children,
  footer,
}: AuthLayoutProps) {
  const reducedMotion = useReducedMotion();
  const asideRef = useRef<HTMLElement | null>(null);
  const [activeId, setActiveId] = useState<FeatureId>('contradiction');
  const [isPaused, setIsPaused] = useState(false);
  const [waveProgress, setWaveProgress] = useState(0.38);

  const handleAsideMouseMove = (e: MouseEvent<HTMLElement>) => {
    if (reducedMotion || !asideRef.current) return;
    const rect = asideRef.current.getBoundingClientRect();
    asideRef.current.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    asideRef.current.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  useEffect(() => {
    if (isPaused || reducedMotion) return;

    const ids: FeatureId[] = ['contradiction', 'speakers', 'docx'];
    const timer = window.setInterval(() => {
      setActiveId((prev) => {
        const nextIdx = (ids.indexOf(prev) + 1) % ids.length;
        return ids[nextIdx];
      });
    }, ROTATION_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [isPaused, reducedMotion]);

  useEffect(() => {
    if (isPaused || reducedMotion) return;
    const timer = window.setInterval(() => {
      setWaveProgress((prev) => (prev >= 0.96 ? 0.08 : prev + 0.025));
    }, 200);
    return () => window.clearInterval(timer);
  }, [isPaused, reducedMotion]);

  const activeScenario =
    SCENARIOS.find((s) => s.id === activeId) ?? SCENARIOS[0];

  const badgeClass =
    activeScenario.badgeTone === 'emerald'
      ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
      : activeScenario.badgeTone === 'gold'
        ? 'border-[#C99D4E]/45 bg-[#C99D4E]/15 text-[#E8CF9C]'
        : 'border-amber-400/40 bg-amber-500/15 text-amber-200';

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#F7F4EE] text-[#1F191C] md:grid-cols-[48%_52%] lg:grid-cols-[54%_46%]">
      {/* Painel Esquerdo Vinho Profundo */}
      <aside
        ref={asideRef}
        onMouseMove={handleAsideMouseMove}
        className="relative hidden flex-col overflow-hidden border-r border-white/10 bg-[#2B0F18] px-8 py-8 text-white md:flex lg:px-12 lg:py-10 xl:px-14"
      >
        <AmbientAurora intensity="medium" />

        {/* Topo */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link to="/" className="oitiva-focus-dark rounded-lg">
            <OitivaLogo
              variant="light"
              showSubtitle
              subtitle="Auditoria de Prova Oral"
            />
          </Link>

          <Link
            to="/seguranca"
            className="oitiva-focus-dark inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 text-[11px] font-medium text-[#EFEAE0] transition hover:border-[#C99D4E]/50 hover:bg-white/10"
          >
            <ShieldCheck
              className="h-3.5 w-3.5 text-[#C99D4E]"
              aria-hidden="true"
            />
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

          {/* Showcase Interativo com AnimatedTabs */}
          <div
            className="space-y-3.5"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
            onFocusCapture={() => setIsPaused(true)}
            onBlurCapture={() => setIsPaused(false)}
          >
            <AnimatedTabs<FeatureId>
              ariaLabel="Recursos da Oitiva"
              variant="dark"
              fullWidth
              size="sm"
              layoutId="auth-preview-tabs"
              value={activeId}
              onChange={(next) => {
                setActiveId(next);
                setIsPaused(true);
              }}
              items={[
                {
                  id: 'contradiction',
                  label: 'Contradições',
                  icon: <Scale className="h-3.5 w-3.5 text-[#C99D4E]" />,
                },
                {
                  id: 'speakers',
                  label: 'Depoentes',
                  icon: <AudioLines className="h-3.5 w-3.5 text-[#C99D4E]" />,
                },
                {
                  id: 'docx',
                  label: 'Word (.docx)',
                  icon: <FileText className="h-3.5 w-3.5 text-[#C99D4E]" />,
                },
              ]}
            />

            <AnimatePresence mode="wait">
              <motion.div
                key={activeScenario.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="rounded-2xl border border-white/14 bg-white/[0.05] p-5 backdrop-blur-md"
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

                {activeScenario.id === 'docx' ? (
                  <div className="mt-3.5 rounded-xl border border-white/15 bg-white/[0.06] p-3.5 text-xs text-[#F5EFE4]">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2 font-mono text-[10px] text-[#EAD09B]">
                      <span>ABNT A4 · RECUO 4 CM</span>
                      <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-200">
                        SEGREDO DE JUSTIÇA
                      </span>
                    </div>
                    <p className="mt-2 border-l-2 border-[#C99D4E] pl-3 italic leading-relaxed">
                      {activeScenario.quote}
                    </p>
                  </div>
                ) : (
                  <blockquote className="mt-3.5 rounded-r-xl border-l-[3px] border-[#C99D4E] bg-black/20 px-3.5 py-2.5 text-xs italic leading-relaxed text-[#F5EFE4]">
                    {activeScenario.quote}
                  </blockquote>
                )}

                {activeScenario.id === 'speakers' && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-[#C99D4E]/45 bg-[#C99D4E]/15 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#EAD09B]">
                      Amostra 5s · 04:12–04:17
                    </span>
                    <span className="rounded-full border border-rose-400/35 bg-rose-500/15 px-2.5 py-0.5 text-[10.5px] font-semibold text-rose-200">
                      Sujeito a Confissão (CLT)
                    </span>
                  </div>
                )}

                <div className="mt-3.5 space-y-3">
                  <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-3 py-2">
                    <LiveWaveform
                      variant="dark"
                      isPlaying={!isPaused}
                      progress={waveProgress}
                      onSeek={(ratio) => {
                        setIsPaused(true);
                        setWaveProgress(ratio);
                      }}
                      ariaLabel="Onda acústica demonstrativa da Oitiva"
                    />
                    <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-[#EAD09B]">
                      {activeScenario.audioDuration}
                    </span>
                  </div>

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
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Rodapé do painel vinho */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-[11px] text-[#C7B5BC]">
          <span>Sem robôs intrusivos nas audiências</span>
          <span>Zero treinamento em modelos de IA</span>
        </div>
      </aside>

      {/* Painel Direito — Papel Quente com textura arquitetônica sutil */}
      <main
        className="relative flex flex-col items-center justify-center bg-[#F7F4EE] px-5 py-10 sm:px-8 lg:px-12"
        style={{
          backgroundImage:
            'radial-gradient(rgba(107, 29, 51, 0.06) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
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

          <div className="rounded-2xl border border-[#E5DEC9] bg-white p-7 shadow-[0_1px_2px_rgba(43,15,24,0.04),0_18px_40px_-14px_rgba(43,15,24,0.12)] sm:p-8">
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
