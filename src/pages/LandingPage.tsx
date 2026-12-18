import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Mic,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';

const PILLARS = [
  {
    icon: ClipboardList,
    title: 'Dossiê do Processo (CNJ) + Peças PDF por Página',
    description:
      'Organize cada processo trabalhista (TRT) ou cível (TJ) com Petição Inicial, Contestação, Saneamento e Réplica extraídos página a página e indexados isoladamente por processo.',
  },
  {
    icon: ShieldCheck,
    title: 'Segredo de Justiça, Trilha de Auditoria e Retenção Efêmera',
    description:
      'Restrinja processos sigilosos a membros explícitos, registre cada visualização e reprodução de áudio em log auditável e configure exclusão automática da mídia mantendo a transcrição.',
  },
  {
    icon: Mic,
    title: 'Upload em Lote de Audiências (PJe Mídias, MP4 e Áudios)',
    description:
      'Envie vários vídeos ou áudios de depoimentos em uma única fila sem robôs na sala. Pipeline direto para transcrição diarizada em pt-BR com player sincronizado.',
  },
  {
    icon: Clock,
    title: 'Ancoragem no Áudio com Conferência Humana',
    description:
      'Cada ponto relevante aponta direto para o trecho correspondente no áudio (iniciando 2 segundos antes para contexto completo), sempre sinalizado para conferência do advogado.',
  },
];

const PLANS = [
  {
    name: 'Solo',
    price: 'R$ 97',
    subtitle: 'Para advogados autônomos',
    popular: false,
    items: [
      '1 usuário · 15h/mês de audiências (vídeo/áudio)',
      'Dossiês CNJ ilimitados + ingestão de PDFs por página',
      'Transcrição diarizada pt-BR + player sincronizado',
    ],
  },
  {
    name: 'Starter Equipe',
    price: 'R$ 197',
    subtitle: 'Para pequenas bancas e contencioso',
    popular: false,
    items: [
      'Até 3 usuários · 25h/mês de audiências',
      'Controle de Segredo de Justiça por membro',
      'Retenção efêmera de mídia + log de auditoria',
    ],
  },
  {
    name: 'Growth',
    price: 'R$ 397',
    subtitle: 'Mais Popular · Escritórios em escala',
    popular: true,
    items: [
      'Até 7 usuários · 50h/mês de audiências',
      'Gestão completa de equipe (Sócio / Advogado)',
      'Indexação semântica por processo + trilha completa',
    ],
  },
  {
    name: 'Scale',
    price: 'R$ 997',
    subtitle: 'Contencioso de alto volume',
    popular: false,
    items: [
      'Até 15 usuários · 120h/mês de audiências',
      'IA Enterprise (Claude Sonnet 4.5) no Amazon Bedrock',
      'Segurança reforçada + Deepgram mip_opt_out=true',
    ],
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#f4f5f7] text-slate-900">
      {/* Topbar Escura Executiva */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#09090b]/95 text-white backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <BrandLogo theme="dark" size="sm" />
          <nav className="hidden items-center gap-6 text-xs font-medium text-zinc-300 md:flex">
            <a href="#pilares" className="transition hover:text-white">
              Como funciona
            </a>
            <a href="#precos" className="transition hover:text-white">
              Planos e Preços
            </a>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="rounded-xl border border-white/15 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 hover:text-white"
            >
              Entrar
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-400"
            >
              Testar grátis
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-[#09090b] pt-16 pb-20 text-white">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 font-mono text-[11px] font-semibold text-indigo-200">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              PROVA ORAL EM AUDIÊNCIAS · TRABALHISTA &amp; CÍVEL (CPC/CLT)
            </span>

            <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Auditoria e produção de prova oral ancorada no áudio.
            </h1>

            <p className="mt-5 text-base leading-relaxed text-zinc-300 sm:text-lg">
              Centralize o dossiê do processo (CNJ), extraia peças PDF página a
              página, suba vídeos e áudios de audiências em lote e opere com
              Segredo de Justiça, retenção efêmera e trilha de auditoria.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/register"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-slate-950 shadow-lg transition hover:bg-zinc-100 sm:w-auto"
              >
                Testar grátis (7 dias)
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10 sm:w-auto"
              >
                Entrar na minha conta
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                Segredo de Justiça &amp; ACL por processo
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                Retenção efêmera da mídia original
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                LGPD &amp; Deepgram mip_opt_out=true
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Pilares */}
      <section id="pilares" className="mx-auto max-w-6xl px-6 py-16">
        <div className="max-w-2xl">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Contencioso Trabalhista e Cível
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Construído para sustentar prova oral com segurança e conferência
            humana.
          </h2>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-white">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-950">
                  {pillar.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Grade de Preços em BRL */}
      <section id="precos" className="border-t border-slate-200/80 bg-white py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Preços Transparentes em Real (BRL)
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Comece grátis por 7 dias e escale com previsibilidade
            </h2>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`flex flex-col justify-between rounded-2xl border p-6 ${
                  plan.popular
                    ? 'border-slate-950 bg-slate-950 text-white shadow-xl'
                    : 'border-slate-200 bg-[#f4f5f7]/60 text-slate-900'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold">{plan.name}</h3>
                    {plan.popular && (
                      <span className="rounded-full bg-indigo-500 px-2.5 py-0.5 text-[10.5px] font-semibold text-white">
                        Mais Popular
                      </span>
                    )}
                  </div>
                  <p
                    className={`mt-1 text-xs ${
                      plan.popular ? 'text-zinc-400' : 'text-slate-600'
                    }`}
                  >
                    {plan.subtitle}
                  </p>
                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="font-mono text-3xl font-bold">
                      {plan.price}
                    </span>
                    <span
                      className={`text-xs ${
                        plan.popular ? 'text-zinc-400' : 'text-slate-500'
                      }`}
                    >
                      /mês
                    </span>
                  </div>

                  <ul className="mt-5 space-y-2.5 text-xs">
                    {plan.items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            plan.popular ? 'text-emerald-400' : 'text-indigo-600'
                          }`}
                          aria-hidden="true"
                        />
                        <span
                          className={
                            plan.popular ? 'text-zinc-200' : 'text-slate-700'
                          }
                        >
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  to="/register"
                  className={`mt-6 inline-flex w-full items-center justify-center rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                    plan.popular
                      ? 'bg-white text-slate-950 hover:bg-zinc-100'
                      : 'bg-slate-950 text-white hover:bg-slate-800'
                  }`}
                >
                  Começar Trial de 7 dias
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-[#f4f5f7] py-8 text-center text-xs text-slate-500">
        Plataforma de Auditoria e Produção de Prova Oral em Audiências
        (Trabalhista e Cível) · Conformidade LGPD.
      </footer>
    </div>
  );
}
