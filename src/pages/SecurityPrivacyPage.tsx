import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  EyeOff,
  FileCheck2,
  FileSignature,
  Globe,
  Lock,
  Scale,
  Server,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  Card,
  OitivaLogo,
  slideUpVariants,
  StatusBadge,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';

type GovernanceCategory =
  | 'Proteção Técnica'
  | 'Responsabilidade Jurídica'
  | 'Obrigação de Revisão Humana'
  | 'Procedimento Operacional';

const CATEGORY_BADGE_CLASSES: Record<GovernanceCategory, string> = {
  'Proteção Técnica':
    'bg-[#6B1D33]/10 text-[#6B1D33] ring-[#6B1D33]/25',
  'Responsabilidade Jurídica':
    'bg-[#FBF5E6] text-[#7C5818] ring-[#B5893D]/40',
  'Obrigação de Revisão Humana':
    'bg-[#ECFDF5] text-[#0F6B4A] ring-[#0F6B4A]/25',
  'Procedimento Operacional':
    'bg-[#EFEAE0] text-[#5A4D52] ring-[#D4C8B6]',
};

function CategoryPill({ category }: { category: GovernanceCategory }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] ring-1 ring-inset ${CATEGORY_BADGE_CLASSES[category]}`}
    >
      {category}
    </span>
  );
}

const ANCHOR_NAV = [
  { href: '#segredo-justica', label: 'Segredo de Justiça' },
  { href: '#isolamento', label: 'Isolamento & ACL' },
  { href: '#lgpd', label: 'LGPD' },
  { href: '#supervisao-humana', label: 'Supervisão Humana' },
  { href: '#rastreabilidade-docx', label: 'Integridade .docx' },
  { href: '#zero-treinamento', label: 'Zero Treino & Voz' },
  { href: '#retencao-camadas', label: 'Retenção por Camada' },
  { href: '#anpd', label: 'Transferência ANPD' },
];

export function SecurityPrivacyPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F7F4EE] text-[#1F191C]">
      {/* Header Público */}
      <header className="oitiva-glass sticky top-0 z-30 border-b border-[#E5DDD0]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3.5 sm:gap-3 sm:px-6 lg:px-10">
          <Link
            to={isAuthenticated ? '/cases' : '/'}
            className="oitiva-focus min-w-0 shrink rounded-lg"
          >
            <div className="hidden sm:block">
              <OitivaLogo
                variant="dark"
                size="sm"
                showSubtitle
                subtitle="Segurança, Sigilo & Conformidade"
              />
            </div>
            <div className="sm:hidden">
              <OitivaLogo variant="dark" size="sm" />
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <Link
              to={isAuthenticated ? '/cases' : '/'}
              className="oitiva-focus inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-[#5A4D52] transition hover:bg-white hover:text-[#1F191C] sm:gap-1.5 sm:px-2.5"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {isAuthenticated ? 'Voltar aos Processos' : 'Voltar ao Início'}
              </span>
              <span className="sm:hidden">Voltar</span>
            </Link>
            {!isAuthenticated && (
              <Link
                to="/register"
                className="oitiva-focus oitiva-press whitespace-nowrap rounded-xl bg-[#6B1D33] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#531426] sm:px-3.5"
              >
                Testar Grátis
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-10">
        {/* Hero Editorial */}
        <motion.section
          variants={slideUpVariants}
          initial="hidden"
          animate="visible"
          className="rounded-3xl border border-[#3E1825] bg-[#2B0F18] p-6 text-white shadow-sm sm:p-10"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C99D4E]/45 bg-[#C99D4E]/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#EAD09B]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Arquitetura Forense de Sigilo
          </span>
          <h1 className="font-editorial mt-4 text-3xl font-semibold leading-tight text-white sm:text-4xl">
            Segurança, Sigilo Profissional e Conformidade LGPD / OAB
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#E3D8DC]">
            Esta página documenta exclusivamente os controles técnicos,
            procedimentos operacionais e responsabilidades jurídicas
            efetivamente implementados na{' '}
            <strong className="text-white">Oitiva</strong> para operar sob o
            sigilo advocatício (Estatuto da OAB), o Segredo de Justiça (Art. 189
            do CPC) e a LGPD (Lei nº 13.709/2018).
          </p>

          {/* Legenda das 4 dimensões */}
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Lock,
                title: 'Proteção Técnica',
                desc: 'ACL estrita, isolamento multi-tenant, URLs S3 ≤ 5 min e zero treino de IA.',
              },
              {
                icon: Scale,
                title: 'Responsabilidade Jurídica',
                desc: 'Papéis Controlador/Operadora na LGPD e transparência ANPD.',
              },
              {
                icon: UserCheck,
                title: 'Revisão Humana',
                desc: 'Verificador Forense V2 + selo âmbar obrigatório até clique humano.',
              },
              {
                icon: Clock,
                title: 'Procedimento Operacional',
                desc: 'Retenção efêmera com lock distribuído e Certificado de Exclusão SHA-256.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/12 bg-white/[0.05] p-4"
                >
                  <Icon
                    className="h-4 w-4 text-[#C99D4E]"
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-xs font-semibold text-white">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#D8C5CC]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </motion.section>

        {/* Índice Rápido por Âncoras */}
        <nav
          aria-label="Seções de segurança e sigilo"
          className="mt-6 flex flex-wrap items-center gap-2 rounded-2xl border border-[#E5DDD0] bg-white p-3"
        >
          {ANCHOR_NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="oitiva-focus rounded-lg px-3 py-1.5 text-xs font-semibold text-[#5A4D52] transition hover:bg-[#F7F4EE] hover:text-[#6B1D33]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Pilares Estruturados */}
        <section className="mt-8 space-y-5">
          {/* 1. Segredo de Justiça */}
          <Card id="segredo-justica" padding="lg" className="scroll-mt-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CategoryPill category="Proteção Técnica" />
                  <StatusBadge status="restricted" />
                </div>
                <h2 className="font-editorial mt-2 text-xl font-semibold text-[#1F191C]">
                  1. Segredo de Justiça (Art. 189 do CPC) e Controle de Acesso
                  Estrito (ACL)
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5A4D52]">
                  Quando o marcador{' '}
                  <strong className="text-[#1F191C]">Segredo de Justiça</strong>{' '}
                  está ativo em um processo, o acesso passa a ser controlado
                  exclusivamente por uma lista explícita de membros (
                  <code>CaseMember</code>): qualquer usuário não listado —{' '}
                  <strong className="text-[#1F191C]">
                    inclusive Sócios/Admins do mesmo escritório
                  </strong>{' '}
                  — recebe <code>403 Forbidden</code> ao tentar visualizar o
                  processo, baixar PDFs, reproduzir mídia, consultar análises ou
                  exportar o caderno em Word.
                </p>
                <ul className="mt-3 space-y-1.5 text-xs text-[#5A4D52]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F6B4A]" />
                    <span>
                      Notificações em tempo real (Socket.IO) de processos
                      sigilosos são roteadas apenas para as salas individuais
                      dos membros autorizados (nunca em broadcast para toda a
                      organização).
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F6B4A]" />
                    <span>
                      Links públicos sem autenticação foram desativados e URLs
                      pré-assinadas de leitura no Amazon S3 expiram em no máximo{' '}
                      <strong>5 minutos (300 s)</strong>, com renovação
                      autenticada silenciosa no player.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F6B4A]" />
                    <span>
                      Toda visualização, reprodução de mídia, edição de
                      transcrição, conferência e exportação `.docx` é gravada na
                      trilha <code>CaseAuditLog</code>.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </Card>

          {/* 2. Isolamento Multi-Tenant e Autenticação */}
          <Card id="isolamento" padding="lg" className="scroll-mt-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <CategoryPill category="Proteção Técnica" />
                <h2 className="font-editorial mt-2 text-xl font-semibold text-[#1F191C]">
                  2. Isolamento por Organização (Multi-Tenancy) e Sessão Segura
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5A4D52]">
                  Cada escritório opera isolado pelo identificador de
                  organização (<code>organizationId</code>) em consultas
                  relacionais, buscas vetoriais (<code>pgvector</code>) e
                  prefixos de armazenamento S3. Tentativas de acesso entre
                  organizações distintas retornam <code>404 Not Found</code>{' '}
                  sem revelar a existência do recurso.
                </p>
                <ul className="mt-3 space-y-1.5 text-xs text-[#5A4D52]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F6B4A]" />
                    <span>
                      Senhas armazenadas com <strong>Argon2id</strong>; tokens
                      de acesso JWT mantidos em memória (15 min) e refresh token
                      em cookie <code>HttpOnly</code> com rotação e detecção de
                      reuso.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F6B4A]" />
                    <span>
                      Bucket S3 protegido com{' '}
                      <code>Block all public access = On</code> e Bucket Policy
                      negando qualquer tráfego sem TLS (
                      <code>aws:SecureTransport = false</code>).
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </Card>

          {/* 3. LGPD Controlador vs Operadora */}
          <Card id="lgpd" padding="lg" className="scroll-mt-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
                <Scale className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <CategoryPill category="Responsabilidade Jurídica" />
                <h2 className="font-editorial mt-2 text-xl font-semibold text-[#1F191C]">
                  3. LGPD — Papéis Jurídicos e Base Legal
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5A4D52]">
                  Na relação regida pela LGPD (Lei nº 13.709/2018), o{' '}
                  <strong className="text-[#1F191C]">
                    Escritório de Advocacia atua como Controlador
                  </strong>{' '}
                  dos dados pessoais e dados sensíveis contidos em audiências e
                  peças processuais, com fundamento no{' '}
                  <strong className="text-[#1F191C]">
                    Art. 7º, VI e Art. 11, II, &ldquo;d&rdquo;
                  </strong>{' '}
                  (exercício regular de direitos em processo judicial,
                  administrativo ou arbitral). A{' '}
                  <strong className="text-[#1F191C]">
                    Oitiva atua estritamente como Operadora
                  </strong>
                  , processando arquivos sob instrução exclusiva do escritório e
                  sem finalidade própria de comercialização ou treinamento de
                  modelos.
                </p>
              </div>
            </div>
          </Card>

          {/* 4. Supervisão Humana & Verificador V2 */}
          <Card id="supervisao-humana" padding="lg" className="scroll-mt-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
                <FileCheck2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CategoryPill category="Obrigação de Revisão Humana" />
                  <StatusBadge status="awaiting_review" />
                  <StatusBadge status="human_verified" />
                </div>
                <h2 className="font-editorial mt-2 text-xl font-semibold text-[#1F191C]">
                  4. Ética da OAB, Verificador Forense V2 e Conferência Humana
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5A4D52]">
                  Toda citação gerada pela IA passa pelo{' '}
                  <strong className="text-[#1F191C]">
                    Verificador Forense V2
                  </strong>{' '}
                  (4 travas cumulativas: correspondência contígua, polaridade
                  exata de negações, números/horários literais e preservação do
                  trecho integral). Ainda assim, a verificação automatizada
                  valida fidelidade ao texto transcrito e{' '}
                  <strong className="text-[#1F191C]">
                    não substitui a conferência humana do áudio
                  </strong>
                  : todo achado nasce com selo âmbar{' '}
                  <em>Ancorada no áudio — conferir</em> e só recebe status{' '}
                  <em>Conferida</em> mediante clique explícito de advogado
                  autenticado (gravando nome, usuário e data/hora).
                </p>
              </div>
            </div>
          </Card>

          {/* 5. Integridade e Rastreabilidade do Word (.docx) */}
          <Card id="rastreabilidade-docx" padding="lg" className="scroll-mt-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
                <FileSignature className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <CategoryPill category="Obrigação de Revisão Humana" />
                <h2 className="font-editorial mt-2 text-xl font-semibold text-[#1F191C]">
                  5. Integridade e Rastreabilidade de Documentos Exportados
                  (.docx)
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5A4D52]">
                  O Caderno de Prova Oral exportado em Word reflete exatamente o
                  texto atual dos segmentos (sinalizando quando houve edição
                  manual e mantendo o texto bruto original da IA no histórico) e
                  inclui:
                </p>
                <ul className="mt-3 space-y-1.5 text-xs text-[#5A4D52]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F6B4A]" />
                    <span>
                      Aviso explícito{' '}
                      <code>[PENDENTE DE CONFERÊNCIA NO ÁUDIO]</code> em
                      qualquer achado ainda não conferido manualmente, ou carimbo
                      nominal de quem conferiu e quando.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F6B4A]" />
                    <span>
                      Em processos sob Segredo de Justiça: exigência obrigatória
                      de <strong>justificativa de exportação</strong> (mínimo 8
                      caracteres) gravada no <code>CaseAuditLog</code>, carimbo
                      no cabeçalho e marca nominal{' '}
                      <strong>
                        CONFIDENCIAL · SEGREDO DE JUSTIÇA · Exportado por Nome
                        (E-mail) em Data/Hora
                      </strong>{' '}
                      no rodapé de todas as páginas.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </Card>

          {/* 6. Zero Treinamento & Diarização Acústica vs Biometria de Voz */}
          <Card id="zero-treinamento" padding="lg" className="scroll-mt-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
                <EyeOff className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <CategoryPill category="Proteção Técnica" />
                <h2 className="font-editorial mt-2 text-xl font-semibold text-[#1F191C]">
                  6. Zero Treinamento de IA &amp; Diarização Acústica vs.
                  Biometria de Voz (LGPD, Art. 5º, II)
                </h2>
                <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#5A4D52]">
                  <li className="flex items-start gap-2">
                    <Server className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6B1D33]" />
                    <span>
                      <strong className="text-[#1F191C]">
                        Transcrição (Deepgram Nova-2):
                      </strong>{' '}
                      chamadas trafegam em TLS com o parâmetro{' '}
                      <code>mip_opt_out=true</code> (exclusão formal do Model
                      Improvement Program).
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Server className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6B1D33]" />
                    <span>
                      <strong className="text-[#1F191C]">
                        Análise Jurídica (Amazon Bedrock):
                      </strong>{' '}
                      inferência em ambiente AWS sem retenção dos conteúdos para
                      treinamento de modelos fundacionais.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <UserCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6B1D33]" />
                    <span>
                      <strong className="text-[#1F191C]">
                        Sem Biometria de Voz (Art. 5º, II da LGPD):
                      </strong>{' '}
                      a Oitiva realiza exclusivamente{' '}
                      <strong>diarização acústica local à gravação</strong>{' '}
                      (separando <code>Speaker 0</code>, <code>Speaker 1</code>{' '}
                      dentro do mesmo arquivo), sem criar, armazenar ou cruzar
                      perfis biométricos de voz (<em>voiceprints</em>) entre
                      processos ou audiências distintas.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </Card>

          {/* 7. Tabela Transparente de Retenção e Exclusão por Camada */}
          <Card id="retencao-camadas" padding="lg" className="scroll-mt-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <CategoryPill category="Procedimento Operacional" />
                <h2 className="font-editorial mt-2 text-xl font-semibold text-[#1F191C]">
                  7. Retenção e Exclusão Transparente por Camada
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5A4D52]">
                  Ao excluir um processo, a Oitiva emite um{' '}
                  <strong className="text-[#1F191C]">
                    Certificado de Exclusão LGPD / Sigilo
                  </strong>{' '}
                  com protocolo único (<code>OIT-DEL-...</code>) e hash SHA-256
                  de integridade:
                </p>
                <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5DDD0]">
                  <table className="w-full min-w-[540px] text-left text-xs">
                    <thead className="bg-[#FAF8F4] text-[11px] font-semibold uppercase tracking-wide text-[#5A4D52]">
                      <tr>
                        <th className="px-4 py-2.5">Camada</th>
                        <th className="px-4 py-2.5">Retenção Padrão</th>
                        <th className="px-4 py-2.5">Na Exclusão do Processo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5DDD0] text-[#1F191C]">
                      <tr>
                        <td className="px-4 py-2.5 font-semibold">
                          Mídias e PDFs (Amazon S3)
                        </td>
                        <td className="px-4 py-2.5 text-[#5A4D52]">
                          Configurável por processo: imediata após transcrever,
                          24h, 7d, 30d ou 90d (worker atômico com{' '}
                          <code>SKIP LOCKED</code>).
                        </td>
                        <td className="px-4 py-2.5 text-[#5A4D52]">
                          Remoção imediata em lote (<code>DeleteObjects</code>)
                          com contagem registrada no Certificado.
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-semibold">
                          Banco Ativo &amp; Vetores (<code>pgvector</code>)
                        </td>
                        <td className="px-4 py-2.5 text-[#5A4D52]">
                          Enquanto o dossiê estiver ativo na organização.
                        </td>
                        <td className="px-4 py-2.5 text-[#5A4D52]">
                          Exclusão transacional em cascata de transcrições,
                          análises e todos os chunks vetoriais (embeddings).
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-semibold">
                          Logs Operacionais (API / Lambda)
                        </td>
                        <td className="px-4 py-2.5 text-[#5A4D52]">
                          Retenção técnica curta (14 dias no CloudWatch).
                        </td>
                        <td className="px-4 py-2.5 text-[#5A4D52]">
                          Nunca armazenam transcrições, falas, textos de PDFs ou
                          URLs assinadas (<code>X-Amz-Signature</code>).
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-semibold">
                          Backups / PITR do Banco
                        </td>
                        <td className="px-4 py-2.5 text-[#5A4D52]">
                          Janela automática do provedor de banco gerenciado.
                        </td>
                        <td className="px-4 py-2.5 text-[#5A4D52]">
                          Expiram automaticamente conforme o ciclo de retenção
                          PITR da nuvem (informado no Certificado).
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </Card>

          {/* 8. Transferência Internacional ANPD */}
          <Card id="anpd" padding="lg" className="scroll-mt-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
                <Globe className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <CategoryPill category="Responsabilidade Jurídica" />
                <h2 className="font-editorial mt-2 text-xl font-semibold text-[#1F191C]">
                  8. Transferência Internacional de Dados (Resolução CD/ANPD nº
                  19/2024)
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5A4D52]">
                  Por transparência total com clientes e encarregados (DPOs): o
                  armazenamento criptografado em nuvem e a inferência de IA
                  operam sobre suboperadores globais (AWS `us-east-2` /
                  Deepgram) nos Estados Unidos, sob criptografia em trânsito
                  (TLS 1.2+) e em repouso (AES-256), política de não-treinamento
                  e cláusulas contratuais compatíveis com a Resolução CD/ANPD nº
                  19/2024.
                </p>
              </div>
            </div>
          </Card>
        </section>

        {/* CTA Final */}
        <Card
          variant="highlight"
          padding="lg"
          className="mt-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center"
        >
          <div>
            <h3 className="font-editorial text-lg font-semibold text-[#1F191C]">
              Pronto para auditar sua próxima audiência com rigor forense?
            </h3>
            <p className="mt-1 text-xs text-[#5A4D52]">
              Comece no Trial gratuito de 7 dias com 2h de audiência real +
              Processo Trabalhista Demo pré-carregado.
            </p>
          </div>
          <Link
            to={isAuthenticated ? '/cases' : '/register'}
            className="oitiva-focus oitiva-press shrink-0 rounded-xl bg-[#6B1D33] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#531426]"
          >
            {isAuthenticated
              ? 'Ir para meus Processos'
              : 'Começar Teste Grátis'}
          </Link>
        </Card>
      </main>
    </div>
  );
}
