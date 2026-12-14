import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  ExternalLink,
  FlaskConical,
  History,
  Loader2,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  Smartphone,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import {
  type ActionAuditLogEntry,
  approveProposedActions,
  createActionApprovalLink,
  type CrmConnectionStatusResponse,
  type CrmDealSummary,
  fetchActionAuditLog,
  fetchActions,
  fetchCrmConnection,
  generateMeetingActions,
  PlanLimitError,
  type ProposedActionItem,
  type ProposedActionStatus,
  type ProposedActionType,
  rejectProposedAction,
  retryProposedAction,
  searchCrmDeals,
  undoProposedAction,
  updateProposedAction,
} from '../services/api';
import { PlanLimitBanner } from './PlanLimitBanner';

const ACTION_TYPE_LABELS: Record<ProposedActionType, string> = {
  CRM_CREATE_NOTE: 'Nota no CRM',
  CRM_CREATE_TASK: 'Tarefa no CRM',
  CRM_UPDATE_DEAL: 'Etapa do Funil',
  FOLLOWUP_EMAIL_DRAFT: 'Rascunho de Follow-up',
  NEXT_MEETING_TASK: 'Próxima Reunião',
};

const ACTION_STATUS_META: Record<
  ProposedActionStatus,
  { label: string; badgeClass: string }
> = {
  PROPOSED: {
    label: 'Pendente',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  },
  APPROVED: {
    label: 'Na fila',
    badgeClass: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  },
  EXECUTING: {
    label: 'Executando',
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  },
  EXECUTED: {
    label: 'Executada',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  },
  FAILED: {
    label: 'Falhou',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  },
  REJECTED: {
    label: 'Rejeitada',
    badgeClass: 'bg-slate-100 text-slate-600 ring-slate-300/60',
  },
  UNDONE: {
    label: 'Desfeita',
    badgeClass: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  },
};

function copyTextResilient(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}

function fallbackCopy(text: string): boolean {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let ok: boolean;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(textarea);
  return ok;
}

interface PostCallActionsPanelProps {
  meetingId: string;
}

export function PostCallActionsPanel({ meetingId }: PostCallActionsPanelProps) {
  const [actions, setActions] = useState<ProposedActionItem[]>([]);
  const [crmStatus, setCrmStatus] = useState<CrmConnectionStatusResponse | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [planLimitError, setPlanLimitError] = useState<PlanLimitError | null>(
    null,
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Seleção em lote
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Seletor de Deal no CRM
  const [dealQuery, setDealQuery] = useState('');
  const [deals, setDeals] = useState<CrmDealSummary[]>([]);
  const [selectedDeal, setSelectedDeal] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [isSearchingDeals, setIsSearchingDeals] = useState(false);

  // Edição inline de payload
  const [editingAction, setEditingAction] = useState<ProposedActionItem | null>(
    null,
  );
  const [editText, setEditText] = useState('');

  // Modal de Audit Log
  const [auditTarget, setAuditTarget] = useState<ProposedActionItem | null>(
    null,
  );
  const [auditLogs, setAuditLogs] = useState<ActionAuditLogEntry[]>([]);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);

  // Link 1-Toque
  const [approvalLinkUrl, setApprovalLinkUrl] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [actionsRes, crmRes] = await Promise.all([
        fetchActions({ meetingId }),
        fetchCrmConnection(),
      ]);
      setActions(actionsRes.items);
      setCrmStatus(crmRes);

      const pendingIds = actionsRes.items
        .filter((a) => a.status === 'PROPOSED')
        .map((a) => a.id);
      setSelectedIds(pendingIds);

      const firstWithDeal = actionsRes.items.find((a) => a.targetDealId);
      if (firstWithDeal?.targetDealId) {
        setSelectedDeal({
          id: firstWithDeal.targetDealId,
          title: firstWithDeal.targetDealTitle || firstWithDeal.targetDealId,
        });
      }

      if (crmRes.connected) {
        const initialDeals = await searchCrmDeals({ limit: 8 }).catch(() => []);
        setDeals(initialDeals);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar a fila de ações pós-call.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [meetingId]);

  useEffect(() => {
    let active = true;
    Promise.all([fetchActions({ meetingId }), fetchCrmConnection()])
      .then(async ([actionsRes, crmRes]) => {
        if (!active) return;
        setActions(actionsRes.items);
        setCrmStatus(crmRes);
        setSelectedIds(
          actionsRes.items
            .filter((a) => a.status === 'PROPOSED')
            .map((a) => a.id),
        );
        const firstWithDeal = actionsRes.items.find((a) => a.targetDealId);
        if (firstWithDeal?.targetDealId) {
          setSelectedDeal({
            id: firstWithDeal.targetDealId,
            title: firstWithDeal.targetDealTitle || firstWithDeal.targetDealId,
          });
        }
        if (crmRes.connected) {
          const initialDeals = await searchCrmDeals({ limit: 8 }).catch(
            () => [],
          );
          if (active) setDeals(initialDeals);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Não foi possível carregar a fila de ações pós-call.',
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [meetingId]);

  // Polling leve enquanto houver ações em APPROVED ou EXECUTING
  useEffect(() => {
    const hasInFlight = actions.some(
      (a) => a.status === 'APPROVED' || a.status === 'EXECUTING',
    );
    if (!hasInFlight) return;

    const timer = window.setInterval(() => {
      void fetchActions({ meetingId })
        .then((res) => setActions(res.items))
        .catch(() => undefined);
    }, 1500);

    return () => window.clearInterval(timer);
  }, [actions, meetingId]);

  const handleSearchDeals = async (q: string) => {
    setDealQuery(q);
    if (!crmStatus?.connected) return;
    setIsSearchingDeals(true);
    try {
      const found = await searchCrmDeals({ q: q.trim() || undefined, limit: 8 });
      setDeals(found);
    } catch {
      // ignora erro transitório na busca
    } finally {
      setIsSearchingDeals(false);
    }
  };

  const handleGenerate = async () => {
    setBusyId('generate');
    setError(null);
    try {
      const res = await generateMeetingActions(meetingId);
      setFeedback(
        res.created > 0
          ? `${res.created} ação(ões) sugerida(s) gerada(s) a partir da análise desta call.`
          : 'Todas as ações sugeridas já estão na fila.',
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao gerar ações pós-call.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveBatch = async (idsToApprove: string[]) => {
    if (idsToApprove.length === 0) return;
    setBusyId('approve');
    setError(null);
    setPlanLimitError(null);
    setFeedback(null);
    try {
      const res = await approveProposedActions({
        actionIds: idsToApprove,
        ...(selectedDeal
          ? {
              targetDealId: selectedDeal.id,
              targetDealTitle: selectedDeal.title,
            }
          : {}),
      });
      setFeedback(
        `${res.approvedCount} ação(ões) aprovada(s) e enviada(s) para execução segura.`,
      );
      await loadData();
    } catch (err) {
      if (err instanceof PlanLimitError) {
        setPlanLimitError(err);
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Não foi possível aprovar as ações.',
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (actionId: string) => {
    setBusyId(actionId);
    setError(null);
    try {
      await rejectProposedAction(actionId);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao rejeitar a ação.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRetry = async (actionId: string) => {
    setBusyId(actionId);
    setError(null);
    try {
      await retryProposedAction(actionId);
      setFeedback('Ação recolocada na fila para nova tentativa.');
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao reexecutar a ação.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleUndo = async (actionId: string) => {
    setBusyId(actionId);
    setError(null);
    setFeedback(null);
    try {
      await undoProposedAction(actionId);
      setFeedback('Ação desfeita com sucesso (rollback registrado em auditoria).');
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível desfazer esta ação.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenAudit = async (action: ProposedActionItem) => {
    setAuditTarget(action);
    setAuditLogs([]);
    setIsLoadingAudit(true);
    try {
      const logs = await fetchActionAuditLog(action.id);
      setAuditLogs(logs);
    } catch {
      setAuditLogs([]);
    } finally {
      setIsLoadingAudit(false);
    }
  };

  const handleStartEdit = (action: ProposedActionItem) => {
    setEditingAction(action);
    const p = action.payload ?? {};
    const primary =
      typeof p.content === 'string'
        ? p.content
        : typeof p.subject === 'string'
          ? p.subject
          : typeof p.body === 'string'
            ? p.body
            : action.title;
    setEditText(primary);
  };

  const handleSaveEdit = async () => {
    if (!editingAction) return;
    setBusyId(editingAction.id);
    try {
      const nextPayload = { ...(editingAction.payload ?? {}) };
      if (editingAction.type === 'CRM_CREATE_NOTE') {
        nextPayload.content = editText;
      } else if (
        editingAction.type === 'CRM_CREATE_TASK' ||
        editingAction.type === 'NEXT_MEETING_TASK'
      ) {
        nextPayload.subject = editText;
      } else if (editingAction.type === 'FOLLOWUP_EMAIL_DRAFT') {
        nextPayload.body = editText;
      }
      await updateProposedAction(editingAction.id, { payload: nextPayload });
      setEditingAction(null);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao salvar edição.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleGenerateApprovalLink = async () => {
    setBusyId('approval-link');
    setError(null);
    try {
      const created = await createActionApprovalLink(meetingId);
      const localUrl = `${window.location.origin}/approve/${created.token}`;
      setApprovalLinkUrl(localUrl);
      const copied = await copyTextResilient(localUrl);
      setLinkCopied(copied);
      setFeedback(
        'Link 1-toque (válido por 24h) gerado e copiado para a área de transferência!',
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar o link 1-toque.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const pendingActions = actions.filter(
    (a) => a.status === 'PROPOSED' || a.status === 'FAILED',
  );

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <ClipboardList
              className="h-5 w-5 text-indigo-600"
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold tracking-tight text-slate-950">
              Fila de Ações Pós-Call (CRM &amp; Follow-up)
            </h2>
            {crmStatus?.connection?.dryRun && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20">
                <FlaskConical className="h-3 w-3" aria-hidden="true" />
                Modo Simulação (Dry-Run)
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Nada é gravado no CRM sem sua aprovação explícita. Ações de CRM
            suportam Undo reversível e log completo de auditoria.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyId !== null}
            onClick={() => void handleGenerateApprovalLink()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-60"
          >
            {busyId === 'approval-link' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Smartphone className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
            )}
            Gerar link 1-toque (Celular)
          </button>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={isLoading}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Atualizar
          </button>
        </div>
      </div>

      {approvalLinkUrl && (
        <div className="mt-4 flex flex-col gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-indigo-950">
              Link de Aprovação 1-Toque pronto (válido por 24h)
            </p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-indigo-800">
              {approvalLinkUrl}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void copyTextResilient(approvalLinkUrl).then((ok) =>
                  setLinkCopied(ok),
                );
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-50"
            >
              {linkCopied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {linkCopied ? 'Copiado' : 'Copiar'}
            </button>
            <a
              href={approvalLinkUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Abrir
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </div>
      )}

      {planLimitError && (
        <div className="mt-4">
          <PlanLimitBanner error={planLimitError} />
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Barra de Seleção de Deal no CRM */}
      <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
        {!crmStatus?.connected ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-600">
              Nenhum CRM conectado ainda. Ative o Pipedrive ou o CRM Demo /
              Sandbox em Integrações para sincronizar notas e tarefas.
            </p>
            <Link
              to="/integrations"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Conectar CRM
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-800">
                Negócio (Deal) alvo no CRM ({crmStatus.connection?.provider})
              </label>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={dealQuery}
                    onChange={(e) => void handleSearchDeals(e.target.value)}
                    placeholder="Buscar negócio por nome ou empresa..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400"
                  />
                </div>
                <select
                  aria-label="Selecionar negócio no CRM"
                  value={selectedDeal?.id ?? ''}
                  onChange={(e) => {
                    const found = deals.find((d) => d.id === e.target.value);
                    if (found) {
                      setSelectedDeal({ id: found.id, title: found.title });
                    } else {
                      setSelectedDeal(null);
                    }
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 sm:min-w-[260px]"
                >
                  <option value="">
                    {isSearchingDeals
                      ? 'Buscando negócios...'
                      : 'Selecione um Negócio (Deal)...'}
                  </option>
                  {deals.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                      {d.stageName ? ` (${d.stageName})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {pendingActions.length > 0 && (
              <button
                type="button"
                disabled={selectedIds.length === 0 || busyId !== null}
                onClick={() => void handleApproveBatch(selectedIds)}
                className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busyId === 'approve' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Aprovar selecionadas ({selectedIds.length})
              </button>
            )}
          </div>
        )}
      </div>

      {/* Lista de Ações */}
      {isLoading ? (
        <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Carregando fila de ações pós-call...
        </div>
      ) : actions.length === 0 ? (
        <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-slate-900">
              Nenhuma ação proposta ainda para esta reunião.
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Gere automaticamente a nota executiva do CRM, tarefas do Mutual
              Action Plan e rascunho de follow-up.
            </p>
          </div>
          <button
            type="button"
            disabled={busyId !== null}
            onClick={() => void handleGenerate()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Gerar ações sugeridas
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {actions.map((action) => {
            const statusMeta = ACTION_STATUS_META[action.status];
            const isSelectable =
              action.status === 'PROPOSED' || action.status === 'FAILED';
            const isSelected = selectedIds.includes(action.id);
            const payloadPreview =
              typeof action.payload?.content === 'string'
                ? action.payload.content
                : typeof action.payload?.subject === 'string'
                  ? action.payload.subject
                  : typeof action.payload?.body === 'string'
                    ? action.payload.body
                    : null;

            return (
              <div
                key={action.id}
                className="rounded-xl border border-slate-200/80 bg-white p-3.5 transition hover:border-slate-300"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    {isSelectable && (
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(action.id)}
                        aria-label={`Selecionar ${action.title}`}
                        className="mt-1 h-4 w-4 cursor-pointer rounded border-slate-300 text-slate-950"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700">
                          {ACTION_TYPE_LABELS[action.type]}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                        {action.executedInDryRun && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20">
                            Simulação (Dry-Run)
                          </span>
                        )}
                        {!action.isReversible && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-medium text-slate-500">
                            Irreversível
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-sm font-semibold text-slate-950">
                        {action.title}
                      </p>

                      {action.rationale && (
                        <p className="mt-0.5 text-xs text-slate-600">
                          {action.rationale}
                        </p>
                      )}

                      {payloadPreview && (
                        <p className="mt-1.5 line-clamp-2 rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-600">
                          {payloadPreview}
                        </p>
                      )}

                      {action.targetDealTitle && (
                        <p className="mt-1 text-[11px] text-slate-500">
                          Deal:{' '}
                          <span className="font-medium text-slate-700">
                            {action.targetDealTitle}
                          </span>
                          {action.externalResourceId && (
                            <span className="ml-2 font-mono text-slate-400">
                              ID: {action.externalResourceId}
                            </span>
                          )}
                        </p>
                      )}

                      {action.lastError && (
                        <p className="mt-1 text-xs font-medium text-rose-700">
                          Erro: {action.lastError}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Ações por item */}
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {isSelectable && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(action)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          Editar
                        </button>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() => void handleApproveBatch([action.id])}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Aprovar
                        </button>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() => void handleReject(action.id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <XCircle className="h-3 w-3" aria-hidden="true" />
                          Rejeitar
                        </button>
                      </>
                    )}

                    {action.status === 'FAILED' && (
                      <button
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => void handleRetry(action.id)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        Tentar novamente
                      </button>
                    )}

                    {action.status === 'EXECUTED' && action.isReversible && (
                      <button
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => void handleUndo(action.id)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-50"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        Desfazer (Undo)
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleOpenAudit(action)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      <History className="h-3 w-3" aria-hidden="true" />
                      Audit Log
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Edição */}
      {editingAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-950">
                Editar conteúdo da ação
              </h3>
              <button
                type="button"
                onClick={() => setEditingAction(null)}
                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">{editingAction.title}</p>
            <textarea
              rows={6}
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              className="mt-3 w-full rounded-xl border border-slate-200 p-3 font-mono text-xs text-slate-900"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingAction(null)}
                className="cursor-pointer rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => void handleSaveEdit()}
                className="cursor-pointer rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Salvar alteração
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Audit Log */}
      {auditTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-950">
                  Histórico de Auditoria
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {auditTarget.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuditTarget(null)}
                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-80 space-y-2 overflow-y-auto">
              {isLoadingAudit ? (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Carregando eventos...
                </div>
              ) : auditLogs.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Nenhum evento registrado.
                </p>
              ) : (
                auditLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-900">
                        {entry.fromStatus ?? 'INIT'} → {entry.toStatus}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {new Date(entry.createdAt).toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">
                      Ator: <span className="font-semibold">{entry.actorType}</span>
                      {entry.actorIp ? ` · IP ${entry.actorIp}` : ''}
                    </p>
                    {entry.details && (
                      <pre className="mt-1.5 overflow-x-auto rounded-lg bg-white p-2 font-mono text-[10.5px] text-slate-600">
                        {JSON.stringify(entry.details, null, 2)}
                      </pre>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
