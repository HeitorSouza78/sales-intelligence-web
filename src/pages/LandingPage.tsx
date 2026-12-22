import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileDown,
  FileText,
  Lock,
  Pause,
  Play,
  Scale,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  UserCheck,
  Users,
} from 'lucide-react';
import { AnimatedTabs } from '../components/ui/AnimatedTabs';
import { OitivaLogo } from '../components/ui/OitivaLogo';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { slideUpVariants } from '../components/ui/motion';

type PreviewTab = 'contradictions' | 'witness' | 'docx';
type PricingMode = 'monthly' | 'packs';

const DEMO_WAVE_BARS = [
  34, 62, 48, 86, 68, 94, 52, 80, 44, 90, 66, 54, 88, 60, 74, 42, 70, 50,
];

export function LandingPage() {
  const [activeTab, setActiveTab] = useState<PreviewTab>('contradictions');
  const [demoVerified, setDemoVerified] = useState(false);
  const [isPlayingDemoAudio, setIsPlayingDemoAudio] = useState(false);
  const [pricingMode, setPricingMode] = useState<PricingMode>('monthly');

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
              <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Vinho Profundo com Profundidade Luminosa + Card Interativo */}
      <section className="relative overflow-hidden border-b border-[#E5DEC9] bg-[#2B0F18] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-36 -left-24 h-[460px] w-[460px] rounded-full bg-[#6B1D33]/55 blur-[130px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-[420px] w-[420px] rounded-full bg-[#C99D4E]/18 blur-[135px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'radial-gradient(rgba(234, 208, 155, 0.9) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
          }}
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
                href="#como-funciona"
                className="oitiva-focus-dark oitiva-press inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/[0.06] px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/12"
              >
                Conhecer o funcionamento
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

          {/* Coluna Direita: Card Interativo de Demonstração */}
          <div className="min-w-0 lg:col-span-6">
            <div className="rounded-3xl border border-white/18 bg-[#F7F4EE] p-4 text-[#1F191C] shadow-[0_24px_60px_-16px_rgba(0,0,0,0.45)] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DEC9] pb-3.5">
                <div>
                  <p className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#6B1D33]">
                    TRT-15 · Processo 0010452-18.2025.5.15.0042
                  </p>
                  <p className="font-editorial text-base font-semibold text-[#1F191C]">
                    Reclamatória Trabalhista — Horas Extras &amp; Intrajornada
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#6B1D33]/25 bg-[#6B1D33]/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#6B1D33]">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Preview Interativo
                </span>
              </div>

              {/* AnimatedTabs Deslizante (3 abas) */}
              <div className="mt-4 overflow-x-auto pb-0.5">
                <AnimatedTabs<PreviewTab>
                  ariaLabel="Demonstração interativa da Oitiva"
                  fullWidth
                  size="sm"
                  layoutId="landing-hero-preview-tabs"
                  value={activeTab}
                  onChange={setActiveTab}
                  className="min-w-max sm:min-w-0"
                  items={[
                    { id: 'contradictions', label: 'Confissão × Peça' },
                    { id: 'witness', label: 'Informante × Testemunha' },
                    { id: 'docx', label: 'Caderno .docx' },
                  ]}
                />
              </div>

              {/* Conteúdo Animado */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="mt-4"
                >
                  {activeTab === 'contradictions' && (
                    <div className="space-y-3.5 rounded-2xl border border-[#E5DEC9] bg-white p-4.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#6B1D33]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#6B1D33]">
                          <AlertTriangle className="h-3 w-3" />
                          Confissão Real · Preposto da Reclamada
                        </span>
                        <span className="font-mono text-[11px] text-[#6B5D62]">
                          Contestação fls. 14 × S014
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed text-[#5A4D52]">
                        A Contestação afirmou jornada rigorosamente até 18h00 com
                        ponto eletrônico fiel. Em audiência, o Preposto admitiu
                        trava sistêmica e fechamento posterior:
                      </p>

                      <blockquote className="oitiva-quote-forensic text-xs italic leading-relaxed text-[#1F191C]">
                        “O sistema de ponto travava às 18h00, mas o pessoal ficava
                        fechando o caixa até 19h30 quase todo dia.”
                      </blockquote>

                      {/* Barra de Onda Sonora Interativa */}
                      <div className="flex items-center gap-3 rounded-xl border border-[#EFEAE0] bg-[#FAF8F4] px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => setIsPlayingDemoAudio((prev) => !prev)}
                          aria-label={
                            isPlayingDemoAudio
                              ? 'Pausar trecho 14:22'
                              : 'Ouvir trecho 14:22'
                          }
                          className="oitiva-focus oitiva-press inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#6B1D33] px-3 py-1.5 font-mono text-[11px] font-semibold text-white transition hover:bg-[#521426]"
                        >
                          {isPlayingDemoAudio ? (
                            <Pause className="h-3 w-3 fill-current" />
                          ) : (
                            <Play className="h-3 w-3 fill-current" />
                          )}
                          ▶ 14:22
                        </button>

                        <div
                          aria-hidden="true"
                          className="flex h-7 flex-1 items-center gap-1"
                        >
                          {DEMO_WAVE_BARS.map((height, idx) => (
                            <motion.span
                              key={idx}
                              animate={
                                isPlayingDemoAudio
                                  ? {
                                      scaleY: [0.45, 1.1, 0.55, 1, 0.5],
                                    }
                                  : { scaleY: 1 }
                              }
                              transition={
                                isPlayingDemoAudio
                                  ? {
                                      repeat: Infinity,
                                      duration: 0.9 + (idx % 4) * 0.15,
                                      delay: idx * 0.04,
                                      ease: 'easeInOut',
                                    }
                                  : { duration: 0.2 }
                              }
                              className={`flex-1 origin-center rounded-full ${
                                isPlayingDemoAudio
                                  ? 'bg-[#B5893D]'
                                  : 'bg-[#D6C9B0]'
                              }`}
                              style={{ height: `${height}%` }}
                            />
                          ))}
                        </div>

                        <span className="font-mono text-[10.5px] text-[#5A4D52]">
                          {isPlayingDemoAudio ? 'Ouvindo...' : '00:08'}
                        </span>
                      </div>

                      {/* Botão de Conferência Humana com Pulso Esmeralda */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={() => setDemoVerified((prev) => !prev)}
                          className={`oitiva-focus relative inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                            demoVerified
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 shadow-[0_0_0_4px_rgba(31,111,80,0.12)]'
                              : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                          }`}
                        >
                          {demoVerified ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                              Conferida no áudio · ▶ 14:22
                            </>
                          ) : (
                            <>
                              <Play className="h-3 w-3 fill-current" />
                              Ancorada no áudio — conferir ▶ 14:22
                            </>
                          )}
                        </motion.button>

                        <span className="text-[11px] text-[#6B5D62]">
                          {demoVerified
                            ? 'Carimbo humano gravado!'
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
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-900 ring-1 ring-amber-300">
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

                      <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-amber-900">
                            Informante da Reclamada (Contraditada)
                          </span>
                          <span className="font-mono text-[10.5px] text-amber-900">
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
                    <div className="space-y-3 rounded-2xl border border-[#E5DEC9] bg-white p-4.5">
                      <div className="flex items-center justify-between border-b border-[#EFEAE0] pb-2">
                        <span className="font-mono text-[10.5px] font-semibold text-[#6B1D33]">
                          CADERNO DE PROVA ORAL · ABNT A4
                        </span>
                        <span className="rounded bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-800 ring-1 ring-rose-200">
                          SEGREDO DE JUSTIÇA
                        </span>
                      </div>
                      <div className="space-y-1.5 text-xs text-[#5A4D52]">
                        <p className="font-semibold text-[#1F191C]">
                          1. Quadro de Supervisão Humana
                        </p>
                        <p className="text-[11px]">
                          • 4 de 5 citações conferidas manualmente no áudio; 1
                          sinalizada com{' '}
                          <span className="font-mono text-amber-800">
                            [PENDENTE DE CONFERÊNCIA]
                          </span>
                          .
                        </p>
                        <p className="pt-1 font-semibold text-[#1F191C]">
                          2. Blocos prontos para colar nas Alegações Finais:
                        </p>
                        <p className="text-[11px]">
                          Índice de Depoentes (peso probatório CLT/CPC),
                          Contradições Peças × Áudio, Matriz de Teses e
                          Incidentes Processuais.
                        </p>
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

      {/* Capacidades Forenses da Plataforma (6 pilares reais) */}
      <motion.section
        id="recursos"
        variants={slideUpVariants}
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
              <SpotlightCard key={cap.title} className="p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBF5E6] text-[#6B1D33] ring-1 ring-inset ring-[#DFC99B]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="font-editorial mt-4 text-lg font-semibold text-[#1F191C]">
                  {cap.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#5A4D52]">
                  {cap.desc}
                </p>
              </SpotlightCard>
            );
          })}
        </div>
      </motion.section>

      {/* Como Funciona — 4 Passos */}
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

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
              <SpotlightCard key={item.step} className="p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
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
      </section>

      {/* Preços Híbridos com AnimatedTabs (1 linha limpa) + AnimatePresence */}
      <section id="planos" className="border-y border-[#E5DEC9] bg-white py-16">
        <div className="mx-auto max-w-7xl px-6 lg:px-10">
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
                  selected
                  className="flex flex-col justify-between p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex rounded-full bg-[#6B1D33]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#6B1D33]">
                        Assinatura Mensal
                      </span>
                      <span className="rounded-full bg-[#B5893D] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        Mais Popular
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
                  className="flex flex-col justify-between p-6"
                >
                  <div>
                    <span className="inline-flex rounded-full border border-[#C99D4E]/45 bg-[#C99D4E]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#EAD09B]">
                      Alto Volume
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
                <SpotlightCard className="flex flex-col justify-between bg-[#FAF8F4] p-6">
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
                  selected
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
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-[#3E1825] bg-[#2B0F18] p-8 text-white md:flex-row md:items-center">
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
              cada citação.
            </p>
          </div>
          <Link
            to="/seguranca"
            className="oitiva-focus-dark oitiva-press inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#C99D4E]/50 bg-[#C99D4E]/15 px-5 py-3 text-xs font-semibold text-[#EAD09B] transition hover:bg-[#C99D4E] hover:text-[#1F191C]"
          >
            <UserCheck className="h-4 w-4" />
            Ler Política de Segurança &amp; Sigilo
          </Link>
        </div>
      </section>

      {/* Rodapé */}
      <footer className="border-t border-[#E5DEC9] bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 text-xs text-[#5A4D52] sm:flex-row lg:px-10">
          <OitivaLogo variant="dark" size="sm" />
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/seguranca" className="hover:text-[#6B1D33] hover:underline">
              Segurança &amp; Sigilo (LGPD / OAB)
            </Link>
            <Link to="/login" className="hover:text-[#6B1D33] hover:underline">
              Entrar
            </Link>
            <Link to="/register" className="hover:text-[#6B1D33] hover:underline">
              Criar conta
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
