import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Flame,
  Lightbulb,
  Lock,
  Mail,
  MessageCircle,
  MessageSquareText,
  Mic,
  Play,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Swords,
  Tag,
  Trash2,
  TrendingUp,
  Video,
  Wifi,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  type AnalyzedActionItem,
  type CoachingRewriteItem,
  type DealHealth,
  type DealHealthStatus,
  type HandoffAudit,
  type HandoffPromiseCategory,
  type MeetingAnalysisType,
  type MeetingAnalyzedEvent,
  type MeetingStatus,
  type ObjectionItem,
  type ObjectionSeverity,
  type RiskLevel,
  type ScorecardCriterionResult,
  type TalkMetrics,
  type TranscriptSegment,
  useMeetingSocket,
  type WhatsappKit,
} from '../hooks/useMeetingSocket';
import {
  type AiTelemetry,
  type CitationReviewsMap,
  deleteMeeting,
  extractTypeFromNotes,
  fetchMeetingById,
  type FollowUpEmailStored,
  type FollowUpTone,
  generateFollowUpEmail,
  linkMeetingToCase,
  type MediaType,
  type MeetingDetailResponse,
  type MeetingPlaybookSummary,
  type MeetingSource,
  refreshMeetingMediaUrl,
  reviewMeetingCitation,
  type SpeakerLabelsMap,
  type SpeakerSample,
} from '../services/api';
import {
  ACTION_ITEM_TYPE_LABELS,
  formatPtBrDateTime,
  getMeetingStatusPresentation,
  MEETING_TYPE_LABELS,
  MEETING_TYPE_STYLES,
} from '../utils/meetingLabels';
import { ForensicTranscriptPanel } from './ForensicTranscriptPanel';
import { SpeakerLabelingPanel } from './SpeakerLabelingPanel';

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

const DEAL_HEALTH_META: Record<
  DealHealthStatus,
  { label: string; badgeClass: string; barClass: string }
> = {
  HOT: {
    label: 'Quente',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    barClass: 'bg-emerald-500',
  },
  WARM: {
    label: 'Morno',
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-600/20',
    barClass: 'bg-amber-500',
  },
  AT_RISK: {
    label: 'Em Risco',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    barClass: 'bg-rose-500',
  },
};

const PROMISE_CATEGORY_LABELS: Record<HandoffPromiseCategory, string> = {
  PRAZO: 'Prazo',
  DESCONTO_PRECO: 'Desconto / Preço',
  ESCOPO_ENTREGAVEL: 'Escopo / Entregável',
  INTEGRACAO_TECNICA: 'Integração Técnica',
  OUTRO: 'Outro',
};

const RISK_LEVEL_META: Record<
  RiskLevel,
  { label: string; badgeClass: string }
> = {
  LOW: {
    label: 'Baixo',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  },
  MEDIUM: {
    label: 'Atenção',
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  },
  HIGH: {
    label: 'Alto Risco',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  },
};

type WhatsappTabKey = keyof WhatsappKit;

const WHATSAPP_TABS: Array<{ key: WhatsappTabKey; label: string }> = [
  { key: 'immediateFollowUp', label: 'Pós-Call Imediato' },
  { key: 'followUp48h', label: 'Follow-up 48h' },
  { key: 'audioScript30s', label: 'Roteiro de Áudio (30s)' },
  { key: 'managerDigest', label: 'Resumo pro Gestor' },
];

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
      className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#FBF6EB] px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#6B1D33] ring-1 ring-inset ring-[#DFC99B] transition hover:bg-[#F5EBD6]"
    >
      <Play className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
      {formatMmSs(seconds)}
    </button>
  );
}

// Widgets comerciais legados (Deal Health, Objeções de Vendas, Kit WhatsApp, Scorecard B2B) desativados na Oitiva Jurídica
const SHOW_LEGACY_SALES_WIDGETS = false;

export function MeetingDetail({ meetingId }: MeetingDetailProps) {
  const { user } = useAuth();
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
  const pendingSeekRef = useRef<number | null>(parsedInitialSeek);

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

  const [title, setTitle] = useState('Carregando reunião...');
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [mediaType, setMediaType] = useState<MediaType>('VIDEO');
  const [meetingSource, setMeetingSource] = useState<MeetingSource | null>(null);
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
  const [talkMetrics, setTalkMetrics] = useState<TalkMetrics | null>(null);
  const [dealHealth, setDealHealth] = useState<DealHealth | null>(null);
  const [coachingRewrites, setCoachingRewrites] = useState<
    CoachingRewriteItem[] | null
  >(null);
  const [handoffAudit, setHandoffAudit] = useState<HandoffAudit | null>(null);
  const [whatsappKit, setWhatsappKit] = useState<WhatsappKit | null>(null);
  const [aiTelemetry, setAiTelemetry] = useState<AiTelemetry | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeletingMeeting, setIsDeletingMeeting] = useState(false);
  const [whatsappTab, setWhatsappTab] =
    useState<WhatsappTabKey>('immediateFollowUp');
  const [whatsappDrafts, setWhatsappDrafts] = useState<
    Partial<Record<WhatsappTabKey, string>>
  >({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [speakerLabels, setSpeakerLabels] = useState<SpeakerLabelsMap | null>(
    null,
  );
  const [speakerSamples, setSpeakerSamples] = useState<SpeakerSample[]>([]);
  const [transcriptEditsCount, setTranscriptEditsCount] = useState(0);
  const [humanReviewedSegmentsCount, setHumanReviewedSegmentsCount] =
    useState(0);
  const [citationReviews, setCitationReviews] =
    useState<CitationReviewsMap | null>(null);
  const [busyCitationKey, setBusyCitationKey] = useState<string | null>(null);
  const [activeSampleSpeakerKey, setActiveSampleSpeakerKey] = useState<
    string | null
  >(null);
  const activeSampleRef = useRef<{
    speakerKey: string;
    endSeconds: number;
  } | null>(null);
  const [cachedFollowUp, setCachedFollowUp] =
    useState<FollowUpEmailStored | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const seekTo = useCallback((seconds: number) => {
    // Inicia 2 segundos antes para preservar contexto imediato de pergunta/resposta
    activeSampleRef.current = null;
    setActiveSampleSpeakerKey(null);
    const safeSec = Math.max(0, seconds - 2);
    const media = mediaRef.current;
    if (!media) return;
    media.currentTime = safeSec;
    setCurrentTime(safeSec);
    void media.play().catch(() => {
      // Autoplay pode ser bloqueado se não houver interação prévia
    });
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

  const handleReviewCitation = useCallback(
    async (citationKey: string, verified: boolean) => {
      setBusyCitationKey(citationKey);
      try {
        const res = await reviewMeetingCitation(meetingId, {
          citationKey,
          verified,
        });
        setCitationReviews(res.citationReviews);
      } catch {
        // ignora erro transitório
      } finally {
        setBusyCitationKey(null);
      }
    },
    [meetingId],
  );

  const mediaRefreshAttemptsRef = useRef(0);
  const isRefreshingMediaUrlRef = useRef(false);

  const handleVideoLoadedMetadata = () => {
    mediaRefreshAttemptsRef.current = 0;
    if (pendingSeekRef.current !== null && mediaRef.current) {
      const target = pendingSeekRef.current;
      pendingSeekRef.current = null;
      mediaRef.current.currentTime = target;
      setCurrentTime(target);
      void mediaRef.current.play().catch(() => {
        // Ignora bloqueio de autoplay inicial
      });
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
        setVideoUrl(data.mediaUrl || data.videoUrl || '');
        setMediaType(data.mediaType ?? 'VIDEO');
        setMeetingSource(data.source ?? null);
        setIsDemoMeeting(Boolean(data.isDemo));
        setLegalCase(data.legalCase ?? null);
        setHearingLabel(data.hearingLabel ?? '');
        setMediaPurgedAt(data.mediaPurgedAt ?? null);
        setMediaPurgedReason(data.mediaPurgedReason ?? null);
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
        setSpeakerLabels(data.speakerLabels ?? null);
        setSpeakerSamples(data.speakerSamples ?? []);
        setTranscriptEditsCount(data.transcriptEditsCount ?? 0);
        setHumanReviewedSegmentsCount(data.humanReviewedSegmentsCount ?? 0);
        setCitationReviews(data.citationReviews ?? null);
        setObjections(data.objections ?? null);
        setTalkMetrics(data.talkMetrics ?? null);
        setDealHealth(data.dealHealth ?? null);
        setCoachingRewrites(data.coachingRewrites ?? null);
        setHandoffAudit(data.handoffAudit ?? null);
        setWhatsappKit(data.whatsappKit ?? null);
        setAiTelemetry(data.aiTelemetry ?? null);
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
      if (data.talkMetrics) {
        setTalkMetrics(data.talkMetrics);
      }
      if (data.dealHealth) {
        setDealHealth(data.dealHealth);
      }
      if (data.coachingRewrites) {
        setCoachingRewrites(data.coachingRewrites);
      }
      if (data.handoffAudit) {
        setHandoffAudit(data.handoffAudit);
      }
      if (data.whatsappKit) {
        setWhatsappKit(data.whatsappKit);
      }
      setLiveAnnouncement(
        `Análise da reunião concluída em tempo real. Pontuação de conformidade: ${data.complianceScore} de 100, com ${data.actionItems.length} item(ns) de ação identificados.`,
      );
    },
  });

  const isCompleted = status === 'COMPLETED';
  const statusInfo = getMeetingStatusPresentation(status);
  const { summary, keywords } = parseNotes(notes);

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

  const handleCopyText = async (key: string, text: string) => {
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
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2200);
    }
  };

  const activeWhatsappText =
    whatsappDrafts[whatsappTab] ?? whatsappKit?.[whatsappTab] ?? '';

  const buildHandoffTermText = (): string => {
    if (!handoffAudit) return '';
    const lines = [
      `TERMO DE HANDOFF — ${title}`,
      '',
      `Resumo para Onboarding/CS:`,
      handoffAudit.handoffSummary,
    ];
    if (handoffAudit.promises.length > 0) {
      lines.push('', 'Promessas e Compromissos Auditados:');
      for (const p of handoffAudit.promises) {
        const ts =
          typeof p.timestampSeconds === 'number'
            ? ` [${formatMmSs(p.timestampSeconds)}]`
            : '';
        lines.push(
          `- [${PROMISE_CATEGORY_LABELS[p.category]} | Risco: ${RISK_LEVEL_META[p.riskLevel].label}]${ts} ${p.promise}${p.alertNote ? ` (Obs.: ${p.alertNote})` : ''}`,
        );
      }
    }
    return lines.join('\n');
  };

  const mailtoHref = `mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;

  const handleConfirmDeleteMeeting = async () => {
    setIsDeletingMeeting(true);
    try {
      await deleteMeeting(meetingId);
      navigate('/', { replace: true });
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Não foi possível excluir a reunião.',
      );
      setIsDeleteModalOpen(false);
    } finally {
      setIsDeletingMeeting(false);
    }
  };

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
        className="flex flex-wrap items-center gap-1.5 text-sm text-slate-500"
      >
        {legalCase ? (
          <>
            <Link
              to={`/cases/${legalCase.id}`}
              className="oitiva-focus inline-flex items-center gap-1.5 rounded font-medium text-[#6B1D33] transition hover:text-[#531426]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Voltar ao Processo{' '}
              {legalCase.cnjNumber ? (
                <span className="font-mono text-xs">{legalCase.cnjNumber}</span>
              ) : (
                legalCase.title
              )}
            </Link>
            {legalCase.isSecretJustice && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Segredo de Justiça
              </span>
            )}
          </>
        ) : (
          <Link
            to="/meetings"
            className="oitiva-focus rounded font-medium text-[#5A4D52] transition hover:text-[#6B1D33]"
          >
            Audiências
          </Link>
        )}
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
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF5E6] px-3 py-1 font-mono text-xs font-semibold text-[#6B1D33] ring-1 ring-inset ring-[#DFC99B]">
                    <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    {playbook.methodology} · {playbook.name}
                  </span>
                )}
                {isDemoMeeting && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-600/20">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Demo Pré-Carregada
                  </span>
                )}
              </div>
              {legalCase && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs">
                    <Scale
                      className="h-3.5 w-3.5 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      aria-label="Rótulo do depoimento ou audiência"
                      placeholder="Ex: Depoimento Preposto, Testemunha 1"
                      value={hearingLabel}
                      onChange={(e) => setHearingLabel(e.target.value)}
                      onBlur={() => void handleSaveHearingLabel()}
                      disabled={isSavingHearingLabel}
                      className="w-56 bg-transparent text-xs font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                  <Link
                    to={`/cases/${legalCase.id}`}
                    className="oitiva-focus inline-flex items-center gap-1 rounded-xl border border-[#DFC99B] bg-[#FBF5E6] px-2.5 py-1 text-xs font-semibold text-[#6B1D33] transition hover:bg-[#F5EBD4]"
                  >
                    Abrir Dossiê do Processo
                  </Link>
                </div>
              )}
              {createdAt && (
                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    Enviada em {formatPtBrDateTime(createdAt)}
                  </span>
                  {isManager && aiTelemetry && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] text-slate-600">
                      {aiTelemetry.stageTimingsMs?.totalMs
                        ? `${(aiTelemetry.stageTimingsMs.totalMs / 1000).toFixed(1)}s`
                        : 'IA'}
                      {aiTelemetry.modelId
                        ? ` · ${aiTelemetry.modelId.split('.').pop()?.split(':')[0] ?? aiTelemetry.modelId}`
                        : ''}
                    </span>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isCompleted && (
            <button
              type="button"
              onClick={handleOpenEmailModal}
              className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#6B1D33] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#531426]"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              Gerar e-mail de follow-up
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsDeleteModalOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Excluir reunião (LGPD)
          </button>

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
              {/* Player Executivo (Áudio-First ou Vídeo MP4) */}
              <section
                aria-label={
                  mediaType === 'AUDIO'
                    ? 'Reprodutor de áudio da reunião'
                    : 'Reprodutor de vídeo da reunião'
                }
                className="lg:col-span-2"
              >
                <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      {mediaPurgedAt ? (
                    <div className="bg-amber-50/60 p-6">
                      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-white p-5">
                        <ShieldAlert
                          className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
                          aria-hidden="true"
                        />
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-slate-900">
                            Mídia excluída conforme política de retenção efêmera
                            do processo; transcrição preservada.
                          </p>
                          <p className="text-xs text-slate-600">
                            Expurgada em {formatPtBrDateTime(mediaPurgedAt)}
                            {mediaPurgedReason ? ` · ${mediaPurgedReason}` : ''}.
                            A transcrição sincronizada abaixo permanece íntegra
                            para conferência.
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : mediaType === 'AUDIO' ? (
                        <Mic
                          className="h-4 w-4 text-indigo-600"
                          aria-hidden="true"
                        />
                      ) : (
                        <Video
                          className="h-4 w-4 text-indigo-600"
                          aria-hidden="true"
                        />
                      )}
                      <h2 className="text-sm font-semibold text-slate-800">
                        {mediaType === 'AUDIO'
                          ? 'Player de Áudio Sincronizado'
                          : 'Gravação da Reunião'}
                      </h2>
                      {meetingSource && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                          {meetingSource === 'WHATSAPP_AUDIO'
                            ? 'Áudio WhatsApp'
                            : meetingSource === 'PHONE_CALL_AUDIO'
                              ? 'Ligação'
                              : meetingSource === 'AUDIO_UPLOAD'
                                ? 'Áudio Direto'
                                : meetingSource === 'MANUAL_UPLOAD'
                                  ? 'Vídeo MP4'
                                  : meetingSource}
                        </span>
                      )}
                    </div>
                    {mediaPurgedAt ? (
                    <div className="bg-amber-50/60 p-6">
                      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-white p-5">
                        <ShieldAlert
                          className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
                          aria-hidden="true"
                        />
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-slate-900">
                            Mídia excluída conforme política de retenção efêmera
                            do processo; transcrição preservada.
                          </p>
                          <p className="text-xs text-slate-600">
                            Expurgada em {formatPtBrDateTime(mediaPurgedAt)}
                            {mediaPurgedReason ? ` · ${mediaPurgedReason}` : ''}.
                            A transcrição sincronizada abaixo permanece íntegra
                            para conferência.
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : mediaType === 'AUDIO' ? (
                      <div className="flex items-center gap-1">
                        {[1, 1.25, 1.5, 2].map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => handlePlaybackRateChange(rate)}
                            className={`cursor-pointer rounded-lg px-2 py-1 font-mono text-[11px] font-semibold transition ${
                              playbackRate === rate
                                ? 'bg-[#6B1D33] text-white'
                                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {rate}x
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">
                        Streaming seguro (Amazon S3)
                      </span>
                    )}
                  </div>

                  {mediaPurgedAt ? (
                    <div className="bg-amber-50/60 p-6">
                      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-white p-5">
                        <ShieldAlert
                          className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
                          aria-hidden="true"
                        />
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-slate-900">
                            Mídia excluída conforme política de retenção efêmera
                            do processo; transcrição preservada.
                          </p>
                          <p className="text-xs text-slate-600">
                            Expurgada em {formatPtBrDateTime(mediaPurgedAt)}
                            {mediaPurgedReason ? ` · ${mediaPurgedReason}` : ''}.
                            A transcrição sincronizada abaixo permanece íntegra
                            para conferência.
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : mediaType === 'AUDIO' ? (
                    <div className="bg-slate-50/70 p-6">
                      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                        <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
                          <span className="font-medium text-slate-700">
                            Clique em qualquer pílula ▶ MM:SS para saltar direto
                            ao trecho
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[#6B1D33]">
                            {Math.floor(currentTime / 60)
                              .toString()
                              .padStart(2, '0')}
                            :
                            {Math.floor(currentTime % 60)
                              .toString()
                              .padStart(2, '0')}
                          </span>
                        </div>
                        {videoUrl ? (
                          <audio
                            ref={(el) => {
                              mediaRef.current = el;
                            }}
                            controls
                            preload="metadata"
                            src={videoUrl}
                            onLoadedMetadata={handleVideoLoadedMetadata}
                            onError={handleMediaPlaybackError}
                            onTimeUpdate={(e) =>
                              handleMediaTimeUpdate(e.currentTarget.currentTime)
                            }
                            className="w-full"
                          >
                            Seu navegador não suporta a reprodução de áudio.
                          </audio>
                        ) : (
                          <p className="py-4 text-center text-sm text-slate-500">
                            Áudio indisponível para esta reunião.
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-slate-950">
                      {videoUrl ? (
                        <video
                          ref={(el) => {
                            mediaRef.current = el;
                          }}
                          controls
                          preload="metadata"
                          src={videoUrl}
                          onLoadedMetadata={handleVideoLoadedMetadata}
                          onError={handleMediaPlaybackError}
                          onTimeUpdate={(e) =>
                            handleMediaTimeUpdate(e.currentTarget.currentTime)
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
                  )}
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

            {/* Fase 2: Painel de Identificação Rápida de Depoentes (Amostra 5s + Peso Probatório) */}
            {speakerSamples.length > 0 && (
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
            )}

            {/* Motor Comercial V2 (desativado na Oitiva Jurídica) */}
            {SHOW_LEGACY_SALES_WIDGETS && (dealHealth || talkMetrics) && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {dealHealth && (
                  <section
                    aria-label="Saúde do Deal"
                    className={`rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs ${talkMetrics ? 'lg:col-span-2' : 'lg:col-span-3'}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Flame
                          className="h-5 w-5 text-indigo-600"
                          aria-hidden="true"
                        />
                        <h2 className="text-base font-semibold text-slate-900">
                          Saúde do Deal (Deal Risk)
                        </h2>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${DEAL_HEALTH_META[dealHealth.status].badgeClass}`}
                        >
                          {DEAL_HEALTH_META[dealHealth.status].label}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-950 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-white">
                          <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                          {Math.round(dealHealth.winProbability)}% win prob.
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${DEAL_HEALTH_META[dealHealth.status].barClass}`}
                        style={{
                          width: `${Math.min(100, Math.max(0, dealHealth.winProbability))}%`,
                        }}
                      />
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                          Sinais de Compra ({dealHealth.positiveSignals.length})
                        </h3>
                        {dealHealth.positiveSignals.length === 0 ? (
                          <p className="mt-2 text-xs text-slate-500">
                            Nenhum sinal positivo explícito registrado.
                          </p>
                        ) : (
                          <ul className="mt-2 space-y-1.5">
                            {dealHealth.positiveSignals.map((sig, idx) => (
                              <li
                                key={`pos-${idx}`}
                                className="flex items-start gap-2 text-xs leading-relaxed text-slate-800"
                              >
                                <CheckCircle2
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                                  aria-hidden="true"
                                />
                                <span>{sig}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="rounded-xl border border-rose-100 bg-rose-50/40 p-4">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-rose-800">
                          Red Flags &amp; Riscos ({dealHealth.redFlags.length})
                        </h3>
                        {dealHealth.redFlags.length === 0 ? (
                          <p className="mt-2 text-xs text-slate-500">
                            Nenhuma red flag crítica detectada nesta call.
                          </p>
                        ) : (
                          <ul className="mt-2 space-y-1.5">
                            {dealHealth.redFlags.map((flag, idx) => (
                              <li
                                key={`red-${idx}`}
                                className="flex items-start gap-2 text-xs leading-relaxed text-slate-800"
                              >
                                <AlertTriangle
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
                                  aria-hidden="true"
                                />
                                <span>{flag}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    {dealHealth.mutualActionPlan.length > 0 && (
                      <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                          Plano de Ação Mútuo (Mutual Action Plan)
                        </h3>
                        <ul className="mt-2.5 divide-y divide-slate-200/60">
                          {dealHealth.mutualActionPlan.map((step, idx) => (
                            <li
                              key={`map-${idx}`}
                              className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                            >
                              <div className="flex items-center gap-2">
                                <span
                                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                                    step.owner === 'SELLER'
                                      ? 'bg-indigo-50 text-indigo-700 ring-indigo-600/20'
                                      : 'bg-slate-900 text-white ring-slate-900/10'
                                  }`}
                                >
                                  {step.owner === 'SELLER'
                                    ? 'Vendedor'
                                    : 'Cliente'}
                                </span>
                                <span className="text-xs font-medium text-slate-800">
                                  {step.step}
                                </span>
                              </div>
                              {step.dueDateText && (
                                <span className="font-mono text-[11px] text-slate-500">
                                  Prazo: {step.dueDateText}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </section>
                )}

                {talkMetrics && (
                  <section
                    aria-label="Dinâmica da Call"
                    className={`flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs ${dealHealth ? '' : 'lg:col-span-3'}`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <BarChart3
                            className="h-5 w-5 text-indigo-600"
                            aria-hidden="true"
                          />
                          <h2 className="text-base font-semibold text-slate-900">
                            Dinâmica da Call
                          </h2>
                        </div>
                        <span className="font-mono text-[11px] font-semibold text-slate-500">
                          Talk-to-Listen
                        </span>
                      </div>

                      <div className="mt-5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-indigo-700">
                            Vendedor{' '}
                            <span className="font-mono tabular-nums">
                              {Math.round(talkMetrics.sellerTalkPercent)}%
                            </span>
                          </span>
                          <span className="text-emerald-700">
                            Cliente{' '}
                            <span className="font-mono tabular-nums">
                              {Math.round(talkMetrics.prospectTalkPercent)}%
                            </span>
                          </span>
                        </div>

                        <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full bg-indigo-600 transition-all duration-500"
                            style={{
                              width: `${Math.min(100, Math.max(0, talkMetrics.sellerTalkPercent))}%`,
                            }}
                          />
                          <div
                            className="h-full bg-emerald-500 transition-all duration-500"
                            style={{
                              width: `${Math.min(100, Math.max(0, talkMetrics.prospectTalkPercent))}%`,
                            }}
                          />
                        </div>

                        {talkMetrics.sellerTalkPercent > 60 && (
                          <p className="mt-3 flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                            <AlertTriangle
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
                              aria-hidden="true"
                            />
                            <span>
                              Vendedor falou acima de 60% do tempo. Tente abrir
                              mais espaço para o cliente falar das dores.
                            </span>
                          </p>
                        )}
                      </div>

                      <div className="mt-5 grid grid-cols-2 gap-3">
                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                            Maior Monólogo
                          </div>
                          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-950">
                            {formatMmSs(talkMetrics.longestMonologueSeconds)}
                          </p>
                        </div>

                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                            <MessageSquareText
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            Perguntas Feitas
                          </div>
                          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-950">
                            {talkMetrics.sellerQuestionsCount}
                          </p>
                        </div>
                      </div>
                    </div>

                    {talkMetrics.speakerMapping &&
                      Object.keys(talkMetrics.speakerMapping).length > 0 && (
                        <div className="mt-5 border-t border-slate-100 pt-3">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                            Diarização Identificada
                          </span>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {Object.entries(talkMetrics.speakerMapping).map(
                              ([spk, roleLabel]) => (
                                <span
                                  key={spk}
                                  className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                                >
                                  {spk}: {roleLabel}
                                </span>
                              ),
                            )}
                          </div>
                        </div>
                      )}
                  </section>
                )}
              </div>
            )}

            {/* Fase 2: Transcrição Interativa Jurídica com Edição Inline e Conferência Humana */}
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
              <section
                aria-label="Transcrição sincronizada"
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
              >
                <div className="mb-3 flex items-center gap-2">
                  <MessageSquareText
                    className="h-5 w-5 text-indigo-600"
                    aria-hidden="true"
                  />
                  <h2 className="text-base font-semibold text-slate-900">
                    Transcrição Sincronizada
                  </h2>
                </div>
                {!isCompleted ? (
                  <p className="text-sm text-slate-600">
                    Aguardando transcrição com timestamps pelo pipeline AWS...
                  </p>
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-xs text-slate-500">
                    Esta gravação foi processada antes da sincronização de
                    timestamps por trecho. Novos envios exibirão automaticamente
                    a transcrição clicável aqui.
                  </p>
                )}
              </section>
            )}

            {/* Objeções Comerciais da Reunião (desativado na Oitiva Jurídica) */}
            {SHOW_LEGACY_SALES_WIDGETS && objections && objections.length > 0 && (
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

                        <div className="mt-3 flex justify-end">
                          <Link
                            to={`/roleplay?meetingId=${encodeURIComponent(meetingId)}&objectionIndex=${idx}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                          >
                            <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                            Treinar esta objeção
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Auditoria de Promessas & Handoff (Anti-Churn) */}
            {SHOW_LEGACY_SALES_WIDGETS && handoffAudit && (
              <section
                aria-label="Auditoria de Promessas e Handoff"
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ShieldAlert
                      className="h-5 w-5 text-indigo-600"
                      aria-hidden="true"
                    />
                    <h2 className="text-base font-semibold text-slate-900">
                      Auditoria de Promessas &amp; Handoff (Anti-Churn)
                    </h2>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-600">
                      {handoffAudit.promises.length} promessa(s)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText('handoff-term', buildHandoffTermText())
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                  >
                    {copiedKey === 'handoff-term' ? (
                      <>
                        <Check
                          className="h-3.5 w-3.5 text-emerald-400"
                          aria-hidden="true"
                        />
                        Termo copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copiar Termo de Handoff
                      </>
                    )}
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Resumo para Onboarding / CS
                  </span>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                    {handoffAudit.handoffSummary}
                  </p>
                </div>

                {handoffAudit.promises.length > 0 && (
                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                    {handoffAudit.promises.map((item, idx) => {
                      const riskMeta = RISK_LEVEL_META[item.riskLevel];
                      return (
                        <div
                          key={`promise-${idx}`}
                          className="rounded-xl border border-slate-200/80 bg-white p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white">
                                {PROMISE_CATEGORY_LABELS[item.category]}
                              </span>
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${riskMeta.badgeClass}`}
                              >
                                {riskMeta.label}
                              </span>
                              {item.verified &&
                                (() => {
                                  const citKey = `promise:${idx}`;
                                  const rev = citationReviews?.[citKey];
                                  const isBusyCit = busyCitationKey === citKey;
                                  if (rev?.verified) {
                                    const revDate = rev.reviewedAt
                                      ? new Date(rev.reviewedAt).toLocaleString(
                                          'pt-BR',
                                          {
                                            day: '2-digit',
                                            month: '2-digit',
                                            hour: '2-digit',
                                            minute: '2-digit',
                                          },
                                        )
                                      : '';
                                    return (
                                      <button
                                        type="button"
                                        disabled={isBusyCit}
                                        onClick={() =>
                                          void handleReviewCitation(
                                            citKey,
                                            false,
                                          )
                                        }
                                        title="Clique para desfazer conferência humana"
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-600/25 transition hover:bg-emerald-100 disabled:opacity-50"
                                      >
                                        <CheckCircle2
                                          className="h-3 w-3"
                                          aria-hidden="true"
                                        />
                                        Conferida por {rev.reviewedByName}
                                        {revDate ? ` em ${revDate}` : ''}
                                      </button>
                                    );
                                  }
                                  return (
                                    <>
                                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/25">
                                        <AlertTriangle
                                          className="h-3 w-3"
                                          aria-hidden="true"
                                        />
                                        Ancorada no áudio — conferir
                                      </span>
                                      <button
                                        type="button"
                                        disabled={isBusyCit}
                                        onClick={() =>
                                          void handleReviewCitation(
                                            citKey,
                                            true,
                                          )
                                        }
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50"
                                      >
                                        <CheckCircle2
                                          className="h-3 w-3"
                                          aria-hidden="true"
                                        />
                                        Marcar como conferida
                                      </button>
                                    </>
                                  );
                                })()}
                            </div>
                            {typeof item.timestampSeconds === 'number' && (
                              <TimestampPill
                                seconds={item.timestampSeconds}
                                onSeek={seekTo}
                              />
                            )}
                          </div>
                          <p className="mt-2.5 text-sm font-medium text-slate-900">
                            {item.promise}
                          </p>
                          {item.verbatimQuote && (
                            <blockquote className="mt-2 rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs italic leading-relaxed text-slate-600">
                              &ldquo;{item.verbatimQuote}&rdquo;
                            </blockquote>
                          )}
                          {item.alertNote && (
                            <p className="mt-2 rounded-lg border border-amber-100 bg-amber-50/70 px-3 py-2 text-xs leading-relaxed text-amber-900">
                              <strong className="font-semibold">
                                Alerta CS:{' '}
                              </strong>
                              {item.alertNote}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Coaching: O Que Dizer na Próxima (Rewrite) */}
            {SHOW_LEGACY_SALES_WIDGETS && coachingRewrites && coachingRewrites.length > 0 && (
              <section
                aria-label="Coaching O Que Dizer na Próxima"
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles
                      className="h-5 w-5 text-indigo-600"
                      aria-hidden="true"
                    />
                    <h2 className="text-base font-semibold text-slate-900">
                      Coaching: O Que Dizer na Próxima (Rewrite)
                    </h2>
                  </div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
                    {coachingRewrites.length} momento(s)
                  </span>
                </div>

                <div className="space-y-4">
                  {coachingRewrites.map((rw, idx) => {
                    const copyId = `rewrite-${idx}`;
                    return (
                      <div
                        key={copyId}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-950">
                              {rw.topic}
                            </h3>
                            {typeof rw.timestampSeconds === 'number' && (
                              <TimestampPill
                                seconds={rw.timestampSeconds}
                                onSeek={seekTo}
                              />
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              to={`/roleplay?meetingId=${encodeURIComponent(meetingId)}&topic=${encodeURIComponent(rw.topic)}`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                            >
                              <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                              Treinar esta objeção
                            </Link>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyText(copyId, rw.whatToSayNext)
                              }
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                            >
                            {copiedKey === copyId ? (
                              <>
                                <Check
                                  className="h-3.5 w-3.5 text-emerald-600"
                                  aria-hidden="true"
                                />
                                Script copiado!
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                Copiar script
                              </>
                            )}
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                          <div className="rounded-lg border border-slate-200/80 bg-white p-3">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                              O que você disse
                            </span>
                            <p className="mt-1 text-xs leading-relaxed text-slate-700">
                              &ldquo;{rw.whatYouSaid}&rdquo;
                            </p>
                          </div>

                          <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                              Como responder na próxima
                            </span>
                            <p className="mt-1 text-xs font-medium leading-relaxed text-emerald-950">
                              &ldquo;{rw.whatToSayNext}&rdquo;
                            </p>
                          </div>
                        </div>

                        <p className="mt-2.5 flex items-start gap-1.5 text-xs leading-relaxed text-indigo-900">
                          <Lightbulb
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600"
                            aria-hidden="true"
                          />
                          <span>{rw.rationale}</span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Kit de Fechamento WhatsApp */}
            {SHOW_LEGACY_SALES_WIDGETS && whatsappKit && (
              <section
                aria-label="Kit de Fechamento WhatsApp"
                className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageCircle
                      className="h-5 w-5 text-emerald-600"
                      aria-hidden="true"
                    />
                    <h2 className="text-base font-semibold text-slate-900">
                      Kit de Fechamento WhatsApp
                    </h2>
                  </div>
                  <span className="text-xs text-slate-500">
                    Pronto para editar, copiar ou disparar no WhatsApp
                  </span>
                </div>

                <div
                  role="tablist"
                  aria-label="Mensagens do Kit WhatsApp"
                  className="flex flex-wrap gap-2"
                >
                  {WHATSAPP_TABS.map((tab) => {
                    const active = whatsappTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setWhatsappTab(tab.key)}
                        className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                          active
                            ? 'bg-slate-950 text-white shadow-xs'
                            : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4">
                  <textarea
                    rows={5}
                    aria-label="Texto editável da mensagem de WhatsApp"
                    value={activeWhatsappText}
                    onChange={(e) =>
                      setWhatsappDrafts((prev) => ({
                        ...prev,
                        [whatsappTab]: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm leading-relaxed text-slate-900 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={!activeWhatsappText.trim()}
                    onClick={() =>
                      void handleCopyText(
                        `wa-${whatsappTab}`,
                        activeWhatsappText,
                      )
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    {copiedKey === `wa-${whatsappTab}` ? (
                      <>
                        <Check
                          className="h-3.5 w-3.5 text-emerald-600"
                          aria-hidden="true"
                        />
                        Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copiar texto
                      </>
                    )}
                  </button>

                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(activeWhatsappText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    Abrir no WhatsApp
                  </a>
                </div>
              </section>
            )}

            {/* Resumo Executivo */}
            <section className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-xs">
              <div className="mb-4 flex items-center gap-2">
                <FileText
                  className="h-5 w-5 text-[#6B1D33]"
                  aria-hidden="true"
                />
                <h2 className="font-editorial text-lg font-semibold text-[#1F191C]">
                  Resumo da Audiência &amp; Palavras-chave
                </h2>
              </div>

              {!isCompleted ? (
                <p className="text-sm text-[#5A4D52]">
                  Aguardando geração do resumo e palavras-chave...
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
                        Palavras-chave:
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
            </section>

            {/* Scorecard do Playbook (desativado na Oitiva Jurídica) */}
            {SHOW_LEGACY_SALES_WIDGETS && scorecardResults && scorecardResults.length > 0 && (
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

      {/* Modal de Exclusão Permanente (LGPD) */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B090F]/65 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="lgpd-delete-modal-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h2
              id="lgpd-delete-modal-title"
              className="text-base font-semibold text-slate-950"
            >
              Excluir reunião permanentemente (LGPD)?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Esta ação apagará permanentemente o vídeo e o áudio armazenados no
              Amazon S3, além da transcrição, análise de IA, promessas e itens
              de ação no banco de dados. Esta operação não pode ser desfeita.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeletingMeeting}
                onClick={() => setIsDeleteModalOpen(false)}
                className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingMeeting}
                onClick={() => void handleConfirmDeleteMeeting()}
                className="cursor-pointer rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {isDeletingMeeting ? 'Excluindo...' : 'Excluir permanentemente'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de E-mail de Follow-up em 1 Clique */}
      {isEmailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B090F]/65 p-4 backdrop-blur-xs">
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
