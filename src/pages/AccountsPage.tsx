import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  createAccount,
  fetchAccountDossier,
  fetchAccounts,
  generatePreCallBriefing,
  type ProspectAccountDossier,
  type ProspectAccountItem,
  seedDemoMeeting,
} from '../services/api';

function formatTs(seconds?: number): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return '00:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function AccountsPage() {
  const { id: routeAccountId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isManager = user?.role === 'MANAGER';

  const [accounts, setAccounts] = useState<ProspectAccountItem[]>([]);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    routeAccountId ?? null,
  );
  const [dossier, setDossier] = useState<ProspectAccountDossier | null>(null);

  const [isLoadingList, setIsLoadingList] = useState(true);
  const [isLoadingDossier, setIsLoadingDossier] = useState(false);
  const [isGeneratingBriefing, setIsGeneratingBriefing] = useState(false);
  const [isSeedingDemo, setIsSeedingDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Modal Nova Conta
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDomain, setNewDomain] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDealTitle, setNewDealTitle] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const reloadAccounts = useCallback(
    async (query?: string) => {
      try {
        const list = await fetchAccounts(query);
        setAccounts(list);
        if (!selectedId && list.length > 0) {
          setSelectedId(list[0].id);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Não foi possível carregar as contas.',
        );
      } finally {
        setIsLoadingList(false);
      }
    },
    [selectedId],
  );

  useEffect(() => {
    let active = true;
    fetchAccounts(search)
      .then((list) => {
        if (!active) return;
        setAccounts(list);
        if (routeAccountId) {
          setSelectedId(routeAccountId);
        } else if (list.length > 0) {
          setSelectedId((prev) => prev ?? list[0].id);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar as contas.',
          );
        }
      })
      .finally(() => {
        if (active) setIsLoadingList(false);
      });
    return () => {
      active = false;
    };
  }, [search, routeAccountId]);

  useEffect(() => {
    if (!selectedId) {
      return;
    }
    let active = true;
    fetchAccountDossier(selectedId)
      .then((data) => {
        if (active) setDossier(data);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar o dossiê desta conta.',
          );
        }
      })
      .finally(() => {
        if (active) setIsLoadingDossier(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  const handleCreateAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setIsCreating(true);
    setError(null);
    try {
      const created = await createAccount({
        name: newName.trim(),
        ...(newDomain.trim() ? { domain: newDomain.trim() } : {}),
        ...(newEmail.trim() ? { primaryContactEmail: newEmail.trim() } : {}),
        ...(newDealTitle.trim() ? { crmDealTitle: newDealTitle.trim() } : {}),
      });
      setIsCreateOpen(false);
      setNewName('');
      setNewDomain('');
      setNewEmail('');
      setNewDealTitle('');
      setSelectedId(created.id);
      navigate(`/accounts/${created.id}`);
      await reloadAccounts(search);
      setFeedback(`Conta "${created.name}" criada com sucesso.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar conta.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleGenerateBriefing = async () => {
    if (!selectedId) return;
    setIsGeneratingBriefing(true);
    setError(null);
    setFeedback(null);
    try {
      await generatePreCallBriefing({ prospectAccountId: selectedId });
      const updated = await fetchAccountDossier(selectedId);
      setDossier(updated);
      setFeedback('Briefing Pré-Call gerado com promessas verificadas e memória semântica!');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar o Briefing Pré-Call.',
      );
    } finally {
      setIsGeneratingBriefing(false);
    }
  };

  const handleSeedDemo = async () => {
    setIsSeedingDemo(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await seedDemoMeeting();
      await reloadAccounts(search);
      if (res.prospectAccountId) {
        setSelectedId(res.prospectAccountId);
        navigate(`/accounts/${res.prospectAccountId}`);
      }
      setFeedback(
        res.alreadyExisted
          ? 'Conta demo TechNova Logística já está carregada nesta organização.'
          : 'Conta demo TechNova Logística, call de exemplo, ações e Briefing Pré-Call carregados!',
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível gerar a demo.',
      );
    } finally {
      setIsSeedingDemo(false);
    }
  };

  const latestBriefing = dossier?.briefings[0] ?? null;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Contas &amp; Briefings Pré-Call
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Histórico consolidado por cliente com promessas verificadas,
            memória semântica (pgvector) e briefing automático antes de cada call.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isManager && (
            <button
              type="button"
              disabled={isSeedingDemo}
              onClick={() => void handleSeedDemo()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-60"
            >
              {isSeedingDemo ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              )}
              Carregar Demo TechNova
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Nova Conta
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Lista de Contas */}
        <aside className="space-y-3 lg:col-span-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar conta, domínio ou e-mail..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div className="space-y-2">
            {isLoadingList ? (
              <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                Carregando contas...
              </div>
            ) : accounts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
                <Building2 className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-semibold text-slate-800">
                  Nenhuma conta cadastrada
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Crie uma conta ou carregue a demo da TechNova Logística para
                  testar o Briefing Pré-Call.
                </p>
              </div>
            ) : (
              accounts.map((acc) => {
                const active = acc.id === selectedId;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setIsLoadingDossier(true);
                      setSelectedId(acc.id);
                      navigate(`/accounts/${acc.id}`);
                    }}
                    className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition ${
                      active
                        ? 'border-slate-950 bg-slate-950 text-white shadow-sm'
                        : 'border-slate-200/80 bg-white text-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-bold">{acc.name}</p>
                      {acc.lastDealStatus && (
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                            acc.lastDealStatus === 'HOT'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : acc.lastDealStatus === 'WARM'
                                ? 'bg-amber-500/20 text-amber-400'
                                : 'bg-rose-500/20 text-rose-400'
                          }`}
                        >
                          {acc.lastDealStatus}
                        </span>
                      )}
                    </div>
                    {acc.domain && (
                      <p
                        className={`mt-0.5 truncate font-mono text-[11px] ${
                          active ? 'text-zinc-400' : 'text-slate-500'
                        }`}
                      >
                        {acc.domain}
                      </p>
                    )}
                    <div
                      className={`mt-2.5 flex items-center gap-3 font-mono text-[11px] ${
                        active ? 'text-zinc-300' : 'text-slate-600'
                      }`}
                    >
                      <span>{acc.meetingsCount} call(s)</span>
                      <span>·</span>
                      <span>{acc.verifiedPromisesCount} promessa(s)</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Dossiê + Briefing Pré-Call */}
        <section className="space-y-5 lg:col-span-8">
          {isLoadingDossier ? (
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Carregando dossiê da conta...
            </div>
          ) : !dossier ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Selecione uma conta à esquerda para visualizar o dossiê e o
              Briefing Pré-Call.
            </div>
          ) : (
            <>
              {/* Cabeçalho do Dossiê */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-slate-950">
                      {dossier.account.name}
                    </h2>
                    <p className="mt-0.5 font-mono text-xs text-slate-500">
                      {dossier.account.domain || 'Domínio não informado'}
                      {dossier.account.primaryContactEmail
                        ? ` · ${dossier.account.primaryContactEmail}`
                        : ''}
                    </p>
                    {dossier.account.crmDealTitle && (
                      <p className="mt-1 text-xs font-medium text-indigo-700">
                        Deal: {dossier.account.crmDealTitle}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isGeneratingBriefing}
                    onClick={() => void handleGenerateBriefing()}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                  >
                    {isGeneratingBriefing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Gerar Briefing Pré-Call agora
                  </button>
                </div>
              </div>

              {/* Card Briefing Pré-Call */}
              {latestBriefing ? (
                <div className="rounded-2xl border border-indigo-200/80 bg-white p-6 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
                      <Sparkles className="h-3.5 w-3.5" />
                      Briefing Pré-Call Pronto
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      Gerado em{' '}
                      {new Date(latestBriefing.createdAt).toLocaleString(
                        'pt-BR',
                      )}
                    </span>
                  </div>

                  <h3 className="mt-3 text-lg font-bold text-slate-950">
                    {latestBriefing.summary.headline}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    {latestBriefing.summary.accountContext}
                  </p>

                  {/* Promessas Verificadas */}
                  <div className="mt-5">
                    <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
                      <ShieldCheck className="h-4 w-4" />
                      Promessas Verificadas (Não se contradizer)
                    </h4>
                    {latestBriefing.summary.verifiedPromises.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">
                        Nenhuma promessa verificada registrada até o momento.
                      </p>
                    ) : (
                      <div className="mt-2 space-y-2">
                        {latestBriefing.summary.verifiedPromises.map((p, idx) => (
                          <div
                            key={`${p.meetingId}-${idx}`}
                            className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-semibold text-slate-900">
                                {p.text}
                              </p>
                              <Link
                                to={`/meetings/${p.meetingId}${p.timestampSeconds !== undefined ? `?t=${p.timestampSeconds}` : ''}`}
                                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-50"
                              >
                                <Play className="h-2.5 w-2.5 fill-current" />
                                {formatTs(p.timestampSeconds)}
                              </Link>
                            </div>
                            {p.verbatimQuote && (
                              <p className="mt-1 italic text-slate-600">
                                “{p.verbatimQuote}”
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Perguntas Sugeridas & Watch-Outs */}
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                      <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                        <HelpCircle className="h-4 w-4 text-indigo-600" />
                        Perguntas Sugeridas para Abrir a Call
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                        {latestBriefing.summary.suggestedQuestions.map(
                          (q, i) => (
                            <li key={i} className="leading-relaxed">
                              • {q}
                            </li>
                          ),
                        )}
                      </ul>
                    </div>

                    <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-4">
                      <h4 className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                        Alertas / Watch-Outs
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-xs text-amber-950">
                        {latestBriefing.summary.watchOuts.map((w, i) => (
                          <li key={i} className="leading-relaxed">
                            • {w}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Memória Semântica (pgvector) */}
                  {latestBriefing.summary.semanticHighlights.length > 0 && (
                    <div className="mt-5">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        Memória Semântica da Conta (pgvector)
                      </h4>
                      <div className="mt-2 space-y-2">
                        {latestBriefing.summary.semanticHighlights.map(
                          (h, idx) => (
                            <div
                              key={`${h.meetingId}-${idx}`}
                              className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 text-xs text-slate-700"
                            >
                              <p className="leading-relaxed">{h.content}</p>
                              <Link
                                to={`/meetings/${h.meetingId}?t=${h.startSeconds}`}
                                className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-semibold text-indigo-700 hover:underline"
                              >
                                ▶ {formatTs(h.startSeconds)}
                              </Link>
                            </div>
                          ),
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
                  <p className="text-sm font-semibold text-slate-800">
                    Nenhum Briefing Pré-Call gerado ainda para esta conta.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Clique em “Gerar Briefing Pré-Call agora” para consolidar
                    promessas verificadas, objeções e memória semântica.
                  </p>
                </div>
              )}

              {/* Histórico de Reuniões da Conta */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                <h3 className="text-sm font-bold text-slate-950">
                  Histórico de Reuniões ({dossier.meetings.length})
                </h3>
                {dossier.meetings.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    Vincule uma reunião a esta conta na tela de detalhes da call.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {dossier.meetings.map((m) => (
                      <Link
                        key={m.id}
                        to={`/meetings/${m.id}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 px-4 py-3 transition hover:border-slate-300 hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {m.title}
                            </p>
                            {m.isDemo && (
                              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                                Demo
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-[11px] text-slate-500">
                            {new Date(m.scheduledAt).toLocaleDateString('pt-BR')}
                            {m.complianceScore !== null
                              ? ` · Score ${m.complianceScore}/100`
                              : ''}
                          </p>
                        </div>
                        <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Modal Nova Conta */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-950">
                Nova Conta Comercial
              </h3>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => void handleCreateAccount(e)}
              className="mt-4 space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-800">
                  Nome da Empresa / Conta *
                </label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ex.: Acme Brasil Ltda"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800">
                  Domínio Corporativo (opcional)
                </label>
                <input
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  placeholder="Ex.: acmebrasil.com.br"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800">
                  E-mail do Contato Principal (opcional)
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="Ex.: carlos@acmebrasil.com.br"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-800">
                  Nome do Deal no CRM (opcional)
                </label>
                <input
                  value={newDealTitle}
                  onChange={(e) => setNewDealTitle(e.target.value)}
                  placeholder="Ex.: Expansão Enterprise Q4"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="cursor-pointer rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {isCreating ? 'Criando...' : 'Criar Conta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
