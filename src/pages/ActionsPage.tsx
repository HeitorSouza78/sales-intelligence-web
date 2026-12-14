import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FlaskConical,
  History,
  Loader2,
  RefreshCw,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { PlanLimitBanner } from '../components/PlanLimitBanner';
import {
  type ActionAuditLogEntry,
  type ActionsListResponse,
  approveProposedActions,
  type CrmConnectionStatusResponse,
  type CrmDealSummary,
  fetchActionAuditLog,
  fetchActions,
  fetchCrmConnection,
  PlanLimitError,
  type ProposedActionItem,
  type ProposedActionStatus,
  type ProposedActionType,
  rejectProposedAction,
  retryProposedAction,
  searchCrmDeals,
  undoProposedAction,
} from '../services/api';

const ACTION_TYPE_LABELS: Record<ProposedActionType, string> = {
  CRM_CREATE_NOTE: 'Nota no CRM',
  CRM_CREATE_TASK: 'Tarefa no CRM',
  CRM_UPDATE_DEAL: 'Etapa do Funil',
  FOLLOWUP_EMAIL_DRAFT: 'Rascunho de Follow-up',
  NEXT_MEETING_TASK: 'Próxima Reunião',
};

const STATUS_TABS: Array<{ value: '' | ProposedActionStatus; label: string }> = [
  { value: '', label: 'Todas' },
  { value: 'PROPOSED', label: 'Pendentes' },
  { value: 'APPROVED', label: 'Na fila' },
  { value: 'EXECUTED', label: 'Executadas' },
  { value: 'FAILED', label: 'Falhas' },
  { value: 'UNDONE', label: 'Desfeitas' },
  { value: 'REJECTED', label: 'Rejeitadas' },
];

const STATUS_BADGE: Record<
  ProposedActionStatus,
  { label: string; cls: string }
> = {
  PROPOSED: {
    label: 'Pendente',
    cls: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  },
  APPROVED: {
    label: 'Na fila',
    cls: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  },
  EXECUTING: {
    label: 'Executando',
    cls: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  },
  EXECUTED: {
    label: 'Executada',
    cls: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  },
  FAILED: {
    label: 'Falhou',
    cls: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  },
  REJECTED: {
    label: 'Rejeitada',
    cls: 'bg-slate-100 text-slate-600 ring-slate-300/60',
  },
  UNDONE: {
    label: 'Desfeita',
    cls: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  },
};

export function ActionsPage() {
  const [statusFilter, setStatusFilter] = useState<'' | ProposedActionStatus>(
    '',
  );
  const [data, setData] = useState<ActionsListResponse | null>(null);
  const [crmStatus, setCrmStatus] = useState<CrmConnectionStatusResponse | null>(
    null,
  );
  const [deals, setDeals] = useState<CrmDealSummary[]>([]);
  const [selectedDealByAction, setSelectedDealByAction] = useState<
    Record<string, { id: string; title: string }>
  >({});

  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planLimitError, setPlanLimitError] = useState<PlanLimitError | null>(
    null,
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  const [auditTarget, setAuditTarget] = useState<ProposedActionItem | null>(
    null,
  );
  const [auditLogs, setAuditLogs] = useState<ActionAuditLogEntry[]>([]);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [actionsRes, crmRes] = await Promise.all([
        fetchActions({
          status: statusFilter || undefined,
          limit: 60,
        }),
        fetchCrmConnection(),
      ]);
      setData(actionsRes);
      setCrmStatus(crmRes);
      if (crmRes.connected) {
        const list = await searchCrmDeals({ limit: 10 }).catch(() => []);
        setDeals(list);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar a central de ações.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchActions({
        status: statusFilter || undefined,
        limit: 60,
      }),
      fetchCrmConnection(),
    ])
      .then(async ([actionsRes, crmRes]) => {
        if (!active) return;
        setData(actionsRes);
        setCrmStatus(crmRes);
        if (crmRes.connected) {
          const list = await searchCrmDeals({ limit: 10 }).catch(() => []);
          if (active) setDeals(list);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Não foi possível carregar a central de ações.',
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  const handleApprove = async (action: ProposedActionItem) => {
    setBusyId(action.id);
    setError(null);
    setPlanLimitError(null);
    setFeedback(null);
    try {
      const picked = selectedDealByAction[action.id];
      await approveProposedActions({
        actionIds: [action.id],
        ...(picked
          ? { targetDealId: picked.id, targetDealTitle: picked.title }
          : {}),
      });
      setFeedback('Ação aprovada e enviada para execução segura.');
      await loadData();
    } catch (err) {
      if (err instanceof PlanLimitError) {
        setPlanLimitError(err);
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Não foi possível aprovar esta ação.',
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
      setError(err instanceof Error ? err.message : 'Erro ao rejeitar ação.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRetry = async (actionId: string) => {
    setBusyId(actionId);
    setError(null);
    try {
      await retryProposedAction(actionId);
      setFeedback('Ação recolocada na fila.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao reexecutar ação.');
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
      setFeedback('Rollback concluído e registrado no Audit Log.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao desfazer ação.');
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

  const summary = data?.summary ?? {
    proposedCount: 0,
    approvedCount: 0,
    executedCount: 0,
    failedCount: 0,
    undoneCount: 0,
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Ações &amp; CRM
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Revise, aprove em lote ou desfaça (Undo) as ações sugeridas pela IA
            a partir das suas reuniões concluídas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/integrations"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            Configurar CRM
          </Link>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={isLoading}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Atualizar
          </button>
        </div>
      </header>

      {/* Mini KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: 'Pendentes', value: summary.proposedCount, accent: 'text-indigo-700' },
          { label: 'Na fila', value: summary.approvedCount, accent: 'text-sky-700' },
          { label: 'Executadas', value: summary.executedCount, accent: 'text-emerald-700' },
          { label: 'Falhas', value: summary.failedCount, accent: 'text-rose-700' },
          { label: 'Desfeitas', value: summary.undoneCount, accent: 'text-violet-700' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
          >
            <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
            <p className={`mt-1 font-mono text-2xl font-bold ${kpi.accent}`}>
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {planLimitError && <PlanLimitBanner error={planLimitError} />}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Filtros de status */}
      <div className="flex flex-wrap gap-1.5">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.label}
            type="button"
            onClick={() => setStatusFilter(tab.value)}
            className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              statusFilter === tab.value
                ? 'bg-slate-950 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Lista */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
        {isLoading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando ações...
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="py-10 text-center">
            <ClipboardList
              className="mx-auto h-9 w-9 text-slate-300"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-semibold text-slate-800">
              Nenhuma ação encontrada neste filtro.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Assim que uma reunião for concluída, as propostas de notas,
              tarefas e atualizações de funil aparecerão aqui.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {data.items.map((action) => {
              const badge = STATUS_BADGE[action.status];
              const isCrm = action.type !== 'FOLLOWUP_EMAIL_DRAFT';
              const picked = selectedDealByAction[action.id];

              return (
                <div
                  key={action.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700 ring-1 ring-slate-200">
                          {ACTION_TYPE_LABELS[action.type]}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        {action.executedInDryRun && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20">
                            <FlaskConical className="h-3 w-3" />
                            Dry-Run
                          </span>
                        )}
                        {action.meeting && (
                          <Link
                            to={`/meetings/${action.meeting.id}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:underline"
                          >
                            {action.meeting.title}
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                      </div>

                      <p className="mt-1.5 text-sm font-semibold text-slate-950">
                        {action.title}
                      </p>
                      {action.rationale && (
                        <p className="mt-0.5 text-xs text-slate-600">
                          {action.rationale}
                        </p>
                      )}
                      {action.targetDealTitle && (
                        <p className="mt-1 text-xs text-slate-500">
                          Deal:{' '}
                          <span className="font-medium text-slate-700">
                            {action.targetDealTitle}
                          </span>
                        </p>
                      )}
                      {action.lastError && (
                        <p className="mt-1 text-xs font-medium text-rose-700">
                          Erro: {action.lastError}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(action.status === 'PROPOSED' ||
                        action.status === 'FAILED') &&
                        isCrm &&
                        crmStatus?.connected &&
                        !action.targetDealId && (
                          <select
                            aria-label="Selecionar negócio"
                            value={picked?.id ?? ''}
                            onChange={(e) => {
                              const found = deals.find(
                                (d) => d.id === e.target.value,
                              );
                              if (found) {
                                setSelectedDealByAction((prev) => ({
                                  ...prev,
                                  [action.id]: {
                                    id: found.id,
                                    title: found.title,
                                  },
                                }));
                              }
                            }}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                          >
                            <option value="">Selecionar Deal...</option>
                            {deals.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.title}
                              </option>
                            ))}
                          </select>
                        )}

                      {(action.status === 'PROPOSED' ||
                        action.status === 'FAILED') && (
                        <>
                          <button
                            type="button"
                            disabled={busyId !== null}
                            onClick={() => void handleApprove(action)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Aprovar
                          </button>
                          <button
                            type="button"
                            disabled={busyId !== null}
                            onClick={() => void handleReject(action.id)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <XCircle className="h-3.5 w-3.5" />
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
                          <RefreshCw className="h-3.5 w-3.5" />
                          Tentar novamente
                        </button>
                      )}

                      {action.status === 'EXECUTED' && action.isReversible && (
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() => void handleUndo(action.id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Desfazer (Undo)
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleOpenAudit(action)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        <History className="h-3.5 w-3.5" />
                        Audit
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Audit Log */}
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
                <p className="text-xs text-slate-500">Sem registros.</p>
              ) : (
                auditLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-slate-900">
                        {entry.fromStatus ?? 'INIT'} → {entry.toStatus}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {new Date(entry.createdAt).toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">
                      Ator: <span className="font-semibold">{entry.actorType}</span>
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
