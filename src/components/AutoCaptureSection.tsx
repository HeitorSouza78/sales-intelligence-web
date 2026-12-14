import { type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Bot,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Link2,
  Radio,
  RefreshCw,
  Unplug,
} from 'lucide-react';
import {
  type AutoJoinMode,
  type CalendarEventPreview,
  type CalendarStatusResponse,
  disconnectCalendar,
  dispatchMeetingBot,
  fetchCalendarAuthUrl,
  fetchCalendarStatus,
  fetchPlaybooks,
  type PlaybookItem,
  syncCalendar,
  updateCalendarPreferences,
} from '../services/api';
import { formatPtBrDateTime } from '../utils/meetingLabels';

const AUTO_JOIN_OPTIONS: Array<{ value: AutoJoinMode; label: string }> = [
  {
    value: 'EXTERNAL_ONLY',
    label: 'Apenas reuniões com clientes externos',
  },
  {
    value: 'ALL_WITH_LINK',
    label: 'Todas as reuniões com link',
  },
  {
    value: 'MANUAL',
    label: 'Manual — eu escolho na lista',
  },
];

function platformLabel(platform: string): string {
  switch (platform) {
    case 'BOT_MEET':
      return 'Google Meet';
    case 'BOT_ZOOM':
      return 'Zoom';
    case 'BOT_TEAMS':
      return 'Microsoft Teams';
    default:
      return platform;
  }
}

export function AutoCaptureSection() {
  const navigate = useNavigate();

  const [status, setStatus] = useState<CalendarStatusResponse | null>(null);
  const [playbooks, setPlaybooks] = useState<PlaybookItem[]>([]);
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [calendarNotice, setCalendarNotice] = useState<string | null>(null);

  const [isConnecting, setIsConnecting] = useState(false);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [syncedEvents, setSyncedEvents] = useState<CalendarEventPreview[]>([]);
  const [dispatchingEventId, setDispatchingEventId] = useState<string | null>(
    null,
  );

  // Bot instantâneo
  const [instantUrl, setInstantUrl] = useState('');
  const [instantTitle, setInstantTitle] = useState('');
  const [instantPlaybookId, setInstantPlaybookId] = useState('');
  const [instantConsent, setInstantConsent] = useState(false);
  const [isDispatchingInstant, setIsDispatchingInstant] = useState(false);
  const [instantError, setInstantError] = useState<string | null>(null);
  const [instantSuccess, setInstantSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchCalendarStatus().catch(() => null),
      fetchPlaybooks().catch(() => [] as PlaybookItem[]),
    ])
      .then(([calStatus, pbList]) => {
        if (!active) return;
        setStatus(calStatus);
        setPlaybooks(pbList);
        const defaultPb = pbList.find((p) => p.isDefault);
        if (defaultPb) {
          setInstantPlaybookId(defaultPb.id);
        }
      })
      .finally(() => {
        if (active) setIsLoadingStatus(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleConnectCalendar = async () => {
    setIsConnecting(true);
    setCalendarError(null);
    setCalendarNotice(null);
    try {
      const { authUrl } = await fetchCalendarAuthUrl();
      window.location.href = authUrl;
    } catch (err) {
      setCalendarError(
        err instanceof Error
          ? err.message
          : 'Não foi possível conectar ao Google Calendar.',
      );
      setIsConnecting(false);
    }
  };

  const handleUpdatePrefs = async (next: {
    autoJoinMode?: AutoJoinMode;
    defaultPlaybookId?: string | null;
  }) => {
    setIsSavingPrefs(true);
    setCalendarError(null);
    setCalendarNotice(null);
    try {
      const updated = await updateCalendarPreferences(next);
      setStatus(updated);
      setCalendarNotice('Preferências da agenda salvas com sucesso.');
    } catch (err) {
      setCalendarError(
        err instanceof Error
          ? err.message
          : 'Não foi possível atualizar as preferências.',
      );
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const handleSyncNow = async () => {
    setIsSyncing(true);
    setCalendarError(null);
    setCalendarNotice(null);
    try {
      const result = await syncCalendar();
      setSyncedEvents(result.events);
      setStatus((prev) =>
        prev?.connection
          ? {
              ...prev,
              connection: {
                ...prev.connection,
                lastSyncedAt: result.syncedAt,
              },
            }
          : prev,
      );
      setCalendarNotice(
        `Agenda sincronizada: ${result.events.length} reunião(ões) encontrada(s) nas próximas 24h${
          result.autoScheduledCount > 0
            ? ` (${result.autoScheduledCount} bot(s) agendado(s) automaticamente).`
            : '.'
        }`,
      );
    } catch (err) {
      setCalendarError(
        err instanceof Error
          ? err.message
          : 'Não foi possível sincronizar a agenda.',
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    setCalendarError(null);
    try {
      await disconnectCalendar();
      setSyncedEvents([]);
      const fresh = await fetchCalendarStatus();
      setStatus(fresh);
      setCalendarNotice('Google Calendar desconectado.');
    } catch (err) {
      setCalendarError(
        err instanceof Error
          ? err.message
          : 'Não foi possível desconectar a agenda.',
      );
    } finally {
      setIsDisconnecting(false);
    }
  };

  const handleDispatchFromEvent = async (event: CalendarEventPreview) => {
    setDispatchingEventId(event.externalEventId);
    setCalendarError(null);
    try {
      const dispatched = await dispatchMeetingBot({
        meetingUrl: event.meetingUrl,
        title: event.title,
        playbookId: status?.connection?.defaultPlaybookId ?? undefined,
        joinAt: event.startTime,
      });
      setSyncedEvents((prev) =>
        prev.map((ev) =>
          ev.externalEventId === event.externalEventId
            ? {
                ...ev,
                alreadyScheduled: true,
                meetingId: dispatched.meetingId,
              }
            : ev,
        ),
      );
      setCalendarNotice(`Bot agendado para "${event.title}".`);
    } catch (err) {
      setCalendarError(
        err instanceof Error ? err.message : 'Não foi possível agendar o bot.',
      );
    } finally {
      setDispatchingEventId(null);
    }
  };

  const handleInstantSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setInstantError(null);
    setInstantSuccess(null);

    if (!instantUrl.trim()) {
      setInstantError('Cole o link do Google Meet, Zoom ou Microsoft Teams.');
      return;
    }
    if (!instantConsent) {
      setInstantError(
        'Confirme que os participantes foram avisados sobre a gravação desta reunião (LGPD).',
      );
      return;
    }

    setIsDispatchingInstant(true);
    try {
      const dispatched = await dispatchMeetingBot({
        meetingUrl: instantUrl.trim(),
        recordingConsentConfirmed: true,
        ...(instantTitle.trim() ? { title: instantTitle.trim() } : {}),
        ...(instantPlaybookId ? { playbookId: instantPlaybookId } : {}),
      });
      setInstantSuccess(`Bot despachado para "${dispatched.title}"!`);
      setInstantUrl('');
      setInstantTitle('');
      navigate(`/meetings/${dispatched.meetingId}`);
    } catch (err) {
      setInstantError(
        err instanceof Error
          ? err.message
          : 'Não foi possível enviar o bot para a reunião.',
      );
    } finally {
      setIsDispatchingInstant(false);
    }
  };

  const conn = status?.connection ?? null;

  return (
    <section
      aria-label="Captura Automática de Reuniões"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-950">
            Captura Automática de Reuniões
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Conecte seu Google Calendar ou envie o bot gravador sob demanda para
            Google Meet, Zoom e Microsoft Teams — mantendo também o Upload
            Manual de MP4 sempre disponível.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 font-mono text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
          <Radio className="h-3 w-3" aria-hidden="true" />
          Dual-Mode Ativo
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Card Google Calendar */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-200/70 bg-indigo-50 text-indigo-600">
                  <Calendar className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-950">
                    Google Calendar
                  </h3>
                  <p className="text-xs text-slate-500">
                    Detecta links de Meet, Zoom e Teams nas próximas 24h
                  </p>
                </div>
              </div>

              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                  conn
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                    : 'bg-slate-100 text-slate-600 ring-slate-600/15'
                }`}
              >
                {isLoadingStatus
                  ? 'Verificando...'
                  : conn
                    ? 'Conectado'
                    : 'Desconectado'}
              </span>
            </div>

            {calendarError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
              >
                <AlertCircle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{calendarError}</span>
              </div>
            )}

            {calendarNotice && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
              >
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{calendarNotice}</span>
              </div>
            )}

            {conn ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-2.5 text-xs text-slate-700">
                  <p>
                    Agenda vinculada:{' '}
                    <strong className="font-semibold text-slate-950">
                      {conn.email}
                    </strong>
                  </p>
                  {conn.lastSyncedAt && (
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                      Última sincronização:{' '}
                      {formatPtBrDateTime(conn.lastSyncedAt)}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="calendar-auto-join-mode"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Regra Automática do Bot
                  </label>
                  <select
                    id="calendar-auto-join-mode"
                    disabled={isSavingPrefs}
                    value={conn.autoJoinMode}
                    onChange={(e) =>
                      void handleUpdatePrefs({
                        autoJoinMode: e.target.value as AutoJoinMode,
                      })
                    }
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  >
                    {AUTO_JOIN_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="calendar-default-playbook"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Playbook Padrão da Agenda
                  </label>
                  <select
                    id="calendar-default-playbook"
                    disabled={isSavingPrefs}
                    value={conn.defaultPlaybookId ?? ''}
                    onChange={(e) =>
                      void handleUpdatePrefs({
                        defaultPlaybookId: e.target.value || null,
                      })
                    }
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">Análise Geral (sem playbook)</option>
                    {playbooks.map((pb) => (
                      <option key={pb.id} value={pb.id}>
                        {pb.name} ({pb.methodology})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={() => void handleSyncNow()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    {isSyncing ? 'Sincronizando...' : 'Sincronizar agora'}
                  </button>
                  <button
                    type="button"
                    disabled={isDisconnecting}
                    onClick={() => void handleDisconnect()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
                  >
                    <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
                    Desconectar
                  </button>
                </div>

                {syncedEvents.length > 0 && (
                  <div className="space-y-2 border-t border-slate-100 pt-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Próximas Reuniões Detectadas (24h)
                    </p>
                    <ul className="space-y-2">
                      {syncedEvents.map((ev) => (
                        <li
                          key={ev.externalEventId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-slate-900">
                              {ev.title}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                              {platformLabel(ev.platform)} ·{' '}
                              {formatPtBrDateTime(ev.startTime)}
                            </p>
                          </div>
                          {ev.alreadyScheduled && ev.meetingId ? (
                            <Link
                              to={`/meetings/${ev.meetingId}`}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-600/20"
                            >
                              Bot agendado
                              <ExternalLink
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                            </Link>
                          ) : (
                            <button
                              type="button"
                              disabled={
                                dispatchingEventId === ev.externalEventId
                              }
                              onClick={() => void handleDispatchFromEvent(ev)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                            >
                              <Bot className="h-3 w-3" aria-hidden="true" />
                              {dispatchingEventId === ev.externalEventId
                                ? 'Agendando...'
                                : 'Enviar Bot'}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                <p className="text-xs leading-relaxed text-slate-600">
                  Ao conectar sua conta Google, seus tokens OAuth são protegidos
                  com criptografia <strong>AES-256-GCM</strong> e o bot pode
                  entrar automaticamente nas reuniões com clientes.
                </p>
                <button
                  type="button"
                  disabled={isConnecting || isLoadingStatus}
                  onClick={() => void handleConnectCalendar()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-60"
                >
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                  {isConnecting
                    ? 'Redirecionando...'
                    : 'Conectar Google Calendar'}
                </button>
                {status && !status.googleConfigured && (
                  <p className="text-[11px] text-amber-700">
                    Aviso: configure <code>GOOGLE_CLIENT_ID</code>,{' '}
                    <code>GOOGLE_CLIENT_SECRET</code> e{' '}
                    <code>GOOGLE_CALENDAR_REDIRECT_URI</code> no Render para
                    ativar o OAuth em produção.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Card Bot Instantâneo */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200/70 bg-emerald-50 text-emerald-700">
                  <Bot className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-950">
                    Bot Instantâneo (Meet, Zoom &amp; Teams)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Despache o Sales Intelligence Notetaker agora para qualquer
                    call
                  </p>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleInstantSubmit}
              className="mt-5 space-y-3.5"
              noValidate
            >
              <div>
                <label
                  htmlFor="instant-bot-url"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Link da Reunião
                </label>
                <div className="relative mt-1.5">
                  <Link2
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="instant-bot-url"
                    type="url"
                    required
                    disabled={isDispatchingInstant}
                    value={instantUrl}
                    onChange={(e) => setInstantUrl(e.target.value)}
                    placeholder="https://meet.google.com/abc-defg-hij"
                    className="h-10 w-full rounded-xl border border-slate-300 pr-3 pl-9 text-sm text-slate-950 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="instant-bot-title"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Título (opcional)
                  </label>
                  <input
                    id="instant-bot-title"
                    type="text"
                    maxLength={200}
                    disabled={isDispatchingInstant}
                    value={instantTitle}
                    onChange={(e) => setInstantTitle(e.target.value)}
                    placeholder="Ex: Discovery — Cliente Acme"
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-950 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="instant-bot-playbook"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Playbook de Auditoria
                  </label>
                  <select
                    id="instant-bot-playbook"
                    disabled={isDispatchingInstant}
                    value={instantPlaybookId}
                    onChange={(e) => setInstantPlaybookId(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">Análise Geral (sem playbook)</option>
                    {playbooks.map((pb) => (
                      <option key={pb.id} value={pb.id}>
                        {pb.name} ({pb.methodology})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label
                htmlFor="instant-bot-lgpd-consent"
                className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs leading-relaxed text-slate-700"
              >
                <input
                  id="instant-bot-lgpd-consent"
                  type="checkbox"
                  checked={instantConsent}
                  disabled={isDispatchingInstant}
                  onChange={(e) => setInstantConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>
                  Confirmo que os participantes foram avisados sobre a gravação
                  desta reunião (LGPD).
                </span>
              </label>

              {instantError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                >
                  {instantError}
                </div>
              )}

              {instantSuccess && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
                >
                  {instantSuccess}
                </div>
              )}

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isDispatchingInstant}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-60"
                >
                  <Bot className="h-4 w-4" aria-hidden="true" />
                  {isDispatchingInstant
                    ? 'Enviando bot...'
                    : 'Enviar Bot para Call'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
