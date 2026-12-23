import { type MouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Clock,
  FileDown,
  FileText,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Scale,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Users,
} from 'lucide-react';
import {
  AmbientAurora,
  AnimatedNumber,
  AnimatedTabs,
  LiveWaveform,
  OitivaLogo,
  SpotlightCard,
  slideUpVariants,
  staggerContainerVariants,
} from '../components/ui';

type PreviewTab = 'contradictions' | 'witness' | 'docx';
type PricingMode = 'monthly' | 'packs';
type DurationOption = 45 | 90 | 120;

const PREVIEW_TABS_ORDER: PreviewTab[] = ['contradictions', 'witness', 'docx'];
const AUTO_ROTATE_MS = 6500;

interface QuoteSegment {
  text: string;
  threshold: number;
  highlight?: boolean;
}

const PREPOSTO_QUOTE_PARTS: QuoteSegment[] = [
  { text: '“O sistema de ponto ', threshold: 0.05 },
  { text: 'travava às 18h00', threshold: 0.28, highlight: true },
  { text: ', mas o pessoal ficava ', threshold: 0.52 },
  { text: 'fechando o caixa até 19h30', threshold: 0.72, highlight: true },
  { text: ' quase todo dia.”', threshold: 0.9 },
];

interface PlanRecommendation {
  name: string;
  priceBrl: number;
  mode: PricingMode;
  cardKey: 'PACK_5H' | 'PACK_15H' | 'GROWTH' | 'SCALE';
  billingSuffix: string;
  includedHours: number;
  costPerHour: number;
  reason: string;
}

function computePlanRecommendation(totalHours: number): PlanRecommendation {
  if (totalHours <= 5) {
    return {
      name: 'Avulso 5h',
      priceBrl: 59,
      mode: 'packs',
      cardKey: 'PACK_5H',
      billingSuffix: 'pagamento único (12 meses)',
      includedHours: 5,
      costPerHour: 59 / 5,
      reason: 'Ideal para volume pontual sem mensalidade fixa.',
    };
  }
  if (totalHours <= 15) {
    return {
      name: 'Pacote 15h',
      priceBrl: 149,
      mode: 'packs',
      cardKey: 'PACK_15H',
      billingSuffix: 'pagamento único (12 meses)',
      includedHours: 15,
      costPerHour: 149 / 15,
      reason: 'Melhor custo-benefício avulso para pautas sazonais.',
    };
  }
  if (totalHours <= 50) {
    return {
      name: 'Escritório (50h/mês)',
      priceBrl: 247,
      mode: 'monthly',
      cardKey: 'GROWTH',
      billingSuffix: '/ mês · até 5 usuários',
      includedHours: 50,
      costPerHour: 247 / Math.max(totalHours, 1),
      reason: 'Assinatura recorrente com menor custo por hora e recarga de +10h.',
    };
  }
  return {
    name: 'Banca (150h/mês)',
    priceBrl: 597,
    mode: 'monthly',
    cardKey: 'SCALE',
    billingSuffix: '/ mês · até 15 usuários',
    includedHours: 150,
    costPerHour: 597 / Math.max(totalHours, 1),
    reason: 'Alto volume com modelo avançado de IA e prioridade no cruzamento.',
  };
}

export function LandingPage() {
  const reducedMotion = useReducedMotion();
  const heroRef = useRef<HTMLElement | null>(null);

  // Estado do Preview Forense Vivo
  const [activeTab, setActiveTab] = useState<PreviewTab>('contradictions');
  const [isAutoRotatePaused, setIsAutoRotatePaused] = useState(false);
  const [demoVerified, setDemoVerified] = useState(false);
  const [demoSecretJustice, setDemoSecretJustice] = useState(true);
  const [isPlayingDemoAudio, setIsPlayingDemoAudio] = useState(true);
  const [demoProgress, setDemoProgress] = useState(0.42);

  // Estado do Simulador Interativo & Preços
  const [hearingsPerMonth, setHearingsPerMonth] = useState(12);
  const [avgDurationMin, setAvgDurationMin] = useState<DurationOption>(90);
  const [pricingMode, setPricingMode] = useState<PricingMode>('monthly');
  const [highlightedPlanKey, setHighlightedPlanKey] = useState<
    PlanRecommendation['cardKey'] | null
  >(null);

  // Halo do cursor no Hero sem re-render
  const handleHeroMouseMove = (e: MouseEvent<HTMLElement>) => {
    if (reducedMotion || !heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    heroRef.current.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    heroRef.current.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  // Auto-rotação das 3 abas do preview a cada 6,5s (pausa no clique ou reducedMotion)
  useEffect(() => {
    if (isAutoRotatePaused || reducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveTab((prev) => {
        const idx = PREVIEW_TABS_ORDER.indexOf(prev);
        return PREVIEW_TABS_ORDER[(idx + 1) % PREVIEW_TABS_ORDER.length];
      });
    }, AUTO_ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [isAutoRotatePaused, reducedMotion]);

  // Avanço suave do cabeçote de áudio e destaque palavra-a-palavra (14:20 -> 14:25)
  useEffect(() => {
    if (
      !isPlayingDemoAudio ||
      activeTab !== 'contradictions' ||
      reducedMotion
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setDemoProgress((prev) => (prev >= 0.98 ? 0.04 : prev + 0.03));
    }, 180);
    return () => window.clearInterval(timer);
  }, [activeTab, isPlayingDemoAudio, reducedMotion]);

  const currentSecondOffset = Math.round(demoProgress * 5);
  const formattedDemoTimestamp = `14:${String(20 + currentSecondOffset).padStart(2, '0')}`;

  // Cálculos reais do Simulador
  const totalHoursPerMonth = useMemo(
    () => (hearingsPerMonth * avgDurationMin) / 60,
    [avgDurationMin, hearingsPerMonth],
  );
  // Estimativa: 2,5h de revisão manual reduzidas para ~20 min (0,33h) por hora de audiência => ~2,17h poupadas por hora
  const estimatedHoursSaved = useMemo(
    () => totalHoursPerMonth * (2.5 - 20 / 60),
    [totalHoursPerMonth],
  );
  const recommendation = useMemo(
    () => computePlanRecommendation(totalHoursPerMonth),
    [totalHoursPerMonth],
  );

  const handleSelectRecommendedPlan = () => {
    setPricingMode(recommendation.mode);
    setHighlightedPlanKey(recommendation.cardKey);
    const el = document.getElementById('planos-grade');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F7F4EE] text-[#1F191C]">
      {/* Navbar Editorial */}
      <header className="oitiva-glass sticky top-0 z-30 border-b border-[#E5DDD0]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-10">
          <Link to="/" className="oitiva-focus rounded-lg">
            <OitivaLogo
              variant="dark"
              size="md"
              showSubtitle
              subtitle="Auditoria de Prova Oral"
            />
          </Link>

          <nav
            aria-label="Navegação principal"
            className="hidden items-center gap-6 text-sm font-medium text-[#5A4D52] md:flex"
          >
            <a
              href="#recursos"
              className="oitiva-focus rounded transition hover:text-[#6B1D33]"
            >
              Recursos
            </a>
            <a
              href="#como-funciona"
              className="oitiva-focus rounded transition hover:text-[#6B1D33]"
            >
              Como funciona
            </a>
            <a
              href="#simulador"
              className="oitiva-focus rounded transition hover:text-[#6B1D33]"
            >
              Simulador
            </a>
            <a
              href="#planos"
              className="oitiva-focus rounded transition hover:text-[#6B1D33]"
            >
              Planos &amp; Pacotes
            </a>
            <Link
              to="/seguranca"
              className="oitiva-focus rounded transition hover:text-[#6B1D33]"
            >
              Segurança &amp; Sigilo
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <Link
              to="/login"
              className="oitiva-focus rounded-xl px-3 py-2 text-xs font-semibold text-[#5A4D52] transition hover:bg-white hover:text-[#1F191C] sm:px-3.5 sm:text-sm"
            >
              Entrar
            </Link>
            <Link
              to="/register"
              className="oitiva-focus oitiva-press inline-flex items-center gap-1.5 rounded-xl bg-[#6B1D33] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#531426] sm:px-4 sm:text-sm"
            >
              Testar Grátis
              <ArrowRight
                className="h-3.5 w-3.5 sm:h-4 sm:w-4"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Cinematográfico Vinho Profundo com AmbientAurora + Preview Forense Vivo */}
      <section
        ref={heroRef}
        onMouseMove={handleHeroMouseMove}
        className="relative overflow-hidden border-b border-[#B5893D]/35 bg-[#2B0F18] text-white"
      >
        <AmbientAurora intensity="medium" />

        {/* Fio dourado sutil na base do Hero */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-[#C99D4E]/60 to-transparent"
        />

        <div className="relative z-10 mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:items-center lg:px-10 lg:py-22">
          {/* Coluna Esquerda: Headline Editorial */}
          <div className="min-w-0 lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C99D4E]/45 bg-[#C99D4E]/12 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#EAD09B]">
              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
              Trabalhista &amp; Cível · Prova Oral
            </span>

            <h1 className="font-editorial mt-5 text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl">
              Transforme horas de audiência em{' '}
              <span className="text-[#E3C17A]">
                Caderno de Prova pronto para o Word.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#E3D8DC]">
              Suba o vídeo ou áudio da audiência junto com a Petição Inicial e a
              Contestação. A Oitiva diariza os depoentes, cruza contradições e
              confissões com âncora exata no segundo da gravação e exporta um{' '}
              <strong className="text-white">.docx</strong> pronto para suas
              Alegações Finais ou Recurso.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to="/register"
                className="oitiva-focus-dark oitiva-press inline-flex items-center gap-2 rounded-xl bg-[#C99D4E] px-5 py-3 text-sm font-semibold text-[#1F191C] shadow-sm transition hover:bg-[#D8AF63]"
              >
                Começar Trial Grátis (7 dias)
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#simulador"
                className="oitiva-focus-dark oitiva-press inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/[0.06] px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/12"
              >
                Simular volume do escritório
              </a>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#D6C3C9]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#C99D4E]" />
                Sem robôs na sala de audiência
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#C99D4E]" />
                2h grátis + Processo TRT-15 Demo
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#C99D4E]" />
                Zero treinamento em IA
              </span>
            </div>
          </div>

          {/* Coluna Direita: Card de Preview Forense Vivo */}
          <div className="min-w-0 lg:col-span-6">
            <div className="rounded-3xl border border-white/18 bg-[#F7F4EE] p-4 text-[#1F191C] shadow-[0_24px_60px_-16px_rgba(0,0,0,0.48)] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DEC9] pb-3.5">
                <div>
                  <p className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#6B1D33]">
                    TRT-15 · Processo 0010452-18.2025.5.15.0042
                  </p>
                  <p className="font-editorial text-base font-semibold text-[#1F191C]">
                    Reclamatória Trabalhista — Horas Extras &amp; Intrajornada
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {isAutoRotatePaused && (
                    <button
                      type="button"
                      onClick={() => setIsAutoRotatePaused(false)}
                      className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#DFC99B] bg-[#FBF6EB] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#7C5818] transition hover:border-[#B5893D]"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      Retomar tour
                    </button>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#6B1D33]/25 bg-[#6B1D33]/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#6B1D33]">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Preview Vivo
                  </span>
                </div>
              </div>

              {/* AnimatedTabs + barra dourada de progresso da auto-rotação */}
              <div className="mt-4 overflow-x-auto pb-0.5">
                <AnimatedTabs<PreviewTab>
                  ariaLabel="Demonstração interativa da Oitiva"
                  fullWidth
                  size="sm"
                  layoutId="landing-hero-preview-tabs"
                  value={activeTab}
                  onChange={(next) => {
                    setActiveTab(next);
                    setIsAutoRotatePaused(true);
                  }}
                  className="min-w-max sm:min-w-0"
                  items={[
                    { id: 'contradictions', label: 'Confissão × Peça' },
                    { id: 'witness', label: 'Informante × Testemunha' },
                    { id: 'docx', label: 'Caderno .docx' },
                  ]}
                />
              </div>

              {/* Barra dourada ultrafina indicando auto-demonstração ativa */}
              <div
                aria-hidden="true"
                className="mt-1.5 h-[2px] w-full overflow-hidden rounded-full bg-[#E5DEC9]/70"
              >
                {!isAutoRotatePaused && !reducedMotion ? (
                  <motion.div
                    key={activeTab}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{
                      duration: AUTO_ROTATE_MS / 1000,
                      ease: 'linear',
                    }}
                    className="h-full origin-left bg-[#B5893D]"
                  />
                ) : (
                  <div className="h-full w-full bg-[#B5893D]/35" />
                )}
              </div>

              {/* Conteúdo Animado */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className="mt-4"
                >
                  {activeTab === 'contradictions' && (
                    <div className="space-y-3.5 rounded-2xl border border-[#E5DEC9] bg-white p-4.5">
                      {/* Feixe Luminoso SVG de Cruzamento: Contestação <-> Preposto */}
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#EFEAE0] bg-[#FAF8F4] px-3 py-2">
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E5DEC9] bg-white px-2 py-1 font-mono text-[10.5px] font-semibold text-[#1F191C]">
                          <FileText
                            className="h-3 w-3 text-[#6B1D33]"
                            aria-hidden="true"
                          />
                          Contestação · fls. 14
                        </span>

                        <div
                          aria-hidden="true"
                          className="relative h-4 flex-1 overflow-hidden"
                        >
                          <svg
                            viewBox="0 0 120 16"
                            preserveAspectRatio="none"
                            className="h-full w-full"
                          >
                            <line
                              x1="0"
                              y1="8"
                              x2="120"
                              y2="8"
                              stroke="#DFC99B"
                              strokeWidth="1.5"
                              strokeDasharray="3 3"
                            />
                            {!reducedMotion && (
                              <motion.line
                                x1="0"
                                y1="8"
                                x2="120"
                                y2="8"
                                stroke="#B5893D"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                                strokeDasharray="24 96"
                                animate={{ strokeDashoffset: [120, -24] }}
                                transition={{
                                  duration: 2.2,
                                  repeat: Infinity,
                                  ease: 'linear',
                                }}
                              />
                            )}
                          </svg>
                        </div>

                        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#DFC99B] bg-[#FBF5E6] px-2 py-1 font-mono text-[10.5px] font-semibold text-[#6B1D33]">
                          <Scale className="h-3 w-3" aria-hidden="true" />
                          Preposto · {formattedDemoTimestamp}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#6B1D33]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#6B1D33]">
                          <AlertTriangle className="h-3 w-3" />
                          Confissão Real · Preposto da Reclamada
                        </span>
                        <span className="font-mono text-[11px] text-[#6B5D62]">
                          Segmento S014
                        </span>
                      </div>

                      {/* Citação com marca-texto progressivo em JSX puro */}
                      <blockquote className="oitiva-quote-forensic text-xs italic leading-relaxed text-[#1F191C]">
                        {PREPOSTO_QUOTE_PARTS.map((part, i) => {
                          const lit =
                            part.highlight && demoProgress >= part.threshold;
                          return (
                            <span
                              key={i}
                              className={
                                lit
                                  ? 'rounded bg-[#FBF0D1] px-0.5 font-semibold text-[#521426] transition-colors duration-300'
                                  : 'transition-colors duration-300'
                              }
                            >
                              {part.text}
                            </span>
                          );
                        })}
                      </blockquote>

                      {/* LiveWaveform Clicável */}
                      <div className="flex items-center gap-3 rounded-xl border border-[#EFEAE0] bg-[#FAF8F4] px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setIsAutoRotatePaused(true);
                            setIsPlayingDemoAudio((prev) => !prev);
                          }}
                          aria-label={
                            isPlayingDemoAudio
                              ? 'Pausar prévia do áudio'
                              : 'Reproduzir prévia do áudio'
                          }
                          className="oitiva-focus oitiva-press inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#6B1D33] px-3 py-1.5 font-mono text-[11px] font-semibold text-white transition hover:bg-[#521426]"
                        >
                          {isPlayingDemoAudio ? (
                            <Pause className="h-3 w-3 fill-current" />
                          ) : (
                            <Play className="h-3 w-3 fill-current" />
                          )}
                          {formattedDemoTimestamp}
                        </button>

                        <LiveWaveform
                          variant="light"
                          isPlaying={isPlayingDemoAudio}
                          progress={demoProgress}
                          onSeek={(ratio) => {
                            setIsAutoRotatePaused(true);
                            setDemoProgress(ratio);
                          }}
                          ariaLabel="Prévia interativa da onda sonora do depoimento"
                        />

                        <span className="font-mono text-[10.5px] tabular-nums text-[#5A4D52]">
                          14:25
                        </span>
                      </div>

                      {/* Botão de Conferência Humana com spring e pulso dourado/esmeralda */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          transition={{
                            type: 'spring',
                            stiffness: 420,
                            damping: 22,
                          }}
                          onClick={() => {
                            setIsAutoRotatePaused(true);
                            setDemoVerified((prev) => !prev);
                          }}
                          className={`oitiva-focus relative inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                            demoVerified
                              ? 'border-[#0F6B4A]/35 bg-[#ECFDF5] text-[#0F6B4A] shadow-[0_0_0_4px_rgba(15,107,74,0.12)]'
                              : 'border-[#B5893D]/60 bg-[#FFFBEB] text-[#92400E] shadow-[0_0_0_3px_rgba(181,137,61,0.14)] hover:bg-[#FEF3C7]'
                          }`}
                        >
                          {demoVerified ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#0F6B4A]" />
                              Conferida por Advogado · 14:22
                            </>
                          ) : (
                            <>
                              <Play className="h-3 w-3 fill-current" />
                              Ancorada no áudio — conferir · 14:22
                            </>
                          )}
                        </motion.button>

                        <span className="text-[11px] text-[#6B5D62]">
                          {demoVerified
                            ? 'Refletido na aba Caderno .docx!'
                            : 'Clique para simular a conferência'}
                        </span>
                      </div>
                    </div>
                  )}

                  {activeTab === 'witness' && (
                    <div className="space-y-3 rounded-2xl border border-[#E5DEC9] bg-white p-4.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#1F191C]">
                          Confronto de Peso Probatório (CLT / CPC)
                        </p>
                        <span className="rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#92400E] ring-1 ring-[#B5893D]/45">
                          Alerta: Informante (peso reduzido)
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#EFEAE0] bg-[#FAF8F4] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#6B1D33]">
                            Testemunha do Reclamante (Compromissada)
                          </span>
                          <span className="font-mono text-[10.5px] text-[#5A4D52]">
                            ▶ 21:08
                          </span>
                        </div>
                        <p className="mt-1 text-xs italic text-[#1F191C]">
                          “Almoçávamos em 30 minutos no refeitório porque o
                          encarregado chamava de volta para a linha.”
                        </p>
                      </div>

                      <div className="rounded-xl border border-[#DFC99B] bg-[#FFFBEB]/70 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#92400E]">
                            Informante da Reclamada (Contraditada)
                          </span>
                          <span className="font-mono text-[10.5px] text-[#92400E]">
                            ▶ 34:15
                          </span>
                        </div>
                        <p className="mt-1 text-xs italic text-[#1F191C]">
                          “Sempre faziam uma hora inteira de almoço, nunca vi
                          ninguém voltar antes.”
                        </p>
                      </div>
                    </div>
                  )}

                  {activeTab === 'docx' && (
                    <div className="space-y-3 rounded-2xl border border-[#E5DEC9] bg-white p-4.5 shadow-inner">
                      {/* Mini-folha A4 realista */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] pb-2.5">
                        <span className="font-mono text-[10.5px] font-semibold text-[#6B1D33]">
                          CADERNO DE PROVA ORAL · ABNT A4
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setIsAutoRotatePaused(true);
                            setDemoSecretJustice((v) => !v);
                          }}
                          className={`oitiva-focus cursor-pointer rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ring-1 transition ${
                            demoSecretJustice
                              ? 'bg-[#FFF1F2] text-[#9F1239] ring-[#9F1239]/25'
                              : 'bg-[#F7F4EE] text-[#5A4D52] ring-[#E5DEC9]'
                          }`}
                        >
                          {demoSecretJustice
                            ? 'SEGREDO DE JUSTIÇA: ATIVO'
                            : 'SEGREDO DE JUSTIÇA: OFF'}
                        </button>
                      </div>

                      <div className="rounded-xl border border-[#E5DEC9] bg-[#FDFBF7] p-3.5 text-xs text-[#3F3539]">
                        <p className="font-semibold text-[#1F191C]">
                          1. Supervisão Humana &amp; Citação (Recuo 4 cm ABNT)
                        </p>
                        <div className="mt-2 border-l-2 border-[#6B1D33]/40 pl-4 text-[11px] italic leading-relaxed text-[#1F191C]">
                          “O sistema de ponto travava às 18h00, mas o pessoal
                          ficava fechando o caixa até 19h30 quase todo dia.”
                        </div>
                        <p className="mt-2 font-mono text-[10.5px]">
                          {demoVerified ? (
                            <span className="font-semibold text-[#0F6B4A]">
                              [CONFERIDA NO ÁUDIO POR ADVOGADO · 14:22]
                            </span>
                          ) : (
                            <span className="font-semibold text-[#92400E]">
                              [PENDENTE DE CONFERÊNCIA NO ÁUDIO — REVISAR ANTES
                              DE PROTOCOLAR]
                            </span>
                          )}
                        </p>
                        {demoSecretJustice && (
                          <p className="mt-2 border-t border-[#EFEAE0] pt-1.5 font-mono text-[9.5px] text-[#9F1239]">
                            Rodapé Confidencial · Art. 189 CPC · Exportado sob
                            auditoria nominal
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 rounded-xl bg-[#F7F4EE] px-3 py-2 text-[11px] font-medium text-[#521426]">
                        <FileDown className="h-4 w-4 text-[#6B1D33]" />
                        Arquivo .docx nativo — abre direto no Microsoft Word e
                        Google Docs.
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* Capacidades Forenses da Plataforma (6 pilares com stagger) */}
      <motion.section
        id="recursos"
        variants={staggerContainerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.12 }}
        className="mx-auto max-w-7xl scroll-mt-16 px-4 pt-16 pb-4 sm:px-6 lg:px-10"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B5893D]">
            Inteligência Forense Aplicada
          </p>
          <h2 className="font-editorial mt-2 text-3xl font-semibold text-[#1F191C]">
            Cada etapa da prova oral construída para rigor técnico e revisão
            humana
          </h2>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: UploadCloud,
              title: 'Processamento de Gravações',
              desc: 'Recebe vídeos MP4/WebM do PJe Mídias ou Teams e áudios diretos (.mp3, .m4a, .ogg, .wav) com pipeline assíncrono em nuvem.',
            },
            {
              icon: Users,
              title: 'Transcrição e Identificação de Depoentes',
              desc: 'Diarização com vocabulário jurídico brasileiro e amostras automáticas de 5s para rotular Juiz, Preposto, Testemunha ou Informante.',
            },
            {
              icon: Sparkles,
              title: 'Análise de Contradições (Verificador V2)',
              desc: 'Cruza múltiplos depoimentos com peças PDF validando negações, horários e trechos literais — descartando automaticamente citações sem lastro.',
            },
            {
              icon: Scale,
              title: 'Organização de Evidências por Tese',
              desc: 'Consolida Matriz de Prova por requisito legal (CLT/CPC), incidentes processuais (contraditas e protestos) e histórico de conferência humana.',
            },
            {
              icon: FileDown,
              title: 'Exportação de Documentos Word (.docx)',
              desc: 'Gera Caderno de Prova em A4 (ABNT, recuo 4 cm) com transcrição literal do segmento, status de conferência e marca nominal em processos sigilosos.',
            },
            {
              icon: ShieldCheck,
              title: 'Controle de Sigilo e Exclusão LGPD',
              desc: 'ACL estrita em Segredo de Justiça (Art. 189 CPC), URLs S3 de 5 min, retenção efêmera configurável e Certificado de Exclusão com hash SHA-256.',
            },
          ].map((cap) => {
            const Icon = cap.icon;
            return (
              <motion.div key={cap.title} variants={slideUpVariants}>
                <SpotlightCard className="group h-full p-6 transition-transform duration-200 hover:-translate-y-0.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBF5E6] text-[#6B1D33] ring-1 ring-inset ring-[#DFC99B] transition group-hover:bg-[#6B1D33] group-hover:text-[#EAD09B]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="font-editorial mt-4 text-lg font-semibold text-[#1F191C]">
                    {cap.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#5A4D52]">
                    {cap.desc}
                  </p>
                </SpotlightCard>
              </motion.div>
            );
          })}
        </div>
      </motion.section>

      {/* Como Funciona — 4 Passos com Trilho Conectado Animado */}
      <section
        id="como-funciona"
        className="mx-auto max-w-7xl scroll-mt-16 px-4 py-14 sm:px-6 lg:px-10"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B5893D]">
            Fluxo de Trabalho Forense
          </p>
          <h2 className="font-editorial mt-2 text-3xl font-semibold text-[#1F191C]">
            Do vídeo do PJe Mídias às Alegações Finais em 4 passos
          </h2>
        </div>

        <div className="relative mt-8">
          {/* Trilho horizontal dourado no desktop desenhado ao entrar na tela */}
          <motion.div
            aria-hidden="true"
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute top-11 right-12 left-12 hidden h-[2px] origin-left bg-gradient-to-r from-[#6B1D33]/35 via-[#B5893D] to-[#6B1D33]/35 lg:block"
          />

          <div className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '01',
                icon: UploadCloud,
                title: 'Suba Audiência + PDFs',
                desc: 'Envie o vídeo/áudio (MP4, WebM, MP3, M4A, OGG) e anexe Inicial, Contestação e Saneamento. Sem robô na audiência.',
              },
              {
                step: '02',
                icon: Users,
                title: 'Rotule Depoentes em 5s',
                desc: 'Ouça uma amostra automática de 5 segundos de cada voz e atribua o papel jurídico (Juiz, Preposto, Testemunha, Informante).',
              },
              {
                step: '03',
                icon: Sparkles,
                title: 'Cruze Provas & Confira',
                desc: 'A IA mapeia contradições, confissões e matriz de teses com âncora exata. Ouça o trecho e marque como Conferida.',
              },
              {
                step: '04',
                icon: FileText,
                title: 'Exporte Caderno .docx',
                desc: 'Gere o Word formatado em A4 com carimbo de conferência humana, selo de Segredo de Justiça e citações prontas.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <SpotlightCard
                  key={item.step}
                  className="p-6 transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#B5893D]/60"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E] shadow-xs">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-bold text-[#B5893D]">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="font-editorial mt-4 text-lg font-semibold text-[#1F191C]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#5A4D52]">
                    {item.desc}
                  </p>
                </SpotlightCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* Simulador Interativo de Audiências & Recomendação de Plano */}
      <section
        id="simulador"
        className="mx-auto max-w-7xl scroll-mt-16 px-4 pb-14 sm:px-6 lg:px-10"
      >
        <div className="rounded-3xl border border-[#DFC99B] bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-center">
            <div className="space-y-5 lg:col-span-7">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FBF6EB] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6B1D33] ring-1 ring-inset ring-[#DFC99B]">
                  <Calculator className="h-3.5 w-3.5 text-[#B5893D]" />
                  Simulador de Volume Forense
                </span>
                <h2 className="font-editorial mt-2 text-2xl font-semibold text-[#1F191C] sm:text-3xl">
                  Calcule o plano ideal para a pauta do seu escritório
                </h2>
              </div>

              {/* Slider tátil de audiências/mês */}
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="landing-hearings-slider"
                    className="font-semibold text-[#1F191C]"
                  >
                    Audiências por mês
                  </label>
                  <span className="rounded-lg bg-[#2B0F18] px-2.5 py-1 font-mono text-xs font-bold text-[#EAD09B]">
                    <AnimatedNumber value={hearingsPerMonth} /> audiências/mês
                  </span>
                </div>
                <input
                  id="landing-hearings-slider"
                  type="range"
                  min={1}
                  max={60}
                  step={1}
                  value={hearingsPerMonth}
                  onChange={(e) => setHearingsPerMonth(Number(e.target.value))}
                  className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full bg-[#EFEAE0] accent-[#6B1D33]"
                />
                <div className="mt-1 flex justify-between font-mono text-[10px] text-[#786B70]">
                  <span>1</span>
                  <span>15</span>
                  <span>30</span>
                  <span>45</span>
                  <span>60</span>
                </div>
              </div>

              {/* Chips de duração média */}
              <div>
                <span className="block text-xs font-semibold text-[#1F191C]">
                  Duração média por audiência
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(
                    [
                      { min: 45, label: '45 min' },
                      { min: 90, label: '1h30' },
                      { min: 120, label: '2h' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.min}
                      type="button"
                      onClick={() => setAvgDurationMin(opt.min)}
                      className={`oitiva-focus cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                        avgDurationMin === opt.min
                          ? 'bg-[#6B1D33] text-white shadow-xs'
                          : 'border border-[#E5DEC9] bg-[#FAF8F4] text-[#5A4D52] hover:border-[#B5893D]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-[#786B70]">
                * Estimativa baseada em 2,5h de revisão manual reduzidas para
                ~20 min por hora de audiência.
              </p>
            </div>

            {/* Painel de Resultado Dinâmico */}
            <div className="rounded-2xl border border-[#3E1825] bg-[#2B0F18] p-6 text-white lg:col-span-5">
              <div className="grid grid-cols-2 gap-3 border-b border-white/12 pb-4">
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#C99D4E]">
                    Mídia / mês
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-white">
                    <AnimatedNumber value={totalHoursPerMonth} format="hours" />
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#C99D4E]">
                    Tempo poupado*
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#EAD09B]">
                    <AnimatedNumber
                      value={estimatedHoursSaved}
                      format="hours"
                      suffix="/mês"
                    />
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#C7B5BC]">
                  Opção Oitiva Recomendada
                </p>
                <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-editorial text-xl font-semibold text-white">
                    {recommendation.name}
                  </p>
                  <span className="font-mono text-lg font-bold text-[#E3C17A]">
                    R$ {recommendation.priceBrl}
                  </span>
                </div>
                <p className="text-[11px] text-[#D6C3C9]">
                  {recommendation.billingSuffix} · média de{' '}
                  <strong className="font-mono text-white">
                    <AnimatedNumber
                      value={recommendation.costPerHour}
                      format="currency"
                    />
                    /hora
                  </strong>
                </p>
                <p className="mt-2 text-xs text-[#E3D8DC]">
                  {recommendation.reason}
                </p>
              </div>

              <button
                type="button"
                onClick={handleSelectRecommendedPlan}
                className="oitiva-focus-dark oitiva-press mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#C99D4E] px-4 py-2.5 text-xs font-semibold text-[#1F191C] transition hover:bg-[#D8AF63]"
              >
                Ver {recommendation.name} na grade abaixo
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Preços Híbridos com AnimatedTabs + AnimatePresence */}
      <section id="planos" className="border-y border-[#E5DEC9] bg-white py-16">
        <div id="planos-grade" className="mx-auto max-w-7xl px-6 lg:px-10">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B5893D]">
                Cobrança Híbrida e Transparente
              </p>
              <h2 className="font-editorial mt-2 text-3xl font-semibold text-[#1F191C]">
                Assine por mês ou compre horas avulsas sem compromisso
              </h2>
              <p className="mt-2 max-w-xl text-sm text-[#5A4D52]">
                Para quem faz poucas audiências no mês, pacotes pré-pagos valem
                por 12 meses. Para bancas recorrentes, assinaturas reduzem o
                custo por hora.
              </p>
            </div>

            <div className="max-w-full overflow-x-auto pb-0.5">
              <AnimatedTabs<PricingMode>
                ariaLabel="Modalidade de contratação"
                layoutId="landing-pricing-toggle"
                value={pricingMode}
                onChange={setPricingMode}
                items={[
                  { id: 'monthly', label: 'Assinatura Mensal' },
                  { id: 'packs', label: 'Pacotes Avulsos (12 meses)' },
                ]}
              />
            </div>
          </div>

          <AnimatePresence mode="wait">
            {pricingMode === 'monthly' ? (
              <motion.div
                key="pricing-monthly"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="mt-10 grid gap-6 lg:grid-cols-3"
              >
                {/* Trial */}
                <SpotlightCard className="flex flex-col justify-between bg-[#FAF8F4] p-6">
                  <div>
                    <span className="inline-flex rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#5A4D52] ring-1 ring-[#E5DEC9]">
                      Teste Grátis · 7 dias
                    </span>
                    <h3 className="font-editorial mt-3 text-2xl font-semibold text-[#1F191C]">
                      Trial Gratuito
                    </h3>
                    <div className="mt-3 flex items-baseline gap-1">
                      <span className="font-mono text-3xl font-bold text-[#1F191C]">
                        R$ 0
                      </span>
                      <span className="text-xs text-[#5A4D52]">/ 7 dias</span>
                    </div>
                    <ul className="mt-5 space-y-2 text-xs text-[#5A4D52]">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6F50]" />
                        120 min (2h) de audiência real
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6F50]" />
                        Processo Trabalhista Demo (TRT-15) incluso
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6F50]" />
                        Exportação .docx completa para testar
                      </li>
                    </ul>
                  </div>
                  <Link
                    to="/register"
                    className="oitiva-focus oitiva-press mt-6 inline-flex w-full items-center justify-center rounded-xl border border-[#6B1D33] bg-white px-4 py-2.5 text-xs font-semibold text-[#6B1D33] transition hover:bg-[#6B1D33] hover:text-white"
                  >
                    Começar Grátis
                  </Link>
                </SpotlightCard>

                {/* Escritório */}
                <SpotlightCard
                  selected={
                    highlightedPlanKey === 'GROWTH' ||
                    highlightedPlanKey === null
                  }
                  className="flex flex-col justify-between p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex rounded-full bg-[#6B1D33]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#6B1D33]">
                        Assinatura Mensal
                      </span>
                      <span className="rounded-full bg-[#B5893D] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        {highlightedPlanKey === 'GROWTH'
                          ? 'Recomendado'
                          : 'Mais Popular'}
                      </span>
                    </div>
                    <h3 className="font-editorial mt-3 text-2xl font-semibold text-[#1F191C]">
                      Escritório
                    </h3>
                    <div className="mt-3 flex items-baseline gap-1">
                      <span className="font-mono text-3xl font-bold text-[#1F191C]">
                        R$ 247
                      </span>
                      <span className="text-xs text-[#5A4D52]">/ mês</span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-[#6B1D33]">
                      50h/mês (3.000 min) · até 5 usuários
                    </p>
                    <ul className="mt-5 space-y-2 text-xs text-[#5A4D52]">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6F50]" />
                        Segredo de Justiça + ACL por processo
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6F50]" />
                        Cruzamento Multi-Vídeo × PDFs + Matriz de Teses
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6F50]" />
                        Exportação .docx ilimitada + Recarga +10h por R$ 79
                      </li>
                    </ul>
                  </div>
                  <Link
                    to="/register"
                    className="oitiva-focus oitiva-press mt-6 inline-flex w-full items-center justify-center rounded-xl bg-[#6B1D33] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#521426]"
                  >
                    Criar conta e assinar Escritório
                  </Link>
                </SpotlightCard>

                {/* Banca */}
                <SpotlightCard
                  variant="wine"
                  selected={highlightedPlanKey === 'SCALE'}
                  className="flex flex-col justify-between p-6"
                >
                  <div>
                    <span className="inline-flex rounded-full border border-[#C99D4E]/45 bg-[#C99D4E]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#EAD09B]">
                      {highlightedPlanKey === 'SCALE'
                        ? 'Recomendado pelo Simulador'
                        : 'Alto Volume'}
                    </span>
                    <h3 className="font-editorial mt-3 text-2xl font-semibold text-white">
                      Banca
                    </h3>
                    <div className="mt-3 flex items-baseline gap-1">
                      <span className="font-mono text-3xl font-bold text-white">
                        R$ 597
                      </span>
                      <span className="text-xs text-[#D6C3C9]">/ mês</span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-[#E3C17A]">
                      150h/mês (9.000 min) · até 15 usuários
                    </p>
                    <ul className="mt-5 space-y-2 text-xs text-[#E3D8DC]">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#C99D4E]" />
                        Modelo avançado / prioridade no cruzamento
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#C99D4E]" />
                        Segredo de Justiça + Trilha de Auditoria completa
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#C99D4E]" />
                        Retenção efêmera configurável por processo
                      </li>
                    </ul>
                  </div>
                  <Link
                    to="/register"
                    className="oitiva-focus-dark oitiva-press mt-6 inline-flex w-full items-center justify-center rounded-xl bg-[#C99D4E] px-4 py-2.5 text-xs font-semibold text-[#1F191C] transition hover:bg-[#D8AF63]"
                  >
                    Criar conta e assinar Banca
                  </Link>
                </SpotlightCard>
              </motion.div>
            ) : (
              <motion.div
                key="pricing-packs"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="mt-10 grid gap-6 lg:grid-cols-3"
              >
                {/* Avulso 5h */}
                <SpotlightCard
                  selected={highlightedPlanKey === 'PACK_5H'}
                  className="flex flex-col justify-between bg-[#FAF8F4] p-6"
                >
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#5A4D52] ring-1 ring-[#E5DEC9]">
                      <Clock className="h-3 w-3 text-[#B5893D]" />
                      Validade 12 meses
                    </span>
                    <h3 className="font-editorial mt-3 text-2xl font-semibold text-[#1F191C]">
                      Avulso 5h
                    </h3>
                    <div className="mt-3 flex items-baseline gap-1">
                      <span className="font-mono text-3xl font-bold text-[#1F191C]">
                        R$ 59
                      </span>
                      <span className="text-xs text-[#5A4D52]">
                        pagamento único
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-[#6B1D33]">
                      300 minutos · sem mensalidade
                    </p>
                    <ul className="mt-5 space-y-2 text-xs text-[#5A4D52]">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6F50]" />
                        Ideal para 3 a 5 audiências avulsas
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6F50]" />
                        Cruzamento PDF × Áudio + Exportação .docx
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6F50]" />
                        Não expira todo mês (12 meses de uso)
                      </li>
                    </ul>
                  </div>
                  <Link
                    to="/register"
                    className="oitiva-focus oitiva-press mt-6 inline-flex w-full items-center justify-center rounded-xl border border-[#6B1D33] bg-white px-4 py-2.5 text-xs font-semibold text-[#6B1D33] transition hover:bg-[#6B1D33] hover:text-white"
                  >
                    Comprar Pacote 5h
                  </Link>
                </SpotlightCard>

                {/* Pacote 15h */}
                <SpotlightCard
                  selected={
                    highlightedPlanKey === 'PACK_15H' ||
                    highlightedPlanKey === null
                  }
                  className="flex flex-col justify-between p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#6B1D33]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#6B1D33]">
                        <Clock className="h-3 w-3" />
                        Validade 12 meses
                      </span>
                      <span className="rounded-full bg-[#B5893D] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        Melhor Custo Avulso
                      </span>
                    </div>
                    <h3 className="font-editorial mt-3 text-2xl font-semibold text-[#1F191C]">
                      Pacote 15h
                    </h3>
                    <div className="mt-3 flex items-baseline gap-1">
                      <span className="font-mono text-3xl font-bold text-[#1F191C]">
                        R$ 149
                      </span>
                      <span className="text-xs text-[#5A4D52]">
                        pagamento único
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-[#6B1D33]">
                      900 minutos · menos de R$ 10/hora
                    </p>
                    <ul className="mt-5 space-y-2 text-xs text-[#5A4D52]">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6F50]" />
                        Ideal para pautas de instrução sazonais
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6F50]" />
                        Todos os recursos forenses + Segredo de Justiça
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6F50]" />
                        Acumula com recargas futuras
                      </li>
                    </ul>
                  </div>
                  <Link
                    to="/register"
                    className="oitiva-focus oitiva-press mt-6 inline-flex w-full items-center justify-center rounded-xl bg-[#6B1D33] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#521426]"
                  >
                    Comprar Pacote 15h
                  </Link>
                </SpotlightCard>

                {/* Recarga Assinante */}
                <SpotlightCard className="flex flex-col justify-between bg-[#FAF8F4] p-6">
                  <div>
                    <span className="inline-flex rounded-full bg-[#FBF6EB] px-2.5 py-0.5 text-[11px] font-semibold text-[#7C5818] ring-1 ring-[#DFC99B]">
                      Exclusivo Assinantes
                    </span>
                    <h3 className="font-editorial mt-3 text-2xl font-semibold text-[#1F191C]">
                      Recarga +10h
                    </h3>
                    <div className="mt-3 flex items-baseline gap-1">
                      <span className="font-mono text-3xl font-bold text-[#1F191C]">
                        R$ 79
                      </span>
                      <span className="text-xs text-[#5A4D52]">
                        pagamento único
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-[#6B1D33]">
                      600 minutos extras · R$ 7,90/hora
                    </p>
                    <ul className="mt-5 space-y-2 text-xs text-[#5A4D52]">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6F50]" />
                        Usado automaticamente só se passar da franquia mensal
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6F50]" />
                        Nunca trava uma pauta de fim de mês
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F6F50]" />
                        Validade de 12 meses
                      </li>
                    </ul>
                  </div>
                  <Link
                    to="/register"
                    className="oitiva-focus oitiva-press mt-6 inline-flex w-full items-center justify-center rounded-xl border border-[#DDD5C7] bg-white px-4 py-2.5 text-xs font-semibold text-[#1F191C] transition hover:border-[#6B1D33] hover:text-[#6B1D33]"
                  >
                    Disponível após assinar
                  </Link>
                </SpotlightCard>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Faixa de Confiança & Sigilo */}
      <section className="mx-auto max-w-7xl px-6 py-14 lg:px-10">
        <div className="relative overflow-hidden rounded-3xl border border-[#3E1825] bg-[#2B0F18] p-8 text-white">
          <AmbientAurora intensity="subtle" />
          <div className="relative z-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#C99D4E]">
                <ShieldCheck className="h-4 w-4" />
                Conformidade Jurídica &amp; LGPD
              </div>
              <h2 className="font-editorial mt-2 text-2xl font-semibold text-white">
                Projetada para o sigilo profissional da advocacia brasileira
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#E3D8DC]">
                ACL por processo em Segredo de Justiça (Art. 189 CPC), trilha de
                auditoria, retenção efêmera de mídia no S3, Deepgram com{' '}
                <code>mip_opt_out=true</code> e supervisão humana explícita em
                cada citação exportada.
              </p>
            </div>
            <Link
              to="/seguranca"
              className="oitiva-focus-dark oitiva-press inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#C99D4E]/50 bg-white/10 px-4 py-2.5 text-xs font-semibold text-[#EAD09B] transition hover:bg-white/15"
            >
              Ler Política de Segurança &amp; Sigilo
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E5DEC9] bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 text-xs text-[#5A4D52] sm:flex-row lg:px-10">
          <OitivaLogo variant="dark" size="sm" />
          <p className="text-center">
            Oitiva · Auditoria e Produção de Prova Oral · Ferramenta de apoio
            técnico sujeita à revisão humana do advogado.
          </p>
          <div className="flex items-center gap-4">
            <Link to="/seguranca" className="hover:text-[#6B1D33]">
              Segurança &amp; LGPD
            </Link>
            <Link to="/login" className="hover:text-[#6B1D33]">
              Entrar
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
