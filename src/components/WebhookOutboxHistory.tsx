import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import {
  fetchWebhookDeliveries,
  type OutboxDeliveryListItem,
  type OutboxDeliverySummary,
  retryWebhookDelivery,
  type WebhookDeliveryStatus,
  type WebhookEndpointItem,
} from '../services/api';
import { formatPtBrDateTime } from '../utils/meetingLabels';

const STATUS_BADGE_META: Record<
  WebhookDeliveryStatus,
  { label: string; badgeClass: string }
> = {
  DELIVERED: {
    label: 'Entregue',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  },
  PENDING: {
    label: 'Na fila',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  },
  PROCESSING: {
    label: 'Enviando',
    badgeClass: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  },
  RETRYING: {
    label: 'Retentando',
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  },
  DEAD_LETTER: {
    label: 'Falha definitiva',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  },
};

export function WebhookOutboxHistory({
  webhooks,
}: {
  webhooks: WebhookEndpointItem[];
}) {
  const [items, setItems] = useState<OutboxDeliveryListItem[]>([]);
  const [summary, setSummary] = useState<OutboxDeliverySummary>({
    deliveredLast24h: 0,
    pendingOrRetrying: 0,
    deadLetter: 0,
  });
  const [endpointFilter, setEndpointFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [retryingIds, setRetryingIds] = useState<Record<string, boolean>>({});

  const loadDeliveries = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!opts?.silent) setIsRefreshing(true);
      try {
        const res = await fetchWebhookDeliveries({
          ...(endpointFilter ? { endpointId: endpointFilter } : {}),
          ...(statusFilter
            ? { status: statusFilter as WebhookDeliveryStatus }
            : {}),
          limit: 25,
        });
        setItems(res.items);
        setSummary(res.summary);
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Não foi possível carregar o histórico de entregas.',
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [endpointFilter, statusFilter],
  );

  useEffect(() => {
    let active = true;
    fetchWebhookDeliveries({
      ...(endpointFilter ? { endpointId: endpointFilter } : {}),
      ...(statusFilter
        ? { status: statusFilter as WebhookDeliveryStatus }
        : {}),
      limit: 25,
    })
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setSummary(res.summary);
        setError(null);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [endpointFilter, statusFilter]);

  const handleRetry = async (deliveryId: string) => {
    setRetryingIds((prev) => ({ ...prev, [deliveryId]: true }));
    setError(null);
    setNotice(null);
    try {
      await retryWebhookDelivery(deliveryId);
      setNotice(
        'Entrega reenfileirada no Outbox. O worker disparará em instantes.',
      );
      await loadDeliveries({ silent: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível reenviar esta entrega.',
      );
    } finally {
      setRetryingIds((prev) => ({ ...prev, [deliveryId]: false }));
    }
  };

  return (
    <section
      aria-label="Histórico de Entregas (Outbox)"
      className="space-y-4 border-t border-slate-200/80 pt-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-950">
            Histórico de Entregas (Outbox)
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Fila transacional durável no PostgreSQL com backoff exponencial,
            Dead-Letter e reenvio manual em 1 clique.
          </p>
        </div>

        <button
          type="button"
          disabled={isRefreshing}
          onClick={() => void loadDeliveries()}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Atualizar
        </button>
      </div>

      {/* 3 Mini-KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-xs">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Entregues (24h)
            </p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700">
              {isLoading ? '—' : summary.deliveredLast24h}
            </p>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-xs">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Na fila / Retentativa
            </p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-700">
              {isLoading ? '—' : summary.pendingOrRetrying}
            </p>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <Clock className="h-4 w-4" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-xs">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Falhas definitivas (Dead-Letter)
            </p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-rose-700">
              {isLoading ? '—' : summary.deadLetter}
            </p>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
            <XCircle className="h-4 w-4" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Filtrar entregas por endpoint"
          value={endpointFilter}
          onChange={(e) => {
            setIsLoading(true);
            setEndpointFilter(e.target.value);
          }}
          className="h-9 rounded-xl border border-slate-200/90 bg-white px-3 text-xs font-medium text-slate-700 shadow-xs focus:border-indigo-500 focus:outline-none"
        >
          <option value="">Todos os endpoints</option>
          {webhooks.map((wh) => (
            <option key={wh.id} value={wh.id}>
              {wh.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar entregas por status"
          value={statusFilter}
          onChange={(e) => {
            setIsLoading(true);
            setStatusFilter(e.target.value);
          }}
          className="h-9 rounded-xl border border-slate-200/90 bg-white px-3 text-xs font-medium text-slate-700 shadow-xs focus:border-indigo-500 focus:outline-none"
        >
          <option value="">Todos os status</option>
          <option value="DELIVERED">Entregue</option>
          <option value="PENDING">Na fila</option>
          <option value="RETRYING">Retentando</option>
          <option value="DEAD_LETTER">Falha definitiva</option>
        </select>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          {notice}
        </div>
      )}

      {/* Tabela de Entregas */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        {isLoading ? (
          <div className="space-y-2.5 p-5">
            <div className="h-12 w-full animate-pulse rounded-xl bg-slate-100" />
            <div className="h-12 w-full animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : items.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <Send
              className="mx-auto h-7 w-7 text-slate-300"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-medium text-slate-700">
              Nenhuma entrega registrada com os filtros atuais
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Os envios de reuniões concluídas e testes de conexão aparecerão
              aqui com status e tentativas em tempo real.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Evento / Reunião</th>
                  <th className="px-4 py-3">Destino</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Tentativas</th>
                  <th className="px-4 py-3">HTTP</th>
                  <th className="px-4 py-3">Horário</th>
                  <th className="px-5 py-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const statusMeta = STATUS_BADGE_META[item.status];
                  const canRetry =
                    item.status === 'DEAD_LETTER' || item.status === 'RETRYING';
                  const isRetrying = Boolean(retryingIds[item.id]);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 align-top">
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700">
                          {item.eventType}
                        </span>
                        {item.meeting ? (
                          <Link
                            to={`/meetings/${item.meeting.id}`}
                            className="mt-1 flex items-center gap-1 font-medium text-indigo-700 hover:underline"
                          >
                            <span className="max-w-[180px] truncate">
                              {item.meeting.title}
                            </span>
                            <ExternalLink
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                          </Link>
                        ) : (
                          <p className="mt-1 text-[11px] text-slate-400">
                            Teste manual
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-semibold text-slate-900">
                          {item.endpoint.name}
                        </p>
                        <p className="mt-0.5 max-w-[220px] truncate font-mono text-[11px] text-slate-500">
                          {item.endpoint.url}
                        </p>
                        {item.lastError && (
                          <p
                            title={item.lastError}
                            className="mt-1 max-w-[240px] truncate text-[11px] text-rose-700"
                          >
                            {item.lastError}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-top font-mono text-xs font-semibold tabular-nums text-slate-700">
                        {item.attemptCount}/{item.maxAttempts}
                      </td>
                      <td className="px-4 py-3.5 align-top font-mono text-xs font-semibold tabular-nums">
                        {item.lastHttpStatus !== null ? (
                          <span
                            className={
                              item.lastHttpStatus >= 200 &&
                              item.lastHttpStatus < 300
                                ? 'text-emerald-700'
                                : 'text-rose-700'
                            }
                          >
                            {item.lastHttpStatus}
                          </span>
                        ) : item.status === 'PENDING' ||
                          item.status === 'PROCESSING' ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <span className="text-rose-700">ERR</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top font-mono text-[11px] text-slate-500">
                        {item.deliveredAt ? (
                          <span>{formatPtBrDateTime(item.deliveredAt)}</span>
                        ) : item.status === 'RETRYING' ? (
                          <span className="text-amber-700">
                            Próx.: {formatPtBrDateTime(item.nextAttemptAt)}
                          </span>
                        ) : (
                          <span>{formatPtBrDateTime(item.createdAt)}</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right align-top">
                        {canRetry ? (
                          <button
                            type="button"
                            disabled={isRetrying}
                            onClick={() => void handleRetry(item.id)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                          >
                            <RotateCcw
                              className={`h-3 w-3 ${isRetrying ? 'animate-spin' : ''}`}
                              aria-hidden="true"
                            />
                            {isRetrying ? 'Reenviando...' : 'Reenviar'}
                          </button>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
