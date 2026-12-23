import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Download,
  FileText,
  MessageSquareText,
  Mic,
  RefreshCw,
  Scale,
  ShieldAlert,
  Sparkles,
  Tag,
  Trash2,
  Video,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  type MeetingAnalyzedEvent,
  type MeetingStatus,
  type TranscriptSegment,
  useCaseAnalysisSocket,
  useMeetingSocket,
} from '../hooks/useMeetingSocket';
import {
  type AiTelemetry,
  type CaseAnalysisRecord,
  deleteMeeting,
  fetchLatestCaseAnalysis,
  fetchMeetingById,
  linkMeetingToCase,
  type MediaType,
  type MeetingDetailResponse,
  type MeetingSource,
  refreshMeetingMediaUrl,
  reprocessMeeting,
  type SpeakerLabelsMap,
  type SpeakerSample,
} from '../services/api';
import { setDynamicBreadcrumbLabel } from '../services/breadcrumbContext';
import {
  buildForensicTimelineSteps,
  type DocxExportState,
} from '../utils/forensicTimeline';
import {
  formatPtBrDateTime,
  getMeetingStatusPresentation,
} from '../utils/meetingLabels';
import { ExportDocxModal } from './ExportDocxModal';
import { ForensicProcessingTimeline } from './ForensicProcessingTimeline';
import { ForensicTranscriptPanel } from './ForensicTranscriptPanel';
import { SpeakerLabelingPanel } from './SpeakerLabelingPanel';
import {
  Button,
  Card,
  DetailPageSkeleton,
  EmptyState,
  ErrorState,
  LiveWaveform,
  Modal,
  StatusBadge,
  type OitivaBadgeStatus,
  useToast,
} from './ui';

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

function isMeetingInProgress(status: MeetingStatus): boolean {
  return (
    status === 'PENDING' ||
    status === 'EXTRACTING_AUDIO' ||
    status === 'PROCESSING' ||
    status === 'ANALYZING'
  );
}

function mapStatusToBadge(status: MeetingStatus): OitivaBadgeStatus {
  if (status === 'COMPLETED') return 'completed';
  if (status === 'FAILED') return 'failed';
  if (status === 'PENDING') return 'pending';
  return 'processing';
}

export function MeetingDetail({ meetingId }: MeetingDetailProps) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const isManager = user?.role === 'MANAGER';
  const [searchParams] = useSearchParams();
  const initialTimestampParam = searchParams.get('t');
  const initialSegmentParam = searchParams.get('seg');
  const parsedInitialSeek =
    initialTimestampParam !== null && /^\d+$/.test(initialTimestampParam)
      ? Math.max(0, Number(initialTimestampParam) - 2)
      : null;

  const mediaRef = useRef<HTMLMediaElement | null>(null);
  const speakersSectionRef = useRef<HTMLDivElement | null>(null);
  const pendingSeekRef = useRef<number | null>(parsedInitialSeek);

  // Atalho de teclado Espaço para Play/Pause
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        tag === 'button' ||
        target?.isContentEditable
      ) {
        return;
      }
      const media = mediaRef.current;
      if (!media) return;
      event.preventDefault();
      if (media.paused) {
        void media.play().catch(() => undefined);
      } else {
        media.pause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const [title, setTitle] = useState('Carregando audiência...');
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [mediaType, setMediaType] = useState<MediaType>('VIDEO');
  const [meetingSource, setMeetingSource] = useState<MeetingSource | null>(
    null,
  );
  const [isDemoMeeting, setIsDemoMeeting] = useState(false);
  const [legalCase, setLegalCase] =
    useState<NonNullable<MeetingDetailResponse['legalCase']> | null>(null);
  const [hearingLabel, setHearingLabel] = useState('');
  const [isSavingHearingLabel, setIsSavingHearingLabel] = useState(false);
  const [mediaPurgedAt, setMediaPurgedAt] = useState<string | null>(null);
  const [mediaPurgedReason, setMediaPurgedReason] = useState<string | null>(
    null,
  );
  const [playbackRate, setPlaybackRate] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(0);
  const [isMediaPlaying, setIsMediaPlaying] = useState(false);
  const [status, setStatus] = useState<MeetingStatus>('PENDING');
  const [notes, setNotes] = useState<string | null>(null);
  const [transcriptSegments, setTranscriptSegments] = useState<
    TranscriptSegment[] | null
  >(null);
  const [aiTelemetry, setAiTelemetry] = useState<AiTelemetry | null>(null);
  const [speakerLabels, setSpeakerLabels] = useState<SpeakerLabelsMap | null>(
    null,
  );
  const [speakerSamples, setSpeakerSamples] = useState<SpeakerSample[]>([]);
  const [transcriptEditsCount, setTranscriptEditsCount] = useState(0);
  const [humanReviewedSegmentsCount, setHumanReviewedSegmentsCount] =
    useState(0);
  const [activeSampleSpeakerKey, setActiveSampleSpeakerKey] = useState<
    string | null
  >(null);
  const activeSampleRef = useRef<{
    speakerKey: string;
    endSeconds: number;
  } | null>(null);

  // Estado real da análise cruzada do processo (Etapa 5 da Timeline)
  const [caseAnalysis, setCaseAnalysis] = useState<CaseAnalysisRecord | null>(
    null,
  );
  // Estado real da operação independente de exportação Word (Etapa 6)
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [docxExportState, setDocxExportState] = useState<DocxExportState>({
    status: 'idle',
  });

  // Modais e estados de ação
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeletingMeeting, setIsDeletingMeeting] = useState(false);
  const [isReprocessing, setIsReprocessing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  // Prevenção de atualizações duplicadas entre WebSocket e Polling
  const lastCompletedSyncRef = useRef<string | null>(null);
  const prevConnectedRef = useRef<boolean>(false);

  const applyMeetingResponse = useCallback((data: MeetingDetailResponse) => {
    setTitle(data.title);
    setCreatedAt(data.createdAt);
    setVideoUrl(data.mediaUrl || data.videoUrl || '');
    setMediaType(data.mediaType ?? 'VIDEO');
    setMeetingSource(data.source ?? null);
    setIsDemoMeeting(Boolean(data.isDemo));
    setLegalCase(data.legalCase ?? null);
    setHearingLabel(data.hearingLabel ?? '');
    setMediaPurgedAt(data.mediaPurgedAt ?? null);
    setMediaPurgedReason(data.mediaPurgedReason ?? null);
    setStatus(data.status);
    setNotes(data.complianceScore?.notes ?? null);
    setTranscriptSegments(data.transcriptSegments ?? null);
    setSpeakerLabels(data.speakerLabels ?? null);
    setSpeakerSamples(data.speakerSamples ?? []);
    setTranscriptEditsCount(data.transcriptEditsCount ?? 0);
    setHumanReviewedSegmentsCount(data.humanReviewedSegmentsCount ?? 0);
    setAiTelemetry(data.aiTelemetry ?? null);
    setLoadError(null);
  }, []);

  const refreshMeetingFromServer = useCallback(
    async (silent = false) => {
      try {
        const data = await fetchMeetingById(meetingId);
        applyMeetingResponse(data);
        return data;
      } catch (err) {
        if (!silent) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Erro ao carregar os dados da audiência.',
          );
        }
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [applyMeetingResponse, meetingId],
  );

  // Carga inicial
  useEffect(() => {
    let active = true;
    fetchMeetingById(meetingId)
      .then((data) => {
        if (!active) return;
        applyMeetingResponse(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar a audiência.',
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [applyMeetingResponse, meetingId]);

  // Breadcrumb dinâmico no AppShell
  useEffect(() => {
    if (isLoading || !title || title === 'Carregando audiência...') return;
    const path = `/meetings/${meetingId}`;
    setDynamicBreadcrumbLabel(path, title);
    return () => {
      setDynamicBreadcrumbLabel(path, null);
    };
  }, [isLoading, meetingId, title]);

  // Carrega a última análise probatória do processo vinculado (Etapa 5)
  const legalCaseId = legalCase?.id ?? null;
  const refreshCaseAnalysis = useCallback(async () => {
    if (!legalCaseId) {
      setCaseAnalysis(null);
      return;
    }
    try {
      const latest = await fetchLatestCaseAnalysis(legalCaseId);
      setCaseAnalysis(latest);
    } catch {
      // Silencioso: usuário pode não ter análise executada ainda
    }
  }, [legalCaseId]);

  useEffect(() => {
    if (!legalCaseId) return;
    let active = true;
    fetchLatestCaseAnalysis(legalCaseId)
      .then((latest) => {
        if (active) setCaseAnalysis(latest);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [legalCaseId]);

  // WebSocket da audiência (meeting.analyzed)
  const { isConnected, connectionError } = useMeetingSocket({
    meetingId,
    onMeetingAnalyzed: (data: MeetingAnalyzedEvent) => {
      const dedupKey = `${data.meetingId}:${data.status}:${data.transcriptSegments?.length ?? 0}`;
      if (lastCompletedSyncRef.current === dedupKey) {
        return;
      }
      lastCompletedSyncRef.current = dedupKey;

      setStatus(data.status);
      if (data.notes !== undefined) {
        setNotes(data.notes ?? null);
      }
      if (data.transcriptSegments) {
        setTranscriptSegments(data.transcriptSegments);
      }
      setLiveAnnouncement(
        data.status === 'COMPLETED'
          ? 'Transcrição da audiência concluída em tempo real.'
          : `Status da audiência atualizado para ${data.status}.`,
      );
      // Busca payload completo (speakerSamples, aiTelemetry, mediaUrl) sem duplicar
      void refreshMeetingFromServer(true);
    },
  });

  // WebSocket da análise cruzada do processo vinculado (case.analysis_completed)
  useCaseAnalysisSocket({
    caseId: legalCaseId ?? '',
    enabled: Boolean(legalCaseId),
    onAnalysisCompleted: () => {
      void refreshCaseAnalysis();
    },
  });

  // Sincronização ao reconectar WebSocket enquanto o processamento estiver em curso
  const meetingProcessing = isMeetingInProgress(status);
  useEffect(() => {
    if (isConnected && !prevConnectedRef.current && meetingProcessing) {
      void refreshMeetingFromServer(true);
    }
    prevConnectedRef.current = isConnected;
  }, [isConnected, meetingProcessing, refreshMeetingFromServer]);

  // Fallback de polling (4s) somente enquanto a audiência estiver em processamento ativo
  useEffect(() => {
    if (!meetingProcessing) return;
    const timer = window.setInterval(() => {
      void fetchMeetingById(meetingId)
        .then((data) => {
          const dedupKey = `${data.id}:${data.status}:${data.transcriptSegments?.length ?? 0}`;
          if (
            data.status === 'COMPLETED' &&
            lastCompletedSyncRef.current === dedupKey
          ) {
            return;
          }
          if (data.status === 'COMPLETED') {
            lastCompletedSyncRef.current = dedupKey;
          }
          applyMeetingResponse(data);
        })
        .catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [applyMeetingResponse, meetingId, meetingProcessing]);

  // Fallback de polling (3s) somente enquanto análise do dossiê estiver PENDING/RUNNING
  const isCaseAnalysisRunning =
    caseAnalysis?.status === 'PENDING' || caseAnalysis?.status === 'RUNNING';
  useEffect(() => {
    if (!legalCaseId || !isCaseAnalysisRunning) return;
    const timer = window.setInterval(() => {
      void refreshCaseAnalysis();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [isCaseAnalysisRunning, legalCaseId, refreshCaseAnalysis]);

  const seekTo = useCallback((seconds: number) => {
    activeSampleRef.current = null;
    setActiveSampleSpeakerKey(null);
    const safeSec = Math.max(0, seconds - 2);
    const media = mediaRef.current;
    if (!media) return;
    media.currentTime = safeSec;
    setCurrentTime(safeSec);
    void media.play().catch(() => undefined);
    if (typeof media.scrollIntoView === 'function') {
      media.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  const handlePlaySpeakerSample = useCallback(
    (speakerKey: string, startSeconds: number, endSeconds: number) => {
      const media = mediaRef.current;
      if (!media) return;
      activeSampleRef.current = { speakerKey, endSeconds };
      setActiveSampleSpeakerKey(speakerKey);
      media.currentTime = Math.max(0, startSeconds);
      setCurrentTime(Math.max(0, startSeconds));
      void media.play().catch(() => {
        activeSampleRef.current = null;
        setActiveSampleSpeakerKey(null);
      });
    },
    [],
  );

  const handleStopSpeakerSample = useCallback(() => {
    activeSampleRef.current = null;
    setActiveSampleSpeakerKey(null);
    if (mediaRef.current) {
      mediaRef.current.pause();
    }
  }, []);

  const handleMediaTimeUpdate = useCallback((time: number) => {
    setCurrentTime(time);
    const sample = activeSampleRef.current;
    if (sample && time >= sample.endSeconds) {
      activeSampleRef.current = null;
      setActiveSampleSpeakerKey(null);
      if (mediaRef.current) {
        mediaRef.current.pause();
      }
    }
  }, []);

  // Renovação silenciosa da URL S3 assinada (contrato crítico Fase 6C)
  const mediaRefreshAttemptsRef = useRef(0);
  const isRefreshingMediaUrlRef = useRef(false);

  const handleVideoLoadedMetadata = () => {
    mediaRefreshAttemptsRef.current = 0;
    if (mediaRef.current && Number.isFinite(mediaRef.current.duration)) {
      setMediaDuration(mediaRef.current.duration);
    }
    if (pendingSeekRef.current !== null && mediaRef.current) {
      const target = pendingSeekRef.current;
      pendingSeekRef.current = null;
      mediaRef.current.currentTime = target;
      setCurrentTime(target);
      void mediaRef.current.play().catch(() => undefined);
    }
  };

  const handleMediaPlaybackError = useCallback(() => {
    if (
      !meetingId ||
      isRefreshingMediaUrlRef.current ||
      mediaRefreshAttemptsRef.current >= 2
    ) {
      return;
    }
    const resumeAt = mediaRef.current?.currentTime ?? currentTime;
    mediaRefreshAttemptsRef.current += 1;
    isRefreshingMediaUrlRef.current = true;
    if (Number.isFinite(resumeAt) && resumeAt > 0) {
      pendingSeekRef.current = resumeAt;
    }

    void refreshMeetingMediaUrl(meetingId)
      .then((fresh) => {
        if (fresh.mediaUrl) {
          setVideoUrl(fresh.mediaUrl);
        }
      })
      .catch(() => {
        // Silencioso: se mídia foi expurgada ou rede caiu, não entra em loop
      })
      .finally(() => {
        isRefreshingMediaUrlRef.current = false;
      });
  }, [meetingId, currentTime]);

  const handlePlaybackRateChange = (rate: number) => {
    setPlaybackRate(rate);
    if (mediaRef.current) {
      mediaRef.current.playbackRate = rate;
    }
  };

  const handleSaveHearingLabel = async () => {
    if (!legalCase) return;
    setIsSavingHearingLabel(true);
    try {
      await linkMeetingToCase(meetingId, {
        caseId: legalCase.id,
        hearingLabel: hearingLabel.trim() || null,
      });
    } catch {
      // ignora erro transitório
    } finally {
      setIsSavingHearingLabel(false);
    }
  };

  const handleReprocess = async () => {
    setIsReprocessing(true);
    try {
      await reprocessMeeting(meetingId);
      lastCompletedSyncRef.current = null;
      setStatus('PENDING');
      showToast('Reprocessamento solicitado ao servidor.', 'success');
      await refreshMeetingFromServer(true);
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Não foi possível solicitar reprocessamento.',
        'error',
      );
    } finally {
      setIsReprocessing(false);
    }
  };

  const handleConfirmDeleteMeeting = async () => {
    setIsDeletingMeeting(true);
    try {
      await deleteMeeting(meetingId);
      showToast('Audiência excluída permanentemente (S3 + banco).', 'gold');
      navigate(legalCase ? `/cases/${legalCase.id}` : '/meetings', {
        replace: true,
      });
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Não foi possível excluir a audiência.',
      );
      setIsDeleteModalOpen(false);
    } finally {
      setIsDeletingMeeting(false);
    }
  };

  const timelineSteps = useMemo(
    () =>
      buildForensicTimelineSteps({
        meetingStatus: status,
        mediaType,
        createdAt,
        aiTelemetry,
        transcriptSegmentsCount: transcriptSegments?.length ?? 0,
        humanReviewedSegmentsCount,
        speakerSamples,
        hasLegalCase: Boolean(legalCase),
        caseAnalysis,
        docxExport: docxExportState,
      }),
    [
      aiTelemetry,
      caseAnalysis,
      createdAt,
      docxExportState,
      humanReviewedSegmentsCount,
      legalCase,
      mediaType,
      speakerSamples,
      status,
      transcriptSegments,
    ],
  );

  const isCompleted = status === 'COMPLETED';
  const statusInfo = getMeetingStatusPresentation(status);
  const { summary, keywords } = parseNotes(notes);

  if (isLoading) {
    return <DetailPageSkeleton label="Carregando audiência e linha do tempo" />;
  }

  if (loadError && !createdAt) {
    return (
      <div className="space-y-4">
        <Link
          to="/meetings"
          className="oitiva-focus inline-flex items-center gap-1.5 rounded-lg text-xs font-semibold text-[#5A4D52] transition hover:text-[#1F191C]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Voltar para Audiências
        </Link>
        <ErrorState
          title="Não foi possível carregar a audiência"
          message={loadError}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void refreshMeetingFromServer(false)}
            >
              Tentar novamente
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Barra superior de retorno e ações */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={legalCase ? `/cases/${legalCase.id}` : '/meetings'}
          className="oitiva-focus inline-flex items-center gap-1.5 rounded-lg text-xs font-semibold text-[#5A4D52] transition hover:text-[#6B1D33]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {legalCase
            ? `Voltar ao Processo ${legalCase.cnjNumber || legalCase.title}`
            : 'Voltar para Audiências'}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {legalCase && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsExportModalOpen(true)}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Exportar Word (.docx)
            </Button>
          )}
          {status === 'FAILED' && !mediaPurgedAt && (
            <Button
              variant="secondary"
              size="sm"
              loading={isReprocessing}
              onClick={() => void handleReprocess()}
              leftIcon={
                !isReprocessing ? (
                  <RefreshCw className="h-3.5 w-3.5" />
                ) : undefined
              }
            >
              Reprocessar
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsDeleteModalOpen(true)}
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            className="border-[#9F1239]/25 text-[#9F1239] hover:border-[#9F1239]/40 hover:bg-[#FFF1F2]"
          >
            Excluir (LGPD)
          </Button>
        </div>
      </div>

      {/* Cabeçalho Editorial da Audiência */}
      <Card padding="lg">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            status={mapStatusToBadge(status)}
            label={statusInfo.label}
          />
          {isCompleted &&
            transcriptSegments &&
            transcriptSegments.length > 0 && (
              <StatusBadge
                status={
                  humanReviewedSegmentsCount >= transcriptSegments.length
                    ? 'human_verified'
                    : 'awaiting_review'
                }
                label={
                  humanReviewedSegmentsCount >= transcriptSegments.length
                    ? `Conferida (${humanReviewedSegmentsCount}/${transcriptSegments.length} trechos)`
                    : `Revisão humana: ${humanReviewedSegmentsCount}/${transcriptSegments.length} trechos`
                }
              />
            )}
          <span className="inline-flex items-center gap-1 rounded-md border border-[#E5DEC9] bg-[#F7F4EE] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#3F3539]">
            {mediaType === 'AUDIO' ? (
              <Mic className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Video className="h-3 w-3" aria-hidden="true" />
            )}
            {mediaType === 'AUDIO' ? 'Áudio Direto' : 'Vídeo MP4'}
          </span>
          {legalCase?.isSecretJustice && <StatusBadge status="restricted" />}
          {isDemoMeeting && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF5E6] px-2.5 py-0.5 text-[11px] font-semibold text-[#7C5818] ring-1 ring-inset ring-[#B5893D]/40">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Audiência Demo
            </span>
          )}
        </div>

        <h1 className="font-editorial mt-3 text-2xl font-semibold tracking-tight text-[#1F191C] sm:text-3xl">
          {title}
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#5A4D52]">
          {createdAt && (
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#8B7E83]" aria-hidden="true" />
              Enviada em {formatPtBrDateTime(createdAt)}
            </span>
          )}

          {legalCase && (
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] px-2.5 py-1">
              <Scale className="h-3.5 w-3.5 text-[#6B1D33]" aria-hidden="true" />
              <input
                type="text"
                aria-label="Rótulo do depoimento ou audiência"
                placeholder="Rótulo (ex.: Depoimento Preposto)"
                value={hearingLabel}
                onChange={(e) => setHearingLabel(e.target.value)}
                onBlur={() => void handleSaveHearingLabel()}
                disabled={isSavingHearingLabel}
                className="w-48 bg-transparent text-xs font-medium text-[#1F191C] placeholder:text-[#8B7E83] focus:outline-none sm:w-56"
              />
            </div>
          )}

          {legalCase && (
            <Link
              to={`/cases/${legalCase.id}`}
              className="oitiva-focus inline-flex items-center gap-1 rounded-xl border border-[#DFC99B] bg-[#FBF5E6] px-2.5 py-1 text-xs font-semibold text-[#6B1D33] transition hover:border-[#B5893D]"
            >
              Abrir Dossiê {legalCase.cnjNumber ? `(${legalCase.cnjNumber})` : ''}
            </Link>
          )}

          {isManager && aiTelemetry?.stageTimingsMs?.totalMs && (
            <span className="inline-flex items-center rounded-full border border-[#E5DEC9] bg-[#FAF8F4] px-2.5 py-0.5 font-mono text-[11px] text-[#5A4D52]">
              Pipeline {(aiTelemetry.stageTimingsMs.totalMs / 1000).toFixed(1)}s
            </span>
          )}
        </div>
      </Card>

      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[#9F1239]/25 bg-[#FFF1F2] px-4 py-3 text-sm text-[#9F1239]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{loadError}</span>
        </div>
      )}

      {connectionError && (
        <div
          role="alert"
          className="rounded-xl border border-[#B5893D]/40 bg-[#FFFBEB] px-4 py-3 text-xs font-medium text-[#92400E]"
        >
          {connectionError}
        </div>
      )}

      <section aria-label="Detalhes e linha do tempo da audiência" className="space-y-5">
        {/* Stepper Horizontal Forense Compacto (1 faixa no desktop / pílula recolhida no mobile) */}
        <ForensicProcessingTimeline
          steps={timelineSteps}
          isSocketConnected={isConnected}
          isPollingActive={meetingProcessing || isCaseAnalysisRunning}
          legalCaseId={legalCase?.id ?? null}
          canReprocess={!mediaPurgedAt}
          isReprocessing={isReprocessing}
          onReprocess={() => void handleReprocess()}
          onOpenExportDocx={
            legalCase ? () => setIsExportModalOpen(true) : undefined
          }
          onJumpToSpeakers={
            speakerSamples.length > 0
              ? () =>
                  speakersSectionRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                  })
              : undefined
          }
        />

        {/* Bancada Split-Pane (Coluna Esquerda Sticky: Player + Depoentes | Coluna Direita: Transcrição + Resumo) */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start">
          {/* Coluna Esquerda Sticky */}
          <div className="min-w-0 space-y-5 xl:sticky xl:top-6 xl:col-span-5">
            {/* Player Sincronizado (Áudio-First ou Vídeo MP4) */}
            <section
              aria-label={
                mediaType === 'AUDIO'
                  ? 'Reprodutor de áudio da audiência'
                  : 'Reprodutor de vídeo da audiência'
              }
            >
              <Card padding="none" className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] px-4 py-3">
                  <div className="flex items-center gap-2">
                    {mediaType === 'AUDIO' ? (
                      <Mic
                        className="h-4 w-4 text-[#6B1D33]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Video
                        className="h-4 w-4 text-[#6B1D33]"
                        aria-hidden="true"
                      />
                    )}
                    <h2 className="text-sm font-semibold text-[#1F191C]">
                      {mediaType === 'AUDIO'
                        ? 'Player Sincronizado'
                        : 'Gravação da Audiência'}
                    </h2>
                    {meetingSource && (
                      <span className="rounded-full border border-[#E5DEC9] bg-[#F7F4EE] px-2 py-0.5 text-[10px] font-semibold text-[#5A4D52]">
                        {meetingSource === 'WHATSAPP_AUDIO'
                          ? 'WhatsApp'
                          : meetingSource === 'PHONE_CALL_AUDIO'
                            ? 'Entrevista'
                            : meetingSource === 'AUDIO_UPLOAD'
                              ? 'Áudio Oficial'
                              : meetingSource === 'MANUAL_UPLOAD'
                                ? 'Vídeo MP4'
                                : meetingSource}
                      </span>
                    )}
                  </div>

                  {!mediaPurgedAt && mediaType === 'AUDIO' ? (
                    <div className="flex items-center gap-1">
                      {[1, 1.25, 1.5, 2].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => handlePlaybackRateChange(rate)}
                          className={`oitiva-focus cursor-pointer rounded-lg px-2 py-0.5 font-mono text-[11px] font-semibold transition ${
                            playbackRate === rate
                              ? 'bg-[#6B1D33] text-white'
                              : 'border border-[#E5DEC9] bg-white text-[#5A4D52] hover:bg-[#FAF8F4]'
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>
                  ) : !mediaPurgedAt ? (
                    <span className="text-[11px] text-[#786B70]">
                      Streaming seguro
                    </span>
                  ) : null}
                </div>

                {mediaPurgedAt ? (
                  <div className="bg-[#FAF8F4] p-4">
                    <div className="flex items-start gap-2.5 rounded-xl border border-[#DFC99B] bg-white p-3.5">
                      <ShieldAlert
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#92400E]"
                        aria-hidden="true"
                      />
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-[#1F191C]">
                          Mídia excluída por retenção efêmera; transcrição
                          preservada.
                        </p>
                        <p className="text-[11px] leading-relaxed text-[#5A4D52]">
                          Expurgada em {formatPtBrDateTime(mediaPurgedAt)}
                          {mediaPurgedReason ? ` · ${mediaPurgedReason}` : ''}.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : mediaType === 'AUDIO' ? (
                  <div className="bg-[#FAF8F4] p-4">
                    <div className="space-y-3 rounded-xl border border-[#E5DEC9] bg-white p-4 shadow-2xs">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#5A4D52]">
                        <span className="font-medium text-[#1F191C]">
                          Clique na onda ou em ▶ MM:SS para saltar
                        </span>
                        <span className="font-mono text-[11px] font-semibold tabular-nums text-[#6B1D33]">
                          {Math.floor(currentTime / 60)
                            .toString()
                            .padStart(2, '0')}
                          :
                          {Math.floor(currentTime % 60)
                            .toString()
                            .padStart(2, '0')}
                        </span>
                      </div>

                      {videoUrl && mediaDuration > 0 && (
                        <LiveWaveform
                          variant="light"
                          isPlaying={isMediaPlaying}
                          progress={Math.min(1, currentTime / mediaDuration)}
                          onSeek={(ratio) => {
                            if (mediaRef.current && mediaDuration > 0) {
                              const nextSec = ratio * mediaDuration;
                              mediaRef.current.currentTime = nextSec;
                              setCurrentTime(nextSec);
                            }
                          }}
                          ariaLabel="Linha de onda sincronizada do áudio"
                        />
                      )}

                      {videoUrl ? (
                        <audio
                          ref={(el) => {
                            mediaRef.current = el;
                          }}
                          controls
                          preload="metadata"
                          src={videoUrl}
                          onLoadedMetadata={handleVideoLoadedMetadata}
                          onPlay={() => setIsMediaPlaying(true)}
                          onPause={() => setIsMediaPlaying(false)}
                          onEnded={() => setIsMediaPlaying(false)}
                          onError={handleMediaPlaybackError}
                          onTimeUpdate={(e) =>
                            handleMediaTimeUpdate(e.currentTarget.currentTime)
                          }
                          className="w-full"
                        >
                          Seu navegador não suporta a reprodução de áudio.
                        </audio>
                      ) : (
                        <p className="py-3 text-center text-xs text-[#5A4D52]">
                          Áudio indisponível para reprodução nesta audiência.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#1B090F]">
                    {videoUrl ? (
                      <video
                        ref={(el) => {
                          mediaRef.current = el;
                        }}
                        controls
                        preload="metadata"
                        src={videoUrl}
                        onLoadedMetadata={handleVideoLoadedMetadata}
                        onPlay={() => setIsMediaPlaying(true)}
                        onPause={() => setIsMediaPlaying(false)}
                        onEnded={() => setIsMediaPlaying(false)}
                        onError={handleMediaPlaybackError}
                        onTimeUpdate={(e) =>
                          handleMediaTimeUpdate(e.currentTarget.currentTime)
                        }
                        className="aspect-video w-full"
                      >
                        Seu navegador não suporta a reprodução de vídeo.
                      </video>
                    ) : (
                      <div className="flex aspect-video w-full items-center justify-center text-xs text-[#D6C3C9]">
                        Vídeo indisponível para reprodução nesta audiência.
                      </div>
                    )}
                  </div>
                )}
              </Card>
            </section>

            {/* Painel de Identificação de Depoentes (recolhível quando X/X identificados) */}
            {speakerSamples.length > 0 && (
              <div ref={speakersSectionRef}>
                <SpeakerLabelingPanel
                  key={speakerSamples.map((s) => s.speakerKey).join('|')}
                  meetingId={meetingId}
                  speakerSamples={speakerSamples}
                  caseArea={legalCase?.area ?? null}
                  mediaPurgedAt={mediaPurgedAt}
                  hasMediaUrl={Boolean(videoUrl)}
                  activeSampleSpeakerKey={activeSampleSpeakerKey}
                  onPlaySample={handlePlaySpeakerSample}
                  onStopSample={handleStopSpeakerSample}
                  onSaved={(res) => {
                    setSpeakerLabels(res.speakerLabels);
                    setSpeakerSamples(res.speakerSamples);
                  }}
                />
              </div>
            )}
          </div>

          {/* Coluna Direita: Transcrição Forense + Resumo */}
          <div className="min-w-0 space-y-5 xl:col-span-7">
            {transcriptSegments && transcriptSegments.length > 0 ? (
              <ForensicTranscriptPanel
                meetingId={meetingId}
                segments={transcriptSegments}
                speakerLabels={speakerLabels}
                caseArea={legalCase?.area ?? null}
                currentTime={currentTime}
                highlightedSegmentId={initialSegmentParam}
                transcriptEditsCount={transcriptEditsCount}
                humanReviewedSegmentsCount={humanReviewedSegmentsCount}
                onSeek={seekTo}
                onSegmentUpdated={({
                  segment,
                  transcriptEditsCount: nextEdits,
                  humanReviewedSegmentsCount: nextReviewed,
                }) => {
                  setTranscriptSegments((prev) =>
                    prev
                      ? prev.map((item, idx) => {
                          const itemId =
                            item.id ||
                            item.segmentId ||
                            `S${String(idx + 1).padStart(3, '0')}`;
                          return itemId === segment.id ? segment : item;
                        })
                      : prev,
                  );
                  setTranscriptEditsCount(nextEdits);
                  setHumanReviewedSegmentsCount(nextReviewed);
                }}
              />
            ) : (
              <Card padding="md">
                <div className="mb-3 flex items-center gap-2">
                  <MessageSquareText
                    className="h-5 w-5 text-[#6B1D33]"
                    aria-hidden="true"
                  />
                  <h2 className="font-editorial text-lg font-semibold text-[#1F191C]">
                    Transcrição Sincronizada
                  </h2>
                </div>
                <EmptyState
                  icon={<MessageSquareText className="h-5 w-5" />}
                  title={
                    !isCompleted
                      ? 'Aguardando transcrição do servidor'
                      : 'Transcrição sincronizada indisponível'
                  }
                  description={
                    !isCompleted
                      ? 'A transcrição com diarização e carimbos de tempo aparecerá aqui automaticamente assim que o pipeline concluir.'
                      : 'Esta gravação não possui segmentos sincronizados disponíveis.'
                  }
                />
              </Card>
            )}

            {/* Resumo Objetivo da Audiência & Palavras-chave */}
            <Card padding="md">
              <div className="mb-4 flex items-center gap-2">
                <FileText
                  className="h-5 w-5 text-[#6B1D33]"
                  aria-hidden="true"
                />
                <h2 className="font-editorial text-lg font-semibold text-[#1F191C]">
                  Resumo Objetivo da Audiência &amp; Temas Jurídicos
                </h2>
              </div>

              {!isCompleted ? (
                <p className="text-sm text-[#5A4D52]">
                  Aguardando conclusão da transcrição para geração do resumo
                  objetivo...
                </p>
              ) : summary ? (
                <div className="space-y-4">
                  <p className="rounded-xl border border-[#EFEAE0] bg-[#FAF8F4] p-4 text-sm leading-relaxed text-[#1F191C]">
                    {summary}
                  </p>

                  {keywords.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5A4D52]">
                        <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                        Temas identificados:
                      </span>
                      {keywords.map((keyword, index) => (
                        <span
                          key={`${keyword}-${index}`}
                          className="inline-flex items-center rounded-full bg-[#FBF6EB] px-3 py-1 text-xs font-medium text-[#6B1D33] ring-1 ring-inset ring-[#DFC99B]"
                        >
                          {keyword}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-[#5A4D52]">
                  Nenhum resumo disponível para esta audiência.
                </p>
              )}
            </Card>
          </div>
        </div>
      </section>

      {/* Modal de Exportação Forense Word (.docx) — Operação Independente */}
      {isExportModalOpen && legalCase && (
        <ExportDocxModal
          caseId={legalCase.id}
          caseTitle={legalCase.title}
          isSecretJustice={legalCase.isSecretJustice}
          latestAnalysis={caseAnalysis}
          onClose={() => setIsExportModalOpen(false)}
          onExported={() => {
            setDocxExportState({
              status: 'completed',
              completedAt: new Date().toISOString(),
            });
          }}
        />
      )}

      {/* Modal de Exclusão Permanente (LGPD) */}
      <Modal
        open={isDeleteModalOpen}
        onClose={() => {
          if (!isDeletingMeeting) setIsDeleteModalOpen(false);
        }}
        title="Excluir audiência permanentemente (LGPD)?"
        size="sm"
        preventClose={isDeletingMeeting}
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={isDeletingMeeting}
              onClick={() => setIsDeleteModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              size="sm"
              loading={isDeletingMeeting}
              onClick={() => void handleConfirmDeleteMeeting()}
            >
              Excluir permanentemente
            </Button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-[#5A4D52]">
          Esta ação apagará permanentemente o vídeo ou áudio armazenado no
          Amazon S3, além da transcrição e dos metadados da audiência no banco
          de dados. Esta operação não pode ser desfeita.
        </p>
      </Modal>
    </div>
  );
}
