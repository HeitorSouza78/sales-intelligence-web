import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Flame,
  Lightbulb,
  MessageSquare,
  Play,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Swords,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { PlanLimitBanner } from '../components/PlanLimitBanner';
import { useAuth } from '../hooks/useAuth';
import {
  createRoleplaySession,
  deleteRoleplaySession,
  fetchOrganizationMembers,
  fetchRoleplayScenarios,
  fetchRoleplaySessionById,
  fetchRoleplaySessions,
  finishRoleplaySession,
  type OrganizationMemberItem,
  PlanLimitError,
  type RecommendedRoleplayScenario,
  type RoleplayDifficulty,
  type RoleplayPlaybookOption,
  type RoleplaySessionDetail,
  type RoleplaySessionsListResponse,
  sendRoleplayMessage,
} from '../services/api';
import { formatPtBrDateTime } from '../utils/meetingLabels';

const OBJECTION_CATEGORY_PRESETS = [
  'Preço / Orçamento',
  'Timing / Prioridade',
  'Concorrência',
  'Decisor / Aprovação',
  'Segurança / Integração',
  'Outro',
];

const DIFFICULTY_META: Record<
  RoleplayDifficulty,
  { label: string; hint: string; badgeClass: string }
> = {
  REALISTIC: {
    label: 'Realista',
    hint: 'Comprador B2B firme e natural',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  },
  HARD: {
    label: 'Casca Grossa',
    hint: 'Cético, exigente em ROI e provas',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  },
};

const SEVERITY_BADGES: Record<'LOW' | 'MEDIUM' | 'HIGH', string> = {
  HIGH: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  MEDIUM: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  LOW: 'bg-slate-100 text-slate-700 ring-slate-600/15',
};

export function RoleplayPage() {
  const { user } = useAuth();
  const isManager = user?.role === 'MANAGER';
  const [searchParams, setSearchParams] = useSearchParams();

  // Hub state
  const [recommended, setRecommended] = useState<RecommendedRoleplayScenario[]>([]);
  const [playbooks, setPlaybooks] = useState<RoleplayPlaybookOption[]>([]);
  const [history, setHistory] = useState<RoleplaySessionsListResponse | null>(null);
  const [members, setMembers] = useState<OrganizationMemberItem[]>([]);
  const [selectedSellerId, setSelectedSellerId] = useState('');
  const [recommendedDifficulty, setRecommendedDifficulty] =
    useState<RoleplayDifficulty>('REALISTIC');
  const [isLoadingHub, setIsLoadingHub] = useState(true);
  const [hubError, setHubError] = useState<string | null>(null);
  const [planLimitError, setPlanLimitError] = useState<PlanLimitError | null>(
    null,
  );

  // Free simulation form
  const [freePlaybookId, setFreePlaybookId] = useState('');
  const [freeCategory, setFreeCategory] = useState('Preço / Orçamento');
  const [freeObjection, setFreeObjection] = useState('');
  const [freePersona, setFreePersona] = useState('');
  const [freeDifficulty, setFreeDifficulty] =
    useState<RoleplayDifficulty>('REALISTIC');
  const [isStarting, setIsStarting] = useState(false);

  // Arena state
  const [activeSession, setActiveSession] =
    useState<RoleplaySessionDetail | null>(null);
  const [messageInput, setMessageInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [arenaError, setArenaError] = useState<string | null>(null);
  const [coachMode, setCoachMode] = useState(true);
  const [copiedIdeal, setCopiedIdeal] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const autoLaunchRef = useRef(false);

  const loadHubData = async (filterUserId = selectedSellerId) => {
    try {
      const [scenariosRes, sessionsRes] = await Promise.all([
        fetchRoleplayScenarios(),
        fetchRoleplaySessions({
          ...(filterUserId ? { userId: filterUserId } : {}),
          limit: 20,
        }),
      ]);
      setRecommended(scenariosRes.recommended);
      setPlaybooks(scenariosRes.playbooks);
      setHistory(sessionsRes);
      setHubError(null);
    } catch (err) {
      setHubError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar a arena de roleplay.',
      );
    } finally {
      setIsLoadingHub(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchRoleplayScenarios(),
      fetchRoleplaySessions({ limit: 20 }),
      isManager ? fetchOrganizationMembers().catch(() => null) : Promise.resolve(null),
    ])
      .then(([scenariosRes, sessionsRes, teamRes]) => {
        if (!active) return;
        setRecommended(scenariosRes.recommended);
        setPlaybooks(scenariosRes.playbooks);
        setHistory(sessionsRes);
        if (teamRes) {
          setMembers(teamRes.members);
        }
      })
      .catch((err: Error) => {
        if (active) setHubError(err.message);
      })
      .finally(() => {
        if (active) setIsLoadingHub(false);
      });

    return () => {
      active = false;
    };
  }, [isManager]);

  // Gatilho direto vindo de /meetings/:id ou /coaching (?meetingId=...&objectionIndex=...)
  useEffect(() => {
    const meetingIdParam = searchParams.get('meetingId');
    if (!meetingIdParam || autoLaunchRef.current) return;
    autoLaunchRef.current = true;

    const rawIdx = searchParams.get('objectionIndex');
    const objectionIndex =
      rawIdx !== null && /^\d+$/.test(rawIdx) ? Number(rawIdx) : undefined;
    const categoryParam =
      searchParams.get('category') || searchParams.get('topic') || undefined;

    createRoleplaySession({
      meetingId: meetingIdParam,
      ...(objectionIndex !== undefined ? { objectionIndex } : {}),
      ...(categoryParam ? { objectionCategory: categoryParam } : {}),
      difficulty: 'REALISTIC',
    })
      .then((session) => {
        setActiveSession(session);
        setArenaError(null);
        setSearchParams({}, { replace: true });
      })
      .catch((err: Error) => {
        setHubError(err.message);
        setSearchParams({}, { replace: true });
      });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession?.messages.length, isSending]);

  const handleSellerFilterChange = (nextSellerId: string) => {
    setSelectedSellerId(nextSellerId);
    setIsLoadingHub(true);
    void loadHubData(nextSellerId);
  };

  const handleStartFromScenario = async (scenario: RecommendedRoleplayScenario) => {
    setIsStarting(true);
    setHubError(null);
    try {
      const session = await createRoleplaySession({
        meetingId: scenario.meetingId,
        ...(scenario.objectionIndex !== undefined
          ? { objectionIndex: scenario.objectionIndex }
          : {}),
        targetObjection: scenario.targetObjection,
        objectionCategory: scenario.category,
        difficulty: recommendedDifficulty,
      });
      setActiveSession(session);
      setArenaError(null);
    } catch (err) {
      if (err instanceof PlanLimitError) {
        setPlanLimitError(err);
        setHubError(null);
      } else {
        setHubError(
          err instanceof Error
            ? err.message
            : 'Não foi possível iniciar a simulação.',
        );
      }
    } finally {
      setIsStarting(false);
    }
  };

  const handleStartFreeSimulation = async (e: FormEvent) => {
    e.preventDefault();
    if (!freeObjection.trim()) {
      setHubError('Descreva a objeção alvo que deseja treinar.');
      return;
    }
    setIsStarting(true);
    setHubError(null);
    try {
      const session = await createRoleplaySession({
        ...(freePlaybookId ? { playbookId: freePlaybookId } : {}),
        objectionCategory: freeCategory,
        targetObjection: freeObjection.trim(),
        ...(freePersona.trim() ? { prospectPersona: freePersona.trim() } : {}),
        difficulty: freeDifficulty,
      });
      setActiveSession(session);
      setArenaError(null);
      setFreeObjection('');
    } catch (err) {
      if (err instanceof PlanLimitError) {
        setPlanLimitError(err);
        setHubError(null);
      } else {
        setHubError(
          err instanceof Error
            ? err.message
            : 'Não foi possível iniciar a simulação livre.',
        );
      }
    } finally {
      setIsStarting(false);
    }
  };

  const handleOpenExistingSession = async (sessionId: string) => {
    setHubError(null);
    try {
      const detail = await fetchRoleplaySessionById(sessionId);
      setActiveSession(detail);
      setArenaError(null);
    } catch (err) {
      setHubError(
        err instanceof Error
          ? err.message
          : 'Não foi possível abrir a simulação.',
      );
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    try {
      await deleteRoleplaySession(sessionId);
      void loadHubData();
    } catch (err) {
      setHubError(
        err instanceof Error
          ? err.message
          : 'Não foi possível excluir a simulação.',
      );
    }
  };

  const handleSendMessage = async () => {
    if (!activeSession || !messageInput.trim() || isSending) return;
    const text = messageInput.trim();
    setMessageInput('');
    setIsSending(true);
    setArenaError(null);
    try {
      const updated = await sendRoleplayMessage(activeSession.id, text);
      setActiveSession(updated);
    } catch (err) {
      setMessageInput(text);
      setArenaError(
        err instanceof Error ? err.message : 'Erro ao enviar mensagem.',
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSendMessage();
    }
  };

  const handleFinishSession = async () => {
    if (!activeSession || isFinishing) return;
    setIsFinishing(true);
    setArenaError(null);
    try {
      const evaluated = await finishRoleplaySession(activeSession.id);
      setActiveSession(evaluated);
    } catch (err) {
      setArenaError(
        err instanceof Error
          ? err.message
          : 'Não foi possível avaliar a simulação.',
      );
    } finally {
      setIsFinishing(false);
    }
  };

  const handleBackToHub = () => {
    setActiveSession(null);
    setArenaError(null);
    setMessageInput('');
    void loadHubData();
  };

  const handleTrainAgain = async () => {
    if (!activeSession) return;
    setIsStarting(true);
    setArenaError(null);
    try {
      const fresh = await createRoleplaySession({
        ...(activeSession.meetingId
          ? { meetingId: activeSession.meetingId }
          : {}),
        ...(activeSession.playbookId
          ? { playbookId: activeSession.playbookId }
          : {}),
        targetObjection: activeSession.scenarioContext.targetObjection,
        objectionCategory: activeSession.scenarioContext.objectionCategory,
        prospectPersona: activeSession.scenarioContext.prospectPersona,
        difficulty: activeSession.difficulty,
      });
      setActiveSession(fresh);
    } catch (err) {
      setArenaError(
        err instanceof Error ? err.message : 'Não foi possível reiniciar.',
      );
    } finally {
      setIsStarting(false);
    }
  };

  const handleCopyIdealResponse = async (text: string) => {
    let copied: boolean;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      try {
        const helper = document.createElement('textarea');
        helper.value = text;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        copied = document.execCommand('copy');
        document.body.removeChild(helper);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedIdeal(true);
      setTimeout(() => setCopiedIdeal(false), 2200);
    }
  };

  // ─── MODO ARENA ──────────────────────────────────────────────────────────
  if (activeSession) {
    const isOwner = activeSession.userId === user?.id;
    const isInProgress = activeSession.status === 'IN_PROGRESS';
    const isCompleted = activeSession.status === 'COMPLETED';
    const canInteract = isOwner && isInProgress;
    const reachedTurnLimit = activeSession.turnCount >= activeSession.maxTurns;
    const diffMeta = DIFFICULTY_META[activeSession.difficulty];
    const evalData = activeSession.evaluation;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBackToHub}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Voltar para Roleplay Hub
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${diffMeta.badgeClass}`}
            >
              {diffMeta.label}
            </span>
            <span className="inline-flex items-center rounded-full bg-slate-950 px-3 py-1 font-mono text-xs font-semibold tabular-nums text-white">
              Turno {activeSession.turnCount}/{activeSession.maxTurns}
            </span>
            <button
              type="button"
              onClick={() => setCoachMode((prev) => !prev)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                coachMode
                  ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              Modo Coach: {coachMode ? 'Ativo' : 'Oculto'}
            </button>
          </div>
        </div>

        {arenaError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {arenaError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Coluna Principal: Chat da Simulação */}
          <section
            aria-label="Chat da simulação de roleplay"
            className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs lg:col-span-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div className="min-w-0">
                <h1 className="truncate text-base font-semibold text-slate-950">
                  {activeSession.title}
                </h1>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  Persona: {activeSession.scenarioContext.prospectPersona}
                  {!isOwner ? ` · Vendedor: ${activeSession.owner.name}` : ''}
                </p>
              </div>

              {canInteract && (
                <button
                  type="button"
                  disabled={activeSession.turnCount < 1 || isFinishing || isSending}
                  onClick={() => void handleFinishSession()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isFinishing ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Avaliando...
                    </>
                  ) : (
                    <>
                      <Award className="h-3.5 w-3.5" aria-hidden="true" />
                      Encerrar e Avaliar
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/50 p-5" style={{ maxHeight: '520px', minHeight: '360px' }}>
              {activeSession.messages.map((msg) => {
                const isProspect = msg.role === 'PROSPECT';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isProspect ? 'items-start' : 'items-end'}`}
                  >
                    <span className="mb-1 px-1 text-[11px] font-semibold text-slate-500">
                      {isProspect ? 'Prospect (IA)' : 'Você'}
                    </span>
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs ${
                        isProspect
                          ? 'rounded-tl-sm border border-slate-200 bg-white text-slate-800'
                          : 'rounded-tr-sm bg-slate-950 text-white'
                      }`}
                    >
                      {msg.content}
                    </div>
                    {isProspect && coachMode && msg.coachHint && (
                      <div className="mt-1.5 flex max-w-[85%] items-start gap-1.5 rounded-xl border border-indigo-100 bg-indigo-50/70 px-3 py-2 text-xs leading-relaxed text-indigo-900">
                        <Lightbulb
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600"
                          aria-hidden="true"
                        />
                        <span>
                          <strong className="font-semibold">Dica do Coach: </strong>
                          {msg.coachHint}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}

              {isSending && (
                <div className="flex items-start">
                  <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-500 shadow-xs">
                    <Sparkles className="h-3.5 w-3.5 animate-pulse text-indigo-600" aria-hidden="true" />
                    Prospect está formulando a resposta...
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {canInteract ? (
              <div className="border-t border-slate-100 bg-white p-4">
                {activeSession.shouldSuggestFinish && !reachedTurnLimit && (
                  <p className="mb-2.5 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                    <span>
                      A conversa chegou a um bom ponto de avaliação! Você pode
                      continuar ou clicar em <strong>Encerrar e Avaliar</strong>.
                    </span>
                  </p>
                )}
                {reachedTurnLimit ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                    <span>
                      Limite de {activeSession.maxTurns} turnos atingido. Gere seu
                      relatório de avaliação agora.
                    </span>
                    <button
                      type="button"
                      disabled={isFinishing}
                      onClick={() => void handleFinishSession()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Award className="h-3.5 w-3.5" aria-hidden="true" />
                      Encerrar e Avaliar
                    </button>
                  </div>
                ) : (
                  <div className="flex items-end gap-2.5">
                    <textarea
                      rows={2}
                      maxLength={1500}
                      value={messageInput}
                      disabled={isSending || isFinishing}
                      onChange={(e) => setMessageInput(e.target.value)}
                      onKeyDown={handleTextareaKeyDown}
                      placeholder="Digite sua resposta ao prospect... (Enter envia, Shift+Enter quebra linha)"
                      aria-label="Sua resposta ao prospect"
                      className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:opacity-60"
                    />
                    <button
                      type="button"
                      disabled={!messageInput.trim() || isSending || isFinishing}
                      onClick={() => void handleSendMessage()}
                      className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-slate-950 px-4 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      Enviar
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="border-t border-slate-100 bg-slate-50 px-5 py-3 text-xs text-slate-500">
                {isCompleted
                  ? 'Simulação concluída. Confira o relatório detalhado ao lado.'
                  : 'Visualização em modo leitura (sessão de outro membro da equipe).'}
              </div>
            )}
          </section>

          {/* Coluna Lateral: Dossiê ou Relatório de Avaliação */}
          <aside className="space-y-4">
            {isCompleted && evalData ? (
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Award className="h-5 w-5 text-indigo-600" aria-hidden="true" />
                    <h2 className="text-sm font-semibold text-slate-950">
                      Relatório de Avaliação
                    </h2>
                  </div>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                      evalData.objectionHandled
                        ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                        : 'bg-amber-50 text-amber-800 ring-amber-600/20'
                    }`}
                  >
                    {evalData.objectionHandled
                      ? 'Objeção Contornada'
                      : 'Objeção em Aberto'}
                  </span>
                </div>

                <div className="flex items-baseline gap-2">
                  <span
                    className={`font-mono text-5xl font-bold tabular-nums ${
                      evalData.overallScore >= 80
                        ? 'text-emerald-700'
                        : evalData.overallScore >= 60
                          ? 'text-amber-700'
                          : 'text-rose-700'
                    }`}
                  >
                    {evalData.overallScore}
                  </span>
                  <span className="text-sm font-medium text-slate-500">/ 100</span>
                </div>

                <p className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                  {evalData.summary}
                </p>

                {evalData.strengths.length > 0 && (
                  <div>
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                      Pontos Fortes
                    </h3>
                    <ul className="mt-2 space-y-1.5">
                      {evalData.strengths.map((item, idx) => (
                        <li
                          key={`str-${idx}`}
                          className="flex items-start gap-1.5 text-xs text-slate-700"
                        >
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {evalData.improvements.length > 0 && (
                  <div>
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                      O que Melhorar
                    </h3>
                    <ul className="mt-2 space-y-1.5">
                      {evalData.improvements.map((item, idx) => (
                        <li
                          key={`imp-${idx}`}
                          className="flex items-start gap-1.5 text-xs text-slate-700"
                        >
                          <AlertTriangle
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {evalData.playbookResults.length > 0 && (
                  <div>
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                      Critérios Avaliados
                    </h3>
                    <ul className="mt-2 space-y-2">
                      {evalData.playbookResults.map((crit, idx) => (
                        <li
                          key={`pb-${idx}`}
                          className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 text-xs"
                        >
                          <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                            {crit.passed ? (
                              <CheckCircle2
                                className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                                aria-hidden="true"
                              />
                            ) : (
                              <XCircle
                                className="h-3.5 w-3.5 shrink-0 text-rose-500"
                                aria-hidden="true"
                              />
                            )}
                            <span>{crit.criterionTitle}</span>
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                            {crit.feedback}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {evalData.idealResponseExample && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                        Resposta Ideal Sugerida
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyIdealResponse(
                            evalData.idealResponseExample,
                          )
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50"
                      >
                        {copiedIdeal ? (
                          <>
                            <Check className="h-3 w-3" aria-hidden="true" />
                            Copiado!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            Copiar
                          </>
                        )}
                      </button>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-emerald-950">
                      &ldquo;{evalData.idealResponseExample}&rdquo;
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  disabled={isStarting}
                  onClick={() => void handleTrainAgain()}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isStarting ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  Treinar novamente
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-4">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-indigo-600" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-slate-950">
                    Dossiê do Cenário
                  </h2>
                </div>

                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Persona do Cliente
                  </span>
                  <p className="mt-1 text-xs font-medium text-slate-900">
                    {activeSession.scenarioContext.prospectPersona}
                  </p>
                </div>

                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Objeção Alvo
                  </span>
                  <p className="mt-1 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-950">
                    {activeSession.scenarioContext.targetObjection}
                  </p>
                </div>

                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Contexto da Call
                  </span>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {activeSession.scenarioContext.companyContext}
                  </p>
                </div>

                {activeSession.meetingId && (
                  <Link
                    to={`/meetings/${activeSession.meetingId}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    Ver reunião original →
                  </Link>
                )}

                {activeSession.scenarioContext.criteria &&
                  activeSession.scenarioContext.criteria.length > 0 && (
                    <div className="border-t border-slate-100 pt-3">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Checklist ({activeSession.scenarioContext.playbookName})
                      </span>
                      <ul className="mt-2 space-y-1.5">
                        {activeSession.scenarioContext.criteria.map((c, idx) => (
                          <li
                            key={`c-${idx}`}
                            className="rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-slate-700"
                          >
                            <strong className="font-semibold text-slate-900">
                              {c.title}:{' '}
                            </strong>
                            {c.question}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
              </div>
            )}
          </aside>
        </div>
      </div>
    );
  }

  // ─── MODO HUB ────────────────────────────────────────────────────────────
  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Swords className="h-6 w-6 text-indigo-600" aria-hidden="true" />
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
              Roleplay com IA
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Treine nas objeções reais das suas reuniões com um prospect de IA
            em português e receba nota + script ideal ao final.
          </p>
        </div>
      </header>

      {planLimitError && <PlanLimitBanner error={planLimitError} />}

      {hubError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {hubError}
        </div>
      )}

      {/* 1. Treinos Recomendados das Suas Calls */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-950">
              Treinos Recomendados das Suas Calls
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Objeções e pontos de melhoria minerados automaticamente das suas
              reuniões concluídas.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            {(['REALISTIC', 'HARD'] as const).map((diff) => {
              const active = recommendedDifficulty === diff;
              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setRecommendedDifficulty(diff)}
                  className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? 'bg-slate-950 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {DIFFICULTY_META[diff].label}
                </button>
              );
            })}
          </div>
        </div>

        {isLoadingHub ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-44 animate-pulse rounded-xl border border-slate-200 bg-slate-100"
              />
            ))}
          </div>
        ) : recommended.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              Ainda não encontramos objeções mapeadas em reuniões concluídas.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Use a Simulação Livre abaixo para começar a praticar agora mesmo!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {recommended.map((sc) => (
              <div
                key={sc.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 transition hover:border-indigo-200 hover:bg-white"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white">
                      {sc.category}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${SEVERITY_BADGES[sc.severity]}`}
                    >
                      {sc.severity === 'HIGH'
                        ? 'Alta'
                        : sc.severity === 'MEDIUM'
                          ? 'Média'
                          : 'Baixa'}
                    </span>
                  </div>
                  <p className="mt-3 line-clamp-3 text-sm font-medium text-slate-900">
                    &ldquo;{sc.targetObjection}&rdquo;
                  </p>
                  <p className="mt-2 truncate text-xs text-slate-500">
                    Call: {sc.meetingTitle}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isStarting}
                  onClick={() => void handleStartFromScenario(sc)}
                  className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  {isStarting ? 'Preparando...' : 'Iniciar Simulação'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Simulação Livre */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center gap-2">
          <Flame className="h-5 w-5 text-indigo-600" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-950">
            Simulação Livre
          </h2>
        </div>

        <form onSubmit={(e) => void handleStartFreeSimulation(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label
                htmlFor="rp-category"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Categoria da Objeção
              </label>
              <select
                id="rp-category"
                value={freeCategory}
                onChange={(e) => setFreeCategory(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                {OBJECTION_CATEGORY_PRESETS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rp-playbook"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Playbook de Avaliação (opcional)
              </label>
              <select
                id="rp-playbook"
                value={freePlaybookId}
                onChange={(e) => setFreePlaybookId(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Sem playbook específico</option>
                {playbooks.map((pb) => (
                  <option key={pb.id} value={pb.id}>
                    {pb.name} ({pb.methodology})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rp-difficulty"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Dificuldade
              </label>
              <select
                id="rp-difficulty"
                value={freeDifficulty}
                onChange={(e) =>
                  setFreeDifficulty(e.target.value as RoleplayDifficulty)
                }
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                <option value="REALISTIC">Realista</option>
                <option value="HARD">Casca Grossa (Cético em ROI)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="rp-objection"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Objeção Alvo *
              </label>
              <input
                id="rp-objection"
                type="text"
                required
                maxLength={1000}
                value={freeObjection}
                onChange={(e) => setFreeObjection(e.target.value)}
                placeholder="Ex.: O valor anual está 30% acima do que o financeiro aprovou para o Q4."
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="rp-persona"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Persona do Prospect (opcional)
              </label>
              <input
                id="rp-persona"
                type="text"
                maxLength={400}
                value={freePersona}
                onChange={(e) => setFreePersona(e.target.value)}
                placeholder="Ex.: CFO de indústria média com 200 funcionários"
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isStarting || !freeObjection.trim()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-950 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Swords className="h-3.5 w-3.5" aria-hidden="true" />
              {isStarting ? 'Iniciando arena...' : 'Iniciar Simulação Livre'}
            </button>
          </div>
        </form>
      </section>

      {/* 3. Histórico de Simulações */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-indigo-600" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-950">
              Histórico de Simulações
            </h2>
          </div>

          {isManager && members.length > 0 && (
            <select
              aria-label="Filtrar histórico por vendedor"
              value={selectedSellerId}
              onChange={(e) => handleSellerFilterChange(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Toda a equipe</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.role === 'MANAGER' ? 'Gestor' : 'Vendedor'})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Mini-KPIs */}
        <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Simulações Concluídas
            </span>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-950">
              {history?.summary.completedCount ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Nota Média
            </span>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-indigo-700">
              {history?.summary.avgScore !== null &&
              history?.summary.avgScore !== undefined
                ? `${history.summary.avgScore}/100`
                : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Em Andamento
            </span>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-700">
              {history?.summary.inProgressCount ?? 0}
            </p>
          </div>
        </div>

        {!history || history.items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">
            Nenhuma simulação realizada ainda. Escolha um cenário acima para
            treinar!
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {history.items.map((item) => {
              const isDone = item.status === 'COMPLETED';
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900">
                        {item.title}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                          isDone
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                            : 'bg-amber-50 text-amber-800 ring-amber-600/20'
                        }`}
                      >
                        {isDone ? 'Concluída' : 'Em andamento'}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${DIFFICULTY_META[item.difficulty].badgeClass}`}
                      >
                        {DIFFICULTY_META[item.difficulty].label}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {isManager ? (
                        <span className="mr-2 inline-flex items-center gap-1 font-medium text-slate-700">
                          <UserCheck className="h-3 w-3" aria-hidden="true" />
                          {item.owner.name}
                        </span>
                      ) : null}
                      Turnos: <span className="font-mono">{item.turnCount}/{item.maxTurns}</span> ·{' '}
                      {formatPtBrDateTime(item.createdAt)}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {isDone && item.finalScore !== null && (
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-slate-900">
                        {item.finalScore}/100
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleOpenExistingSession(item.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
                    >
                      {isDone ? 'Ver relatório' : 'Retomar'}
                    </button>
                    <button
                      type="button"
                      aria-label={`Excluir simulação ${item.title}`}
                      onClick={() => void handleDeleteSession(item.id)}
                      className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
