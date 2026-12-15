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
    title: 'Fila de Ações 1-Toque no CRM',
    description:
      'Notas estruturadas, tarefas do Mutual Action Plan e movimentação de funil prontas para aprovar no celular em 1 toque — com Dry-Run, Undo reversível e trilha completa de auditoria.',
  },
  {
    icon: ShieldCheck,
    title: 'Promessas Verificadas com Citação Literal',
    description:
      'Guardrails determinísticos descartam qualquer compromisso não comprovado na transcrição. Cada promessa traz citação literal e timestamp clicável — com consentimento LGPD embutido.',
  },
  {
    icon: Mic,
    title: 'Áudio-First Sem Bot na Sala',
    description:
      'Capture ligações gravadas, áudios do WhatsApp (via PWA Share Target) e vídeos MP4 sem constranger o cliente com robôs. Pipeline direto para transcrição diarizada em pt-BR.',
  },
  {
    icon: Clock,
    title: 'Briefing Pré-Call & SLA < 1h',
    description:
      'Antes da próxima conversa, o vendedor recebe promessas anteriores, objeções abertas e memória semântica da conta. Alerta automático se o próximo passo passar de 1 hora sem aprovação.',
  },
];

const PLANS = [
  {
    name: 'Solo',
    price: 'R$ 97',
    subtitle: 'Para vendedores autônomos e founders',
    popular: false,
    items: [
      '1 usuário · 15h/mês Upload/Áudio + 2h/mês Bot',
      'Motor Comercial V2 + Promessas Verificadas',
      'Playbooks customizados + 30 Roleplays IA/mês',
    ],
  },
  {
    name: 'Starter Equipe',
    price: 'R$ 197',
    subtitle: 'Para times comerciais em estruturação',
    popular: false,
    items: [
      'Até 3 usuários · 25h/mês Upload/Áudio + 10h/mês Bot',
      'Sincronização Google Calendar + Bot opcional',
      'Contas, Briefings Pré-Call e 60 Roleplays IA/mês',
    ],
  },
  {
    name: 'Growth',
    price: 'R$ 397',
    subtitle: 'Mais Popular · Execução completa com CRM',
    popular: true,
    items: [
      'Até 7 usuários · 50h/mês Upload/Áudio + 25h/mês Bot',
      'Conector CRM Nativo (Pipedrive) + Aprovação 1-Toque',
      'Dashboard de Coaching + Outbound Webhooks + 150 Roleplays/mês',
    ],
  },
  {
    name: 'Scale',
    price: 'R$ 997',
    subtitle: 'Operações B2B de alta cadência',
    popular: false,
    items: [
      'Até 15 usuários · 120h/mês Upload/Áudio + 40h/mês Bot',
      'IA Enterprise (Claude Sonnet 4.5) no Amazon Bedrock',
      'Hora extra de Bot: R$ 14/h · 400 Roleplays IA/mês',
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
              EXECUÇÃO COMERCIAL B2B · SEM BOT OBRIGATÓRIO
            </span>

            <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Nenhuma promessa ou próximo passo se perde.
            </h1>

            <p className="mt-5 text-base leading-relaxed text-zinc-300 sm:text-lg">
              Capture ligações, áudios do WhatsApp ou vídeos sem robô na sala.
              Audite cada promessa verbal com citação literal verificada, aprove
              notas e tarefas no CRM em 1 toque no celular e receba seu Briefing
              Pré-Call automático.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/register"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-slate-950 shadow-lg transition hover:bg-zinc-100 sm:w-auto"
              >
                Testar grátis (7 dias com call demo)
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
                Sem cartão de crédito no Trial
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                Call demo pré-carregada no 1º acesso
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
            Por que times B2B migram para o Sales Intelligence
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Construído para proteger margem e acelerar fechamento — não apenas
            gerar resumos.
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
        Sales Intelligence · Proteção Comercial, CRM 1-Toque e Inteligência de
        Calls em Português do Brasil.
      </footer>
    </div>
  );
}
