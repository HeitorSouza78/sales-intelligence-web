import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Lightbulb,
  Mail,
  MessageSquareText,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Video,
  Wifi,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import {
  type AnalyzedActionItem,
  type MeetingAnalysisType,
  type MeetingAnalyzedEvent,
  type MeetingStatus,
  type ObjectionItem,
  type ObjectionSeverity,
  type ScorecardCriterionResult,
  type TranscriptSegment,
  useMeetingSocket,
} from '../hooks/useMeetingSocket';
import {
  extractTypeFromNotes,
  fetchMeetingById,
  type FollowUpEmailStored,
  type FollowUpTone,
  generateFollowUpEmail,
  type MeetingPlaybookSummary,
} from '../services/api';
import {
  ACTION_ITEM_TYPE_LABELS,
  formatPtBrDateTime,
  getMeetingStatusPresentation,
  MEETING_TYPE_LABELS,
  MEETING_TYPE_STYLES,
} from '../utils/meetingLabels';

interface MeetingDetailProps {
  meetingId: string;
}

function parseNotes(rawNotes: string | null): {
  summary: string | null;
  keywords: string[];
} {
  if (!rawNotes) {
    return { summary: null, keywords: [] };
  }

  const summaryMatch = rawNotes.match(
    /Resumo:\s*([\s\S]*?)(?:\n\s*\nPalavras-chave:|$)/i,
  );
  const keywordsMatch = rawNotes.match(/Palavras-chave:\s*([^\n]+)/i);

  const summary = summaryMatch ? summaryMatch[1].trim() : rawNotes.trim();
  const keywords = keywordsMatch
    ? keywordsMatch[1]
        .split(',')
        .map((kw) => kw.trim())
        .filter(Boolean)
    : [];

  return { summary, keywords };
}

const FOLLOW_UP_TONE_OPTIONS: Array<{
  value: FollowUpTone;
  label: string;
  hint: string;
}> = [
  {
    value: 'CONSULTATIVE',
    label: 'Consultivo',
    hint: 'Empático e focado em valor',
  },
  { value: 'DIRECT', label: 'Direto', hint: 'Curto e orientado a ação' },
  {
    value: 'EXECUTIVE',
    label: 'Executivo',
    hint: 'Estratégico com foco em ROI',
  },
];

const OBJECTION_SEVERITY_META: Record<
  ObjectionSeverity,
  { label: string; badgeClass: string }
> = {
  HIGH: {
    label: 'Alta',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  },
  MEDIUM: {
    label: 'Média',
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  },
  LOW: {
    label: 'Baixa',
    badgeClass: 'bg-slate-100 text-slate-700 ring-slate-600/15',
  },
};

function formatMmSs(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function TimestampPill({
  seconds,
  onSeek,
}: {
  seconds: number;
  onSeek: (sec: number) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSeek(seconds)}
      title={`Ir para ${formatMmSs(seconds)} no vídeo`}
      className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-indigo-700 ring-1 ring-inset ring-indigo-600/20 transition hover:bg-indigo-100"
    >
      <Play className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
      {formatMmSs(seconds)}
    </button>
  );
}

export function MeetingDetail({ meetingId }: MeetingDetailProps) {
  const [searchParams] = useSearchParams();
  const initialTimestampParam = searchParams.get('t');
  const parsedInitialSeek =
    initialTimestampParam !== null && /^\d+$/.test(initialTimestampParam)
      ? Number(initialTimestampParam)
      : null;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pendingSeekRef = useRef<number | null>(parsedInitialSeek);

  const [title, setTitle] = useState('Carregando reunião...');
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [currentTime, setCurrentTime] = useState(0);
  const [status, setStatus] = useState<MeetingStatus>('PENDING');
  const [complianceScore, setComplianceScore] = useState<number | null>(null);
  const [meetingType, setMeetingType] = useState<MeetingAnalysisType | null>(
    null,
  );
  const [notes, setNotes] = useState<string | null>(null);
  const [actionItems, setActionItems] = useState<AnalyzedActionItem[]>([]);
  const [playbook, setPlaybook] = useState<MeetingPlaybookSummary | null>(null);
  const [scorecardResults, setScorecardResults] = useState<
    ScorecardCriterionResult[] | null
  >(null);
  const [transcriptSegments, setTranscriptSegments] = useState<
    TranscriptSegment[] | null
  >(null);
  const [objections, setObjections] = useState<ObjectionItem[] | null>(null);
  const [transcriptQuery, setTranscriptQuery] = useState('');
  const [cachedFollowUp, setCachedFollowUp] =
    useState<FollowUpEmailStored | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const seekTo = useCallback((seconds: number) => {
    const safeSec = Math.max(0, seconds);
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = safeSec;
    setCurrentTime(safeSec);
    void video.play().catch(() => {
      // Autoplay pode ser bloqueado se não houver interação prévia
    });
    if (typeof video.scrollIntoView === 'function') {
      video.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  const handleVideoLoadedMetadata = () => {
    if (pendingSeekRef.current !== null && videoRef.current) {
      const target = pendingSeekRef.current;
      pendingSeekRef.current = null;
      videoRef.current.currentTime = target;
      setCurrentTime(target);
      void videoRef.current.play().catch(() => {
        // Ignora bloqueio de autoplay inicial
      });
    }
  };

  // Modal de E-mail de Follow-up
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [emailTone, setEmailTone] = useState<FollowUpTone>('CONSULTATIVE');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [isGeneratingEmail, setIsGeneratingEmail] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailCopied, setEmailCopied] = useState(false);

  useEffect(() => {
    let active = true;
    fetchMeetingById(meetingId)
      .then((data) => {
        if (!active) return;
        setTitle(data.title);
        setCreatedAt(data.createdAt);
        setVideoUrl(data.videoUrl);
        setStatus(data.status);
        setComplianceScore(data.complianceScore?.score ?? null);
        setNotes(data.complianceScore?.notes ?? null);
        setMeetingType(extractTypeFromNotes(data.complianceScore?.notes));
        setActionItems(
          data.actionItems.map((item) => ({
            type: item.type,
            description: item.description,
            timestampSeconds: item.timestampSeconds ?? null,
          })),
        );
        setPlaybook(data.playbook ?? null);
        setScorecardResults(data.scorecardResults ?? null);
        setTranscriptSegments(data.transcriptSegments ?? null);
        setObjections(data.objections ?? null);
        setCachedFollowUp(data.followUpEmail ?? null);
      })
      .catch((err: Error) => {
        if (active) setLoadError(err.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [meetingId]);

  const { isConnected, connectionError } = useMeetingSocket({
    meetingId,
    onMeetingAnalyzed: (data: MeetingAnalyzedEvent) => {
      setStatus(data.status);
      setComplianceScore(data.complianceScore);
      setMeetingType(data.type);
      setNotes(data.notes ?? null);
      setActionItems(data.actionItems);
      if (data.scorecardResults) {
        setScorecardResults(data.scorecardResults);
      }
      if (data.objections) {
        setObjections(data.objections);
      }
      if (data.transcriptSegments) {
        setTranscriptSegments(data.transcriptSegments);
      }
      setLiveAnnouncement(
        `Análise da reunião concluída em tempo real. Pontuação de conformidade: ${data.complianceScore} de 100, com ${data.actionItems.length} item(ns) de ação identificados.`,
      );
    },
  });

  const isCompleted = status === 'COMPLETED';
  const statusInfo = getMeetingStatusPresentation(status);
  const { summary, keywords } = parseNotes(notes);

  const filteredSegments = useMemo(() => {
    if (!transcriptSegments) return [];
    const q = transcriptQuery.trim().toLowerCase();
    if (!q) return transcriptSegments;
    return transcriptSegments.filter(
      (seg) =>
        seg.text.toLowerCase().includes(q) ||
        (seg.speaker?.toLowerCase().includes(q) ?? false),
    );
  }, [transcriptSegments, transcriptQuery]);

  const runEmailGeneration = async (tone: FollowUpTone, regenerate: boolean) => {
    setIsGeneratingEmail(true);
    setEmailError(null);
    setEmailCopied(false);
    try {
      const res = await generateFollowUpEmail(meetingId, { tone, regenerate });
      setEmailTone(res.tone);
      setEmailSubject(res.subject);
      setEmailBody(res.body);
      setCachedFollowUp({
        tone: res.tone,
        subject: res.subject,
        body: res.body,
        generatedAt: res.generatedAt,
      });
    } catch (err) {
      setEmailError(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar o e-mail de follow-up.',
      );
    } finally {
      setIsGeneratingEmail(false);
    }
  };

  const handleOpenEmailModal = () => {
    setIsEmailModalOpen(true);
    setEmailError(null);
    setEmailCopied(false);
    if (cachedFollowUp) {
      setEmailTone(cachedFollowUp.tone);
      setEmailSubject(cachedFollowUp.subject);
      setEmailBody(cachedFollowUp.body);
      return;
    }
    void runEmailGeneration(emailTone, false);
  };

  const handleToneChange = (nextTone: FollowUpTone) => {
    setEmailTone(nextTone);
    if (cachedFollowUp && cachedFollowUp.tone === nextTone) {
      setEmailSubject(cachedFollowUp.subject);
      setEmailBody(cachedFollowUp.body);
      setEmailError(null);
      return;
    }
    void runEmailGeneration(nextTone, false);
  };

  const handleCopyEmail = async () => {
    const combined = `Assunto: ${emailSubject}\n\n${emailBody}`;
    try {
      await navigator.clipboard.writeText(combined);
      setEmailCopied(true);
      setTimeout(() => setEmailCopied(false), 2500);
    } catch {
      setEmailError('Não foi possível copiar para a área de transferência.');
    }
  };

  const mailtoHref = `mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;

  const scoreColor =
    complianceScore !== null && complianceScore >= 80
      ? 'text-emerald-700'
      : complianceScore !== null && complianceScore >= 60
        ? 'text-amber-700'
        : 'text-rose-700';

  const scoreBarColor =
    complianceScore !== null && complianceScore >= 80
      ? 'bg-emerald-500'
      : complianceScore !== null && complianceScore >= 60
        ? 'bg-amber-500'
        : 'bg-rose-500';

  return (
    <div className="space-y-6">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Breadcrumbs */}
      <nav
        aria-label="Navegação estrutural"
        className="flex items-center gap-1.5 text-sm text-slate-500"
      >
        <Link
          to="/"
          className="font-medium text-slate-600 transition hover:text-indigo-600"
        >
          Reuniões
        </Link>
        <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <span className="truncate font-medium text-slate-900">
          {isLoading ? 'Carregando...' : title}
        </span>
      </nav>

      {/* Cabeçalho */}
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          {isLoading ? (
            <div className="space-y-2">
              <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-200" />
              <div className="h-4 w-44 animate-pulse rounded bg-slate-200" />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                  {title}
                </h1>
                {meetingType && (
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${MEETING_TYPE_STYLES[meetingType]}`}
                  >
                    {MEETING_TYPE_LABELS[meetingType]}
                  </span>
                )}
                {playbook && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 font-mono text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
                    <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    {playbook.methodology} · {playbook.name}
                  </span>
                )}
              </div>
              {createdAt && (
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  Enviada em {formatPtBrDateTime(createdAt)}
                </p>
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isCompleted && (
            <button
              type="button"
              onClick={handleOpenEmailModal}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              Gerar e-mail de follow-up
            </button>
          )}

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 ring-inset ${
              isConnected
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                : 'bg-amber-50 text-amber-800 ring-amber-600/20'
            }`}
          >
            {isConnected ? (
              <>
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                Tempo real conectado
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                Reconectando...
              </>
            )}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${statusInfo.badgeClass}`}
          >
            {status === 'COMPLETED' ? (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : status === 'FAILED' ? (
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Clock className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            )}
            {statusInfo.label}
          </span>
        </div>
      </header>

      <main aria-label="Detalhes e análise da reunião" className="space-y-6">
        {loadError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {loadError}
          </div>
        )}

        {connectionError && (
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            {connectionError}
          </div>
        )}

        {isLoading ? (
          <div role="status" aria-live="polite" className="space-y-6">
            <span className="sr-only">Carregando detalhes da reunião...</span>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="aspect-video animate-pulse rounded-2xl border border-slate-200 bg-slate-200 lg:col-span-2" />
              <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
            </div>
            <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
            <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Player de Vídeo */}
              <section
                aria-label="Reprodutor de vídeo da reunião"
                className="lg:col-span-2"
              >
                <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <Video
                        className="h-4 w-4 text-indigo-600"
                        aria-hidden="true"
                      />
                      <h2 className="text-sm font-semibold text-slate-800">
                        Gravação da Reunião
                      </h2>
                    </div>
                    <span className="text-xs text-slate-500">
                      Streaming seguro (Amazon S3)
                    </span>
                  </div>
                  <div className="bg-slate-950">
                    {videoUrl ? (
                      <video
                        ref={videoRef}
                        controls
                        preload="metadata"
                        src={videoUrl}
                        onLoadedMetadata={handleVideoLoadedMetadata}
                        onTimeUpdate={(e) =>
                          setCurrentTime(e.currentTarget.currentTime)
                        }
                        className="aspect-video w-full"
                      >
                        Seu navegador não suporta a reprodução de vídeo.
                      </video>
                    ) : (
                      <div className="flex aspect-video w-full items-center justify-center text-sm text-slate-300">
                        Vídeo indisponível para esta reunião.
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Card de Compliance Score */}
              <aside
                aria-label="Pontuação de conformidade"
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-800">
                      Índice de Conformidade
                    </span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    </div>
                  </div>

                  {isCompleted && complianceScore !== null ? (
                    <div className="mt-6">
                      <div className="flex items-baseline gap-2">
                        <span
                          className={`text-5xl font-bold tracking-tight ${scoreColor}`}
                        >
                          {complianceScore}
                        </span>
                        <span className="text-base font-medium text-slate-500">
                          / 100
                        </span>
                      </div>

                      <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${scoreBarColor}`}
                          style={{
                            width: `${Math.min(100, Math.max(0, complianceScore))}%`,
                          }}
                        />
                      </div>

                      <p className="mt-4 text-xs leading-relaxed text-slate-600">
                        Nota calculada automaticamente pelo Amazon Bedrock com
                        base em clareza, aderência ao script e condução
                        comercial.
                      </p>
                    </div>
                  ) : (
                    <div
                      role="status"
                      className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center"
                    >
                      <Sparkles
                        className="h-8 w-8 animate-pulse text-indigo-600"
                        aria-hidden="true"
                      />
                      <p className="mt-3 text-sm font-semibold text-slate-800">
                        IA analisando a reunião...
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        O resultado aparecerá automaticamente assim que o
                        processamento concluir.
                      </p>
                    </div>
                  )}
                </div>

                {meetingType && (
                  <div className="mt-6 border-t border-slate-100 pt-4">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Tipo Identificado
                    </span>
                    <div className="mt-2">
                      <span
                        className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${MEETING_TYPE_STYLES[meetingType]}`}
                      >
                        {MEETING_TYPE_LABELS[meetingType]}
                      </span>
                    </div>
                  </div>
                )}
              </aside>
            </div>

            {/* Transcrição Sincronizada */}
            <section
              aria-label="Transcrição sincronizada"
              className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
            >
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <MessageSquareText
                    className="h-5 w-5 text-indigo-600"
                    aria-hidden="true"
                  />
                  <h2 className="text-base font-semibold text-slate-900">
                    Transcrição Sincronizada
                  </h2>
                  {transcriptSegments && transcriptSegments.length > 0 && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-600">
                      {transcriptSegments.length} trecho(s)
                    </span>
                  )}
                </div>

                {transcriptSegments && transcriptSegments.length > 0 && (
                  <div className="relative w-full sm:w-64">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={transcriptQuery}
                      onChange={(e) => setTranscriptQuery(e.target.value)}
                      placeholder="Buscar na transcrição..."
                      aria-label="Buscar palavra-chave na transcrição"
                      className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {!isCompleted ? (
                <p className="text-sm text-slate-600">
                  Aguardando transcrição com timestamps pelo pipeline AWS...
                </p>
              ) : !transcriptSegments || transcriptSegments.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-xs text-slate-500">
                  Esta gravação foi processada antes da sincronização de
                  timestamps por trecho. Novos envios exibirão automaticamente a
                  transcrição clicável aqui.
                </p>
              ) : filteredSegments.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Nenhum trecho encontrado para &ldquo;{transcriptQuery}&rdquo;.
                </p>
              ) : (
                <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                  {filteredSegments.map((seg, idx) => {
                    const isActive =
                      currentTime >= seg.startSeconds &&
                      currentTime <= seg.endSeconds;
                    return (
                      <button
                        key={`${seg.startSeconds}-${idx}`}
                        type="button"
                        onClick={() => seekTo(seg.startSeconds)}
                        className={`flex w-full cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                          isActive
                            ? 'border-indigo-300 bg-indigo-50/80 shadow-xs'
                            : 'border-transparent bg-slate-50/60 hover:border-slate-200 hover:bg-slate-100/70'
                        }`}
                      >
                        <span
                          className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                            isActive
                              ? 'bg-indigo-600 text-white'
                              : 'bg-white text-indigo-700 ring-1 ring-slate-200'
                          }`}
                        >
                          {formatMmSs(seg.startSeconds)}
                        </span>
                        <div className="min-w-0 flex-1">
                          {seg.speaker && (
                            <span className="mr-2 font-mono text-[11px] font-semibold text-slate-500">
                              {seg.speaker}
                            </span>
                          )}
                          <span className="text-sm leading-relaxed text-slate-800">
                            {seg.text}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Objeções Comerciais da Reunião */}
            {objections && objections.length > 0 && (
              <section
                aria-label="Objeções comerciais detectadas"
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle
                      className="h-5 w-5 text-amber-600"
                      aria-hidden="true"
                    />
                    <h2 className="text-base font-semibold text-slate-900">
                      Objeções Comerciais Detectadas
                    </h2>
                  </div>
                  <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20">
                    {objections.length} objeção(ões)
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {objections.map((obj, idx) => {
                    const sevMeta =
                      OBJECTION_SEVERITY_META[obj.severity ?? 'MEDIUM'];
                    return (
                      <div
                        key={`${obj.category}-${idx}`}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white">
                              {obj.category}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${sevMeta.badgeClass}`}
                            >
                              Severidade {sevMeta.label}
                            </span>
                          </div>
                          {typeof obj.timestampSeconds === 'number' && (
                            <TimestampPill
                              seconds={obj.timestampSeconds}
                              onSeek={seekTo}
                            />
                          )}
                        </div>

                        <p className="mt-2.5 text-sm font-medium text-slate-900">
                          {obj.objection}
                        </p>

                        {obj.handlingFeedback && (
                          <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-indigo-100 bg-indigo-50/60 px-3 py-2 text-xs leading-relaxed text-indigo-900">
                            <Lightbulb
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600"
                              aria-hidden="true"
                            />
                            <span>{obj.handlingFeedback}</span>
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Resumo Executivo */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <div className="mb-4 flex items-center gap-2">
                <FileText
                  className="h-5 w-5 text-indigo-600"
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold text-slate-900">
                  Resumo Executivo &amp; Palavras-chave
                </h2>
              </div>

              {!isCompleted ? (
                <p className="text-sm text-slate-600">
                  Aguardando geração do resumo executivo e palavras-chave pelo
                  Amazon Bedrock...
                </p>
              ) : summary ? (
                <div className="space-y-4">
                  <p className="rounded-xl border border-slate-100 bg-slate-50/80 p-4 text-sm leading-relaxed text-slate-700">
                    {summary}
                  </p>

                  {keywords.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                        <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                        Palavras-chave:
                      </span>
                      {keywords.map((keyword, index) => (
                        <span
                          key={`${keyword}-${index}`}
                          className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-600/20"
                        >
                          {keyword}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-600">
                  Nenhum resumo disponível para esta reunião.
                </p>
              )}
            </section>

            {/* Scorecard do Playbook */}
            {scorecardResults && scorecardResults.length > 0 && (
              <section
                aria-label="Scorecard do Playbook"
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
              >
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ClipboardCheck
                      className="h-5 w-5 text-indigo-600"
                      aria-hidden="true"
                    />
                    <h2 className="text-base font-semibold text-slate-900">
                      Scorecard do Playbook
                      {playbook ? ` — ${playbook.name}` : ''}
                    </h2>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
                    {scorecardResults.filter((c) => c.met).length}/
                    {scorecardResults.length} atendidos
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {scorecardResults.map((item) => (
                    <div
                      key={item.criterionId}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          {item.met ? (
                            <CheckCircle2
                              className="h-4 w-4 shrink-0 text-emerald-600"
                              aria-hidden="true"
                            />
                          ) : (
                            <XCircle
                              className="h-4 w-4 shrink-0 text-rose-500"
                              aria-hidden="true"
                            />
                          )}
                          <h3 className="text-sm font-semibold text-slate-950">
                            {item.title}
                          </h3>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {typeof item.timestampSeconds === 'number' && (
                            <TimestampPill
                              seconds={item.timestampSeconds}
                              onSeek={seekTo}
                            />
                          )}
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                              item.met
                                ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                                : 'bg-rose-50 text-rose-700 ring-rose-600/20'
                            }`}
                          >
                            {item.met ? 'Atendido' : 'Não atendido'}
                          </span>
                          <span className="rounded-md bg-white px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-slate-700 ring-1 ring-slate-200">
                            {Math.round(item.score)}/100
                          </span>
                        </div>
                      </div>

                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full rounded-full ${
                              item.score >= 80
                                ? 'bg-emerald-500'
                                : item.score >= 60
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                            }`}
                            style={{
                              width: `${Math.min(100, Math.max(0, item.score))}%`,
                            }}
                          />
                        </div>
                        <span className="font-mono text-[11px] text-slate-500">
                          Peso {item.weight}
                        </span>
                      </div>

                      {item.evidence && (
                        <p className="mt-3 rounded-lg border border-slate-200/70 bg-white px-3 py-2 text-xs leading-relaxed text-slate-700">
                          <strong className="font-semibold text-slate-900">
                            Evidência:{' '}
                          </strong>
                          {item.evidence}
                        </p>
                      )}

                      {item.coachingTip && (
                        <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-indigo-800">
                          <Lightbulb
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600"
                            aria-hidden="true"
                          />
                          <span>{item.coachingTip}</span>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Checklist de Itens de Ação */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  Checklist de Itens de Ação, Orçamentos e Prazos
                </h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  {actionItems.length} item(ns)
                </span>
              </div>

              {!isCompleted ? (
                <p className="text-sm text-slate-600">
                  Aguardando extração dos itens de ação pelo Amazon Bedrock...
                </p>
              ) : actionItems.length === 0 ? (
                <p className="text-sm text-slate-600">
                  Nenhum item de ação explícito foi identificado nesta reunião.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {actionItems.map((item, index) => {
                    const typeMeta = ACTION_ITEM_TYPE_LABELS[item.type] ?? {
                      label: item.type,
                      badgeClass:
                        'bg-slate-100 text-slate-700 ring-slate-600/15',
                    };
                    return (
                      <li
                        key={`${item.type}-${index}`}
                        className="flex items-start gap-3 py-3.5 first:pt-0 last:pb-0"
                      >
                        <CheckCircle2
                          className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                          aria-hidden="true"
                        />
                        <div className="flex flex-1 flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${typeMeta.badgeClass}`}
                          >
                            {typeMeta.label}
                          </span>
                          {typeof item.timestampSeconds === 'number' && (
                            <TimestampPill
                              seconds={item.timestampSeconds}
                              onSeek={seekTo}
                            />
                          )}
                          <span className="text-sm text-slate-800">
                            {item.description}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}
      </main>

      {/* Modal de E-mail de Follow-up em 1 Clique */}
      {isEmailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="followup-email-modal-title"
            className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="followup-email-modal-title"
                    className="text-base font-semibold text-slate-950"
                  >
                    E-mail de Follow-up (IA)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Gerado com Amazon Bedrock a partir do resumo e itens de ação
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEmailModalOpen(false)}
                aria-label="Fechar modal de e-mail"
                className="cursor-pointer rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              {/* Seletor de Tom */}
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Tom da Mensagem
                </span>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {FOLLOW_UP_TONE_OPTIONS.map((option) => {
                    const active = emailTone === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        disabled={isGeneratingEmail}
                        onClick={() => handleToneChange(option.value)}
                        className={`cursor-pointer rounded-xl border px-3 py-2 text-left transition disabled:opacity-60 ${
                          active
                            ? 'border-slate-950 bg-slate-950 text-white shadow-xs'
                            : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <p className="text-xs font-semibold">{option.label}</p>
                        <p
                          className={`mt-0.5 text-[11px] ${active ? 'text-slate-300' : 'text-slate-500'}`}
                        >
                          {option.hint}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {emailError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                >
                  {emailError}
                </div>
              )}

              {isGeneratingEmail ? (
                <div
                  role="status"
                  className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-6 py-12 text-center"
                >
                  <Sparkles
                    className="h-7 w-7 animate-pulse text-indigo-600"
                    aria-hidden="true"
                  />
                  <p className="mt-3 text-sm font-semibold text-slate-800">
                    Redigindo e-mail personalizado...
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Consolidando contexto comercial, próximos passos e tom
                    selecionado.
                  </p>
                </div>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="followup-email-subject"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                    >
                      Assunto
                    </label>
                    <input
                      id="followup-email-subject"
                      type="text"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 px-3.5 text-sm font-medium text-slate-950 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="followup-email-body"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                    >
                      Corpo do E-mail
                    </label>
                    <textarea
                      id="followup-email-body"
                      rows={10}
                      value={emailBody}
                      onChange={(e) => setEmailBody(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 p-3.5 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 py-4">
              <button
                type="button"
                disabled={isGeneratingEmail}
                onClick={() => void runEmailGeneration(emailTone, true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isGeneratingEmail ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Regenerar
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={mailtoHref}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Abrir no cliente de e-mail
                </a>
                <button
                  type="button"
                  disabled={isGeneratingEmail || (!emailSubject && !emailBody)}
                  onClick={() => void handleCopyEmail()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  {emailCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      Copiado!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copiar e-mail
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
