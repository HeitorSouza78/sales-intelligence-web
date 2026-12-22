import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  EyeOff,
  FileCheck2,
  Globe,
  Lock,
  Scale,
  Server,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { OitivaLogo } from '../components/ui/OitivaLogo';
import { useAuth } from '../hooks/useAuth';

export function SecurityPrivacyPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-[#F7F4EE] text-[#1F191C]">
      {/* Header Público */}
      <header className="sticky top-0 z-30 border-b border-[#E5DEC9] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to={isAuthenticated ? '/cases' : '/'} className="oitiva-focus rounded-lg">
            <OitivaLogo
              variant="dark"
              size="sm"
              showSubtitle
              subtitle="Segurança, Sigilo & Conformidade"
            />
          </Link>

          <div className="flex items-center gap-3">
            <Link
              to={isAuthenticated ? '/cases' : '/'}
              className="oitiva-focus inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#5A4D52] transition hover:bg-[#F7F4EE] hover:text-[#1F191C]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {isAuthenticated ? 'Voltar aos Processos' : 'Voltar ao Início'}
            </Link>
            {!isAuthenticated && (
              <Link
                to="/register"
                className="oitiva-focus oitiva-press rounded-xl bg-[#6B1D33] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#521426]"
              >
                Testar Grátis (7 dias)
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12">
        {/* Hero Editorial */}
        <section className="rounded-3xl border border-[#3E1825] bg-[#2B0F18] p-8 text-white shadow-sm sm:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C99D4E]/45 bg-[#C99D4E]/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#EAD09B]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Arquitetura Forense de Sigilo
          </span>
          <h1 className="font-editorial mt-4 text-3xl font-semibold leading-tight text-white sm:text-4xl">
            Segurança, Sigilo Profissional e Conformidade LGPD / OAB
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#E3D8DC]">
            A <strong className="text-white">Oitiva</strong> foi desenhada
            desde o banco de dados até a exportação em Word para respeitar o
            sigilo advocatício (Estatuto da OAB), o Segredo de Justiça (Art. 189
            do CPC) e a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              {
                icon: Lock,
                title: 'ACL por Processo',
                desc: 'Isolamento multi-tenant + lista restrita de membros em Segredo de Justiça.',
              },
              {
                icon: EyeOff,
                title: 'Zero Treinamento de IA',
                desc: 'Deepgram com mip_opt_out=true e Amazon Bedrock sem retenção para treino.',
              },
              {
                icon: UserCheck,
                title: 'Supervisão Humana',
                desc: 'Nenhuma citação sai como "Conferida" sem clique autenticado do advogado.',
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
        </section>

        {/* 5 Pilares Jurídicos */}
        <section className="mt-10 space-y-6">
          {/* 1. Segredo de Justiça */}
          <article className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-xs sm:p-7">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#1F191C]">
                  1. Segredo de Justiça (Art. 189 do CPC) e Controle de Acesso (ACL)
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5A4D52]">
                  Todo dossiê processual é isolado por organização
                  (multi-tenancy estrito). Quando o marcador{' '}
                  <strong className="text-[#1F191C]">Segredo de Justiça</strong>{' '}
                  é ativado em um processo, o acesso passa a ser controlado por
                  uma lista explícita de membros (<code>CaseMember</code>):
                  qualquer usuário não listado — inclusive Sócios/Admins do mesmo
                  escritório — recebe <code>403 Forbidden</code> ao tentar
                  visualizar PDFs, ouvir gravações, ler transcrições, receber
                  notificações em tempo real ou exportar o caderno de prova.
                </p>
                <ul className="mt-3 space-y-1.5 text-xs text-[#5A4D52]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1F6F50]" />
                    Links públicos sem autenticação foram desativados e URLs
                    temporárias de leitura no Amazon S3 expiram em no máximo 5
                    minutos.
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1F6F50]" />
                    Toda visualização, reprodução de mídia, edição e exportação
                    .docx é registrada em trilha imutável (
                    <code>CaseAuditLog</code>).
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#1F6F50]" />
                    Exportações em Word exigem justificativa obrigatória e
                    incluem o carimbo{' '}
                    <strong>SEGREDO DE JUSTIÇA — USO RESTRITO</strong> no
                    cabeçalho e marca nominal (nome, e-mail e data/hora) no
                    rodapé de todas as páginas.
                  </li>
                </ul>
              </div>
            </div>
          </article>

          {/* 2. LGPD Controlador vs Operadora */}
          <article className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-xs sm:p-7">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
                <Scale className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#1F191C]">
                  2. LGPD — Papéis Jurídicos e Base Legal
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
                  , processando os arquivos sob instrução exclusiva do
                  escritório e sem qualquer finalidade própria de comercialização
                  ou treinamento de modelos.
                </p>
              </div>
            </div>
          </article>

          {/* 3. OAB & Supervisão Humana */}
          <article className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-xs sm:p-7">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
                <FileCheck2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#1F191C]">
                  3. Ética da OAB e Supervisão Humana Obrigatória
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5A4D52]">
                  A Oitiva adota tolerância zero a citações inventadas: toda
                  fala extraída pela IA passa por validação determinística contra
                  o segmento exato da transcrição e nasce com o selo neutro{' '}
                  <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">
                    Ancorada no áudio — conferir
                  </span>
                  . O status{' '}
                  <span className="inline-flex items-center rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                    Conferida
                  </span>{' '}
                  só é atribuído após ação explícita de um advogado autenticado,
                  gravando nome, usuário e data/hora. Na exportação para Word
                  (.docx), qualquer trecho ainda não conferido recebe aviso
                  explícito de revisão obrigatória antes do protocolo.
                </p>
              </div>
            </div>
          </article>

          {/* 4. Zero Treinamento & Retenção Efêmera */}
          <article className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-xs sm:p-7">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#1F191C]">
                  4. Zero Treinamento de IA &amp; Retenção Efêmera de Mídia
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5A4D52]">
                  Nenhum áudio, vídeo, PDF ou transcrição enviado à Oitiva é
                  utilizado para treinar modelos de inteligência artificial:
                </p>
                <ul className="mt-3 space-y-1.5 text-xs text-[#5A4D52]">
                  <li className="flex items-center gap-2">
                    <Server className="h-3.5 w-3.5 shrink-0 text-[#6B1D33]" />
                    <strong>Transcrição (Deepgram Nova-2):</strong> todas as
                    chamadas trafegam em TLS com o parâmetro{' '}
                    <code>mip_opt_out=true</code> (exclusão formal do Model
                    Improvement Program).
                  </li>
                  <li className="flex items-center gap-2">
                    <Server className="h-3.5 w-3.5 shrink-0 text-[#6B1D33]" />
                    <strong>Análise Jurídica (Amazon Bedrock):</strong> dados
                    processados em ambiente AWS enterprise sem retenção para
                    treinamento de modelos fundacionais.
                  </li>
                  <li className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-[#6B1D33]" />
                    <strong>Retenção configurável por processo:</strong> você
                    define se o vídeo/áudio bruto no Amazon S3 é expurgado{' '}
                    <strong>imediatamente após a transcrição</strong>, em 24h,
                    7 dias, 30 dias ou 90 dias — mantendo o texto auditado sem
                    reter mídia sensível além do necessário.
                  </li>
                </ul>
              </div>
            </div>
          </article>

          {/* 5. Diarização Acústica vs. Biometria de Voz (LGPD Art. 5º, II) */}
          <article className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-xs sm:p-7">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
                <UserCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#1F191C]">
                  5. Diarização Acústica vs. Biometria de Voz (LGPD, Art. 5º, II)
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5A4D52]">
                  A Oitiva realiza exclusivamente{' '}
                  <strong className="text-[#1F191C]">
                    diarização acústica local à gravação
                  </strong>{' '}
                  — ou seja, agrupa turnos de fala dentro de um mesmo arquivo de
                  áudio (<code>Speaker 0</code>, <code>Speaker 1</code>) para
                  facilitar a revisão humana. A plataforma{' '}
                  <strong className="text-[#1F191C]">
                    não cria, não armazena e não cruza perfis biométricos de voz
                    (voiceprints)
                  </strong>{' '}
                  entre processos ou audiências distintas, evitando a formação de
                  base biométrica sensível nos termos do Art. 5º, II da LGPD.
                </p>
              </div>
            </div>
          </article>

          {/* 6. Tabela Transparente de Retenção e Exclusão por Camada */}
          <article className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-xs sm:p-7">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
                <Server className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-editorial text-xl font-semibold text-[#1F191C]">
                  6. Retenção e Exclusão Transparente por Camada
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5A4D52]">
                  Ao excluir um processo, a Oitiva emite um{' '}
                  <strong className="text-[#1F191C]">
                    Certificado de Exclusão LGPD / Sigilo
                  </strong>{' '}
                  com protocolo único e hash SHA-256. Veja como cada camada de
                  infraestrutura trata seus dados:
                </p>
                <div className="mt-4 overflow-x-auto rounded-xl border border-[#E5DEC9]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#FAF8F4] text-[11px] font-semibold uppercase tracking-wide text-[#5A4D52]">
                      <tr>
                        <th className="px-4 py-2.5">Camada</th>
                        <th className="px-4 py-2.5">Retenção Padrão</th>
                        <th className="px-4 py-2.5">Na Exclusão do Processo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5DEC9] text-[#1F191C]">
                      <tr>
                        <td className="px-4 py-2.5 font-semibold">
                          Mídias e PDFs (Amazon S3)
                        </td>
                        <td className="px-4 py-2.5 text-[#5A4D52]">
                          Configurável por processo: imediata após transcrever,
                          24h, 7d, 30d ou 90d (worker com lock distribuído).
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
                          Retenção técnica curta de telemetria.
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
          </article>

          {/* 7. Transferência Internacional ANPD */}
          <article className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-xs sm:p-7">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
                <Globe className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#1F191C]">
                  7. Transferência Internacional de Dados (Resolução CD/ANPD nº 19/2024)
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5A4D52]">
                  Por transparência total com clientes e DPOs de escritórios: o
                  armazenamento criptografado em nuvem e a inferência de IA
                  operam sobre suboperadores globais (AWS / Deepgram) em regiões
                  dos Estados Unidos, sob criptografia em trânsito (TLS 1.2+) e
                  em repouso (AES-256), política de não-treinamento e cláusulas
                  contratuais padrão compatíveis com a Resolução CD/ANPD nº
                  19/2024. Todas as credenciais sensíveis de banco utilizam
                  Argon2id e tokens em cookie <code>HttpOnly</code> com detecção
                  de reuso.
                </p>
              </div>
            </div>
          </article>
        </section>

        {/* CTA Final */}
        <section className="mt-10 flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#E5DEC9] bg-white p-6 sm:flex-row">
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
            className="oitiva-focus oitiva-press shrink-0 rounded-xl bg-[#6B1D33] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#521426]"
          >
            {isAuthenticated ? 'Ir para meus Processos' : 'Começar Teste Grátis'}
          </Link>
        </section>
      </main>
    </div>
  );
}
