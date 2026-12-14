import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  FlaskConical,
  Loader2,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import {
  type CrmDealSummary,
  fetchPublicApprovalLink,
  type ProposedActionType,
  type PublicApprovalLinkContext,
  searchDealsByApprovalToken,
  submitPublicApprovalLink,
} from '../services/api';

const TYPE_LABELS: Record<ProposedActionType, string> = {
  CRM_CREATE_NOTE: 'Nota no CRM',
  CRM_CREATE_TASK: 'Tarefa no CRM',
  CRM_UPDATE_DEAL: 'Etapa do Funil',
  FOLLOWUP_EMAIL_DRAFT: 'Follow-up',
  NEXT_MEETING_TASK: 'Próxima Reunião',
};

export function ActionApprovalPage() {
  const { token } = useParams<{ token: string }>();
  const [ctx, setCtx] = useState<PublicApprovalLinkContext | null>(null);
  const [deals, setDeals] = useState<CrmDealSummary[]>([]);
  const [dealQuery, setDealQuery] = useState('');
  const [selectedDeal, setSelectedDeal] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadContext = useCallback(async () => {
    if (!token) {
      setError('Link de aprovação inválido.');
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchPublicApprovalLink(token);
      setCtx(data);
      const pending = data.actions.filter(
        (a) => a.status === 'PROPOSED' || a.status === 'FAILED',
      );
      setSelectedIds(pending.map((a) => a.id));

      const firstWithDeal = data.actions.find((a) => a.targetDealId);
      if (firstWithDeal?.targetDealId) {
        setSelectedDeal({
          id: firstWithDeal.targetDealId,
          title: firstWithDeal.targetDealTitle || firstWithDeal.targetDealId,
        });
      }

      if (data.crmConnected) {
        const list = await searchDealsByApprovalToken(token).catch(() => []);
        setDeals(list);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Este link de aprovação é inválido ou expirou.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetchPublicApprovalLink(token)
      .then(async (data) => {
        if (!active) return;
        setCtx(data);
        const pending = data.actions.filter(
          (a) => a.status === 'PROPOSED' || a.status === 'FAILED',
        );
        setSelectedIds(pending.map((a) => a.id));
        const firstWithDeal = data.actions.find((a) => a.targetDealId);
        if (firstWithDeal?.targetDealId) {
          setSelectedDeal({
            id: firstWithDeal.targetDealId,
            title: firstWithDeal.targetDealTitle || firstWithDeal.targetDealId,
          });
        }
        if (data.crmConnected) {
          const list = await searchDealsByApprovalToken(token).catch(() => []);
          if (active) setDeals(list);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Este link de aprovação é inválido ou expirou.',
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleDealSearch = async (q: string) => {
    setDealQuery(q);
    if (!token || !ctx?.crmConnected) return;
    const found = await searchDealsByApprovalToken(token, q.trim()).catch(
      () => [],
    );
    setDeals(found);
  };

  const toggleAction = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = async () => {
    if (!token || !ctx) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const pendingIds = ctx.actions
        .filter((a) => a.status === 'PROPOSED' || a.status === 'FAILED')
        .map((a) => a.id);
      const rejectIds = pendingIds.filter((id) => !selectedIds.includes(id));

      const res = await submitPublicApprovalLink(token, {
        approveActionIds: selectedIds,
        rejectActionIds: rejectIds,
        ...(selectedDeal
          ? { targetDealId: selectedDeal.id, targetDealTitle: selectedDeal.title }
          : {}),
      });
      setSuccessMessage(
        `${res.approvedCount} ação(ões) aprovada(s) em 1 toque e enviada(s) para sincronização segura!`,
      );
      await loadContext();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir a aprovação.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const pendingActions =
    ctx?.actions.filter(
      (a) => a.status === 'PROPOSED' || a.status === 'FAILED',
    ) ?? [];

  return (
    <div className="min-h-screen bg-[#f4f5f7] px-4 py-6 pb-28 text-slate-900">
      <div className="mx-auto max-w-lg space-y-4">
        <div className="flex items-center justify-between">
          <BrandLogo theme="light" size="sm" />
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Aprovação 1-Toque
          </span>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin" />
            Carregando ações pós-call...
          </div>
        ) : error && !ctx ? (
          <div className="rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs">
            <AlertCircle
              className="mx-auto h-10 w-10 text-rose-500"
              aria-hidden="true"
            />
            <h1 className="mt-3 text-lg font-bold text-slate-950">
              Link indisponível
            </h1>
            <p className="mt-1 text-sm text-slate-600">{error}</p>
          </div>
        ) : ctx ? (
          <>
            {/* Resumo da Reunião */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] text-slate-600">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  Expira em{' '}
                  {new Date(ctx.expiresAt).toLocaleString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                {ctx.crmDryRun && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-600/20">
                    <FlaskConical className="h-3 w-3" />
                    Dry-Run
                  </span>
                )}
              </div>

              <h1 className="mt-2.5 text-lg font-bold text-slate-950">
                {ctx.meeting.title}
              </h1>

              {ctx.meeting.summary && (
                <p className="mt-2 line-clamp-4 text-xs leading-relaxed text-slate-600">
                  {ctx.meeting.summary}
                </p>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {successMessage && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* Seletor de Deal */}
            {ctx.crmConnected && pendingActions.length > 0 && (
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                <label className="block text-xs font-semibold text-slate-900">
                  Negócio (Deal) no {ctx.crmProvider}
                </label>
                <div className="relative mt-2">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={dealQuery}
                    onChange={(e) => void handleDealSearch(e.target.value)}
                    placeholder="Filtrar negócios..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-8 text-xs text-slate-900"
                  />
                </div>
                <select
                  aria-label="Negócio no CRM"
                  value={selectedDeal?.id ?? ''}
                  onChange={(e) => {
                    const found = deals.find((d) => d.id === e.target.value);
                    setSelectedDeal(
                      found ? { id: found.id, title: found.title } : null,
                    );
                  }}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900"
                >
                  <option value="">Selecione um Negócio (Deal)...</option>
                  {deals.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Cards das Ações */}
            <div className="space-y-2.5">
              {ctx.actions.map((action) => {
                const isPending =
                  action.status === 'PROPOSED' || action.status === 'FAILED';
                const checked = selectedIds.includes(action.id);
                return (
                  <label
                    key={action.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border bg-white p-4 shadow-xs transition ${
                      checked && isPending
                        ? 'border-indigo-400 ring-1 ring-indigo-400/30'
                        : 'border-slate-200/80'
                    }`}
                  >
                    {isPending ? (
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAction(action.id)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-slate-950"
                      />
                    ) : (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700">
                          {TYPE_LABELS[action.type]}
                        </span>
                        <span className="font-mono text-[10.5px] text-slate-500">
                          {action.status}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-slate-950">
                        {action.title}
                      </p>
                      {action.rationale && (
                        <p className="mt-0.5 text-xs text-slate-600">
                          {action.rationale}
                        </p>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          </>
        ) : null}
      </div>

      {/* Botão fixo inferior */}
      {ctx && pendingActions.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/95 p-4 backdrop-blur-sm">
          <div className="mx-auto max-w-lg">
            <button
              type="button"
              disabled={isSubmitting || selectedIds.length === 0}
              onClick={() => void handleSubmit()}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-slate-950 px-5 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" aria-hidden="true" />
              )}
              Aprovar em 1 toque ({selectedIds.length})
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
