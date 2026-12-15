import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  FileAudio,
  FileVideo,
  Link2,
  ListChecks,
  Mic,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UploadCloud,
  User as UserIcon,
  Video,
  X,
} from 'lucide-react';
import { io } from 'socket.io-client';
import { SlaRoutineCard } from '../components/SlaRoutineCard';
import { useAuth } from '../hooks/useAuth';
import {
  type BotStatus,
  confirmAudioUpload,
  deleteMeeting,
  dispatchMeetingBot,
  fetchMeetings,
  fetchOrganizationMembers,
  fetchPlaybooks,
  importMeetingFromUrl,
  type MeetingListItem,
  type MeetingSource,
  type OrganizationMemberItem,
  type PlaybookItem,
  reprocessMeeting,
  type ReprocessMeetingResponse,
  requestAudioUploadUrl,
  requestUploadUrl,
  uploadVideoToS3,
} from '../services/api';
import { getAccessToken } from '../services/authStorage';
import {
  extractNumericScore,
  formatPtBrDateTime,
  getMeetingStatusPresentation,
  getScoreBadgeClass,
  MEETING_TYPE_LABELS,
  MEETING_TYPE_STYLES,
} from '../utils/meetingLabels';

type StatusFilter = 'ALL' | 'COMPLETED' | 'PROCESSING';
type CaptureModalTab = 'AUDIO' | 'UPLOAD' | 'LINK' | 'BOT';

const VERBAL_CONSENT_SCRIPT =
  'Estou gravando esta conversa para registrar nossos combinados e próximos passos, tudo bem?';

function inferAudioMimeType(file: File): string {
  const raw = (file.type || '').split(';')[0].trim().toLowerCase();
  if (raw && raw.startsWith('audio/')) return raw;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  if (lower.endsWith('.opus')) return 'audio/opus';
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.webm')) return 'audio/webm';
  return 'audio/mpeg';
}

const SOURCE_BADGE_META: Record<
  MeetingSource,
  { label: string; badgeClass: string }
> = {
  AUDIO_UPLOAD: {
    label: 'Áudio Direto',
    badgeClass: 'bg-teal-50 text-teal-700 ring-teal-600/20',
  },
  WHATSAPP_AUDIO: {
    label: 'Áudio WhatsApp',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  },
  PHONE_CALL_AUDIO: {
    label: 'Ligação',
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  },
  BOT_MEET: {
    label: 'Google Meet',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  },
  BOT_ZOOM: {
    label: 'Zoom',
    badgeClass: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  },
  BOT_TEAMS: {
    label: 'Teams',
    badgeClass: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  },
  EXTERNAL_URL: {
    label: 'Link MP4',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  },
  MANUAL_UPLOAD: {
    label: 'Vídeo MP4',
    badgeClass: 'bg-slate-100 text-slate-600 ring-slate-500/15',
  },
};

const ACTIVE_BOT_STATUS_LABELS: Partial<Record<BotStatus, string>> = {
  SCHEDULED: 'Bot agendado',
  JOINING: 'Bot entrando...',
  IN_CALL: 'Bot gravando call',
  PROCESSING_RECORDING: 'Transferindo vídeo',
};

const SOCKET_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

const STATUS_FILTER_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'ALL', label: 'Todas' },
  { value: 'COMPLETED', label: 'Concluídas' },
  { value: 'PROCESSING', label: 'Em processamento' },
];

const PAGE_LIMIT = 20;
const STALE_PENDING_MS = 30 * 60 * 1000;

function isMeetingReprocessable(meeting: MeetingListItem): boolean {
  if (meeting.status === 'FAILED') return true;
  if (meeting.status === 'PENDING') {
    const createdMs = new Date(meeting.createdAt).getTime();
    return Number.isFinite(createdMs) && Date.now() - createdMs >= STALE_PENDING_MS;
  }
  return false;
}

export function MeetingsListPage() {
  const { user } = useAuth();
  const isManager = user?.role === 'MANAGER';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSellerId = searchParams.get('userId') ?? '';

  const [meetings, setMeetings] = useState<MeetingListItem[]>([]);
  const [teamMembers, setTeamMembers] = useState<OrganizationMemberItem[]>([]);
  const [playbooks, setPlaybooks] = useState<PlaybookItem[]>([]);
  const [selectedSellerId, setSelectedSellerId] =
    useState<string>(initialSellerId);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  // Modal Áudio-First (+ Nova Reunião: Áudio/WhatsApp/Ligação [padrão], Vídeo MP4, Link MP4, Bot)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeModalTab, setActiveModalTab] = useState<CaptureModalTab>('AUDIO');
  const [audioSource, setAudioSource] = useState<
    'PHONE_CALL_AUDIO' | 'WHATSAPP_AUDIO' | 'AUDIO_UPLOAD'
  >('PHONE_CALL_AUDIO');
  const [consentScriptCopied, setConsentScriptCopied] = useState(false);
  const [title, setTitle] = useState('');
  const [botMeetingUrl, setBotMeetingUrl] = useState('');
  const [externalRecordingUrl, setExternalRecordingUrl] = useState('');
  const [selectedPlaybookId, setSelectedPlaybookId] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStep, setUploadStep] = useState<string | null>(null);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Ações de exclusão e reprocessamento
  const [deletingTarget, setDeletingTarget] = useState<MeetingListItem | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [reprocessingIds, setReprocessingIds] = useState<
    Record<string, boolean>
  >({});
  const [reuploadContext, setReuploadContext] = useState<{
    meeting: MeetingListItem;
    response: ReprocessMeetingResponse;
  } | null>(null);
  const [reuploadFile, setReuploadFile] = useState<File | null>(null);
  const [isReuploading, setIsReuploading] = useState(false);
  const [reuploadError, setReuploadError] = useState<string | null>(null);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;
    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
      auth: { token },
    });

    socket.on(
      'meeting.bot_status',
      (payload: {
        meetingId: string;
        botStatus: BotStatus;
        status: MeetingListItem['status'];
      }) => {
        setMeetings((prev) =>
          prev.map((m) =>
            m.id === payload.meetingId
              ? { ...m, botStatus: payload.botStatus, status: payload.status }
              : m,
          ),
        );
      },
    );

    return () => {
      socket.disconnect();
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetchPlaybooks()
      .then((list) => {
        if (active) setPlaybooks(list);
      })
      .catch(() => {
        // Falha silenciosa: upload continua funcionando em modo Análise Geral
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isManager) return;
    let active = true;
    fetchOrganizationMembers()
      .then((res) => {
        if (active) setTeamMembers(res.members);
      })
      .catch(() => {
        // Falha silenciosa ao carregar filtro opcional de equipe
      });
    return () => {
      active = false;
    };
  }, [isManager]);

  useEffect(() => {
    let active = true;
    fetchMeetings({
      limit: PAGE_LIMIT,
      ...(selectedSellerId ? { userId: selectedSellerId } : {}),
    })
      .then((page) => {
        if (active) {
          setMeetings(page.items);
          setNextCursor(page.nextCursor);
          setLoadError(null);
        }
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
  }, [selectedSellerId]);

  const handleLoadMore = async () => {
    if (!nextCursor || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const page = await fetchMeetings({
        limit: PAGE_LIMIT,
        cursor: nextCursor,
        ...(selectedSellerId ? { userId: selectedSellerId } : {}),
      });
      setMeetings((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const fresh = page.items.filter((m) => !seen.has(m.id));
        return [...prev, ...fresh];
      });
      setNextCursor(page.nextCursor);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar mais reuniões.',
      );
    } finally {
      setIsLoadingMore(false);
    }
  };

  const closeModal = useCallback(() => {
    if (isUploading) return;
    setIsModalOpen(false);
    setTitle('');
    setBotMeetingUrl('');
    setExternalRecordingUrl('');
    setSelectedFile(null);
    setTitleError(null);
    setFileError(null);
    setUploadError(null);
    setUploadStep(null);
  }, [isUploading]);

  useEffect(() => {
    if (!isModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen, closeModal]);

  const openUploadModal = (initialTab: CaptureModalTab = 'AUDIO') => {
    const defaultPb = playbooks.find((pb) => pb.isDefault);
    setActiveModalTab(initialTab);
    setSelectedPlaybookId(defaultPb ? defaultPb.id : '');
    setTitleError(null);
    setFileError(null);
    setUploadError(null);
    setUploadStep(null);
    setIsModalOpen(true);
  };

  const kpis = useMemo(() => {
    const total = meetings.length;
    const completed = meetings.filter((m) => m.status === 'COMPLETED').length;
    const processing = meetings.filter(
      (m) => m.status !== 'COMPLETED' && m.status !== 'FAILED',
    ).length;

    const scores = meetings
      .filter((m) => m.status === 'COMPLETED')
      .map((m) => extractNumericScore(m.complianceScore))
      .filter((s): s is number => s !== null);

    const averageCompliance =
      scores.length > 0
        ? Math.round(scores.reduce((acc, s) => acc + s, 0) / scores.length)
        : null;

    return { total, completed, processing, averageCompliance };
  }, [meetings]);

  const filteredMeetings = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return meetings.filter((meeting) => {
      const matchesTitle =
        !query || meeting.title.toLowerCase().includes(query);
      if (!matchesTitle) return false;

      if (statusFilter === 'COMPLETED') {
        return meeting.status === 'COMPLETED';
      }
      if (statusFilter === 'PROCESSING') {
        return meeting.status !== 'COMPLETED' && meeting.status !== 'FAILED';
      }
      return true;
    });
  }, [meetings, searchQuery, statusFilter]);

  const handleUploadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setTitleError(null);
    setFileError(null);

    if (!consentConfirmed) {
      setUploadError(
        'Confirme que os participantes foram avisados sobre a gravação desta reunião (LGPD).',
      );
      return;
    }

    if (activeModalTab === 'AUDIO') {
      const trimmedTitle = title.trim();
      let valid = true;
      if (!trimmedTitle || trimmedTitle.length > 200) {
        setTitleError('Informe um título com até 200 caracteres.');
        valid = false;
      }
      if (!selectedFile) {
        setFileError(
          'Selecione um arquivo de áudio (.mp3, .m4a, .ogg, .opus, .wav ou .webm).',
        );
        valid = false;
      } else if (selectedFile.size > 200 * 1024 * 1024) {
        setFileError('O arquivo de áudio ultrapassa o limite de 200 MB.');
        valid = false;
      }
      if (!valid || !selectedFile) return;

      setIsUploading(true);
      try {
        setUploadStep('Gerando URL segura Áudio-First...');
        const mimeType = inferAudioMimeType(selectedFile);
        const { meetingId, uploadUrl, contentType, requiredHeaders } =
          await requestAudioUploadUrl({
            title: trimmedTitle,
            fileSize: selectedFile.size,
            contentType: mimeType,
            source: audioSource,
            recordingConsentConfirmed: true,
            ...(selectedPlaybookId ? { playbookId: selectedPlaybookId } : {}),
          });

        setUploadStep('Enviando áudio diretamente para o Amazon S3...');
        await uploadVideoToS3(
          uploadUrl,
          selectedFile,
          contentType,
          requiredHeaders,
        );

        setUploadStep('Disparando transcrição diarizada (bypass FFmpeg)...');
        await confirmAudioUpload(meetingId);

        setIsModalOpen(false);
        setIsUploading(false);
        setUploadStep(null);
        navigate(`/meetings/${meetingId}`);
      } catch (err) {
        setUploadError(
          err instanceof Error
            ? err.message
            : 'Erro inesperado ao enviar o áudio.',
        );
        setIsUploading(false);
        setUploadStep(null);
      }
      return;
    }

    if (activeModalTab === 'BOT') {
      const trimmedUrl = botMeetingUrl.trim();
      if (!trimmedUrl) {
        setUploadError(
          'Cole o link HTTPS do Google Meet, Zoom ou Microsoft Teams.',
        );
        return;
      }
      setIsUploading(true);
      try {
        setUploadStep('Despachando bot gravador para a call...');
        const dispatched = await dispatchMeetingBot({
          meetingUrl: trimmedUrl,
          recordingConsentConfirmed: true,
          ...(title.trim() ? { title: title.trim() } : {}),
          ...(selectedPlaybookId ? { playbookId: selectedPlaybookId } : {}),
        });
        setIsModalOpen(false);
        setIsUploading(false);
        setUploadStep(null);
        navigate(`/meetings/${dispatched.meetingId}`);
      } catch (err) {
        setUploadError(
          err instanceof Error
            ? err.message
            : 'Erro ao despachar o bot para a reunião.',
        );
        setIsUploading(false);
        setUploadStep(null);
      }
      return;
    }

    if (activeModalTab === 'LINK') {
      const trimmedTitle = title.trim();
      const trimmedLink = externalRecordingUrl.trim();
      if (!trimmedTitle || trimmedTitle.length > 200) {
        setTitleError('Informe um título com até 200 caracteres.');
        return;
      }
      if (!trimmedLink) {
        setUploadError('Cole a URL HTTPS direta do arquivo de gravação .mp4.');
        return;
      }
      setIsUploading(true);
      try {
        setUploadStep('Iniciando transferência segura em stream para o S3...');
        const imported = await importMeetingFromUrl({
          recordingUrl: trimmedLink,
          title: trimmedTitle,
          recordingConsentConfirmed: true,
          ...(selectedPlaybookId ? { playbookId: selectedPlaybookId } : {}),
        });
        setIsModalOpen(false);
        setIsUploading(false);
        setUploadStep(null);
        navigate(`/meetings/${imported.meetingId}`);
      } catch (err) {
        setUploadError(
          err instanceof Error
            ? err.message
            : 'Não foi possível importar o link da gravação.',
        );
        setIsUploading(false);
        setUploadStep(null);
      }
      return;
    }

    const trimmedTitle = title.trim();
    let valid = true;
    if (!trimmedTitle || trimmedTitle.length > 200) {
      setTitleError('Informe um título com até 200 caracteres.');
      valid = false;
    }

    if (!selectedFile) {
      setFileError('Selecione um arquivo de vídeo .mp4.');
      valid = false;
    }

    if (!valid || !selectedFile) return;

    setIsUploading(true);
    try {
      setUploadStep('Gerando URL segura de upload...');
      const { meetingId, uploadUrl, contentType, requiredHeaders } =
        await requestUploadUrl(
          trimmedTitle,
          selectedFile.size,
          selectedPlaybookId || undefined,
          true,
        );

      setUploadStep('Enviando vídeo diretamente para o Amazon S3...');
      await uploadVideoToS3(
        uploadUrl,
        selectedFile,
        contentType,
        requiredHeaders,
      );

      setIsModalOpen(false);
      navigate(`/meetings/${meetingId}`);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Erro inesperado no upload.',
      );
      setIsUploading(false);
      setUploadStep(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;
    setIsDeleting(true);
    setLoadError(null);
    try {
      await deleteMeeting(deletingTarget.id);
      setMeetings((prev) => prev.filter((m) => m.id !== deletingTarget.id));
      setActionNotice(`Reunião "${deletingTarget.title}" excluída.`);
      setDeletingTarget(null);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Não foi possível excluir.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleReprocess = async (meeting: MeetingListItem) => {
    setReprocessingIds((prev) => ({ ...prev, [meeting.id]: true }));
    setLoadError(null);
    setActionNotice(null);
    try {
      const response = await reprocessMeeting(meeting.id);
      setMeetings((prev) =>
        prev.map((m) =>
          m.id === meeting.id
            ? {
                ...m,
                status: 'PENDING',
                createdAt: new Date().toISOString(),
              }
            : m,
        ),
      );
      if (response.mode === 'retriggered') {
        setActionNotice(
          `Reprocessamento iniciado para "${meeting.title}". Acompanhe o status em tempo real.`,
        );
      } else {
        setReuploadFile(null);
        setReuploadError(null);
        setReuploadContext({ meeting, response });
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Não foi possível reprocessar.',
      );
    } finally {
      setReprocessingIds((prev) => ({ ...prev, [meeting.id]: false }));
    }
  };

  const handleReuploadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reuploadContext?.response.uploadUrl || !reuploadFile) {
      setReuploadError('Selecione o arquivo .mp4 para reenviar.');
      return;
    }
    setIsReuploading(true);
    setReuploadError(null);
    try {
      await uploadVideoToS3(
        reuploadContext.response.uploadUrl,
        reuploadFile,
        reuploadContext.response.contentType ?? 'video/mp4',
        reuploadContext.response.requiredHeaders,
      );
      const targetId = reuploadContext.meeting.id;
      setReuploadContext(null);
      navigate(`/meetings/${targetId}`);
    } catch (err) {
      setReuploadError(
        err instanceof Error ? err.message : 'Falha ao reenviar o vídeo.',
      );
      setIsReuploading(false);
    }
  };

  const avgBarColor =
    kpis.averageCompliance === null
      ? 'bg-slate-200'
      : kpis.averageCompliance >= 80
        ? 'bg-emerald-500'
        : kpis.averageCompliance >= 60
          ? 'bg-amber-500'
          : 'bg-rose-500';

  const avgTextColor =
    kpis.averageCompliance === null
      ? 'text-slate-900'
      : kpis.averageCompliance >= 80
        ? 'text-emerald-700'
        : kpis.averageCompliance >= 60
          ? 'text-amber-700'
          : 'text-rose-700';

  return (
    <div className="space-y-8">
      {/* Cabeçalho */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
            Reuniões
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Acompanhe gravações comerciais, análises de conformidade por IA e
            próximos passos em tempo real.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openUploadModal('AUDIO')}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_rgba(15,23,42,0.16)] transition hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Nova Reunião
        </button>
      </header>

      {/* Card de Rotina Diária / SLA de Próximo Passo (< 1h) */}
      <SlaRoutineCard />

      {/* Cards de KPI */}
      <section
        aria-label="Indicadores das reuniões"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300/90 hover:shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Total de Reuniões
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <Video className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-950">
            {isLoading ? '—' : kpis.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Gravações carregadas na conta
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300/90 hover:shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Concluídas
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-950">
            {isLoading ? '—' : kpis.completed}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Prontas com análise da IA
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300/90 hover:shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Em Processamento
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-950">
            {isLoading ? '—' : kpis.processing}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Pipeline de áudio e Bedrock ativo
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300/90 hover:shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Média de Conformidade
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p
            className={`mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums ${avgTextColor}`}
          >
            {isLoading
              ? '—'
              : kpis.averageCompliance !== null
                ? `${kpis.averageCompliance}%`
                : '—'}
          </p>
          {kpis.averageCompliance !== null ? (
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${avgBarColor}`}
                style={{
                  width: `${Math.min(100, Math.max(0, kpis.averageCompliance))}%`,
                }}
              />
            </div>
          ) : (
            <p className="mt-1 text-xs text-slate-500">
              Sem reuniões analisadas ainda
            </p>
          )}
        </div>
      </section>

      {/* Barra de busca e filtro */}
      <section
        aria-label="Filtros de reuniões"
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-sm">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar reunião por título..."
              aria-label="Buscar reunião por título"
              className="h-10 w-full rounded-xl border border-slate-200/90 bg-white pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          {isManager && teamMembers.length > 0 && (
            <select
              aria-label="Filtrar por vendedor"
              value={selectedSellerId}
              onChange={(e) => {
                const nextId = e.target.value;
                setIsLoading(true);
                setSelectedSellerId(nextId);
                if (nextId) {
                  setSearchParams({ userId: nextId }, { replace: true });
                } else {
                  setSearchParams({}, { replace: true });
                }
              }}
              className="h-10 rounded-xl border border-slate-200/90 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-xs transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none sm:w-56"
            >
              <option value="">Todos os vendedores</option>
              {teamMembers.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Filtrar por status"
          className="inline-flex rounded-xl border border-slate-200/90 bg-white p-1 shadow-xs"
        >
          {STATUS_FILTER_OPTIONS.map((option) => {
            const active = statusFilter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(option.value)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-slate-950 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Conteúdo principal */}
      <main aria-label="Lista de reuniões" className="space-y-4">
        {loadError && (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {loadError}
          </div>
        )}

        {actionNotice && (
          <div
            role="status"
            className="flex items-center justify-between gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              {actionNotice}
            </span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              aria-label="Fechar aviso"
              className="cursor-pointer rounded p-1 hover:bg-emerald-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {isLoading ? (
          <div
            role="status"
            aria-live="polite"
            className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs"
          >
            <span className="sr-only">Carregando reuniões...</span>
            <div className="h-16 w-full animate-pulse rounded-xl bg-slate-100" />
            <div className="h-16 w-full animate-pulse rounded-xl bg-slate-100" />
            <div className="h-16 w-full animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : meetings.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <FileVideo className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              Nenhuma reunião enviada ainda
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
              Suba sua primeira gravação em formato .mp4 para gerar
              automaticamente a nota de conformidade, resumo executivo e itens
              de ação.
            </p>
            <button
              type="button"
              onClick={() => openUploadModal('UPLOAD')}
              className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Adicionar primeira reunião
            </button>
          </section>
        ) : filteredMeetings.length === 0 ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center shadow-xs">
            <Search
              className="mx-auto h-8 w-8 text-slate-400"
              aria-hidden="true"
            />
            <h2 className="mt-3 text-sm font-semibold text-slate-900">
              Nenhuma reunião encontrada com os filtros atuais
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Tente limpar a busca ou alternar o filtro de status.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('ALL');
              }}
              className="mt-4 cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Limpar filtros
            </button>
          </section>
        ) : (
          <>
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <ul className="divide-y divide-slate-100">
                {filteredMeetings.map((meeting) => {
                  const statusInfo = getMeetingStatusPresentation(
                    meeting.status,
                  );
                  const numericScore = extractNumericScore(
                    meeting.complianceScore,
                  );
                  const resolvedType =
                    meeting.meetingType ?? meeting.type ?? null;
                  const actionCount = meeting.actionItemsCount ?? 0;
                  const canReprocess = isMeetingReprocessable(meeting);
                  const isReprocessing = Boolean(reprocessingIds[meeting.id]);

                  const statusIconBoxClass =
                    meeting.status === 'COMPLETED'
                      ? 'bg-emerald-50/80 text-emerald-600 border-emerald-200/60'
                      : meeting.status === 'FAILED'
                        ? 'bg-rose-50/80 text-rose-600 border-rose-200/60'
                        : 'bg-amber-50/80 text-amber-600 border-amber-200/60';

                  return (
                    <li
                      key={meeting.id}
                      className="flex flex-col gap-3 px-6 py-4 transition hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <Link
                        to={`/meetings/${meeting.id}`}
                        className="group flex min-w-0 flex-1 items-center gap-3.5"
                      >
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${statusIconBoxClass}`}
                        >
                          <Video className="h-4.5 w-4.5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-semibold text-slate-950 transition group-hover:text-indigo-700">
                              {meeting.title}
                            </p>
                            {meeting.source && SOURCE_BADGE_META[meeting.source] && (
                              <span
                                className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[10.5px] font-semibold ring-1 ring-inset ${SOURCE_BADGE_META[meeting.source].badgeClass}`}
                              >
                                {SOURCE_BADGE_META[meeting.source].label}
                              </span>
                            )}
                            {meeting.botStatus &&
                              ACTIVE_BOT_STATUS_LABELS[meeting.botStatus] && (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
                                  <span
                                    className="relative flex h-1.5 w-1.5"
                                    aria-hidden="true"
                                  >
                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-75" />
                                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-indigo-600" />
                                  </span>
                                  {ACTIVE_BOT_STATUS_LABELS[meeting.botStatus]}
                                </span>
                              )}
                            {resolvedType && (
                              <span
                                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${MEETING_TYPE_STYLES[resolvedType]}`}
                              >
                                {MEETING_TYPE_LABELS[resolvedType]}
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
                              <Calendar
                                className="h-3.5 w-3.5 text-slate-400"
                                aria-hidden="true"
                              />
                              {formatPtBrDateTime(meeting.createdAt)}
                            </span>
                            {actionCount > 0 && (
                              <span className="inline-flex items-center gap-1 text-slate-500">
                                <ListChecks
                                  className="h-3.5 w-3.5 text-slate-400"
                                  aria-hidden="true"
                                />
                                {actionCount}{' '}
                                {actionCount === 1
                                  ? 'item de ação'
                                  : 'itens de ação'}
                              </span>
                            )}
                            {isManager && meeting.owner?.name && (
                              <span className="inline-flex items-center gap-1 text-slate-500">
                                <UserIcon
                                  className="h-3.5 w-3.5 text-slate-400"
                                  aria-hidden="true"
                                />
                                {meeting.owner.name}
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>

                      <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                        <div className="flex items-center gap-2">
                          {numericScore !== null && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ring-1 ring-inset ${getScoreBadgeClass(numericScore)}`}
                            >
                              <ShieldCheck
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              {Math.round(numericScore)}/100
                            </span>
                          )}

                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${statusInfo.badgeClass}`}
                          >
                            {meeting.status === 'COMPLETED' ? (
                              <CheckCircle2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            ) : meeting.status === 'FAILED' ? (
                              <AlertCircle
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            ) : (
                              <span
                                className="relative flex h-2 w-2"
                                aria-hidden="true"
                              >
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                                <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
                              </span>
                            )}
                            {statusInfo.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          {canReprocess && (
                            <button
                              type="button"
                              disabled={isReprocessing}
                              onClick={() => void handleReprocess(meeting)}
                              title="Reprocessar reunião"
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                            >
                              <RotateCcw
                                className={`h-3.5 w-3.5 ${isReprocessing ? 'animate-spin' : ''}`}
                                aria-hidden="true"
                              />
                              {isReprocessing
                                ? 'Reprocessando...'
                                : 'Reprocessar'}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setDeletingTarget(meeting)}
                            aria-label={`Excluir reunião ${meeting.title}`}
                            title="Excluir reunião"
                            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>

                          <Link
                            to={`/meetings/${meeting.id}`}
                            aria-label={`Abrir detalhes de ${meeting.title}`}
                            className="rounded-lg p-1 text-slate-400 transition hover:text-slate-900"
                          >
                            <ChevronRight
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          </Link>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            {nextCursor && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={isLoadingMore}
                  onClick={() => void handleLoadMore()}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLoadingMore
                    ? 'Carregando...'
                    : 'Carregar mais reuniões'}
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Modal Dual-Mode (+ Nova Reunião) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="upload-modal-title"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2
                id="upload-modal-title"
                className="text-lg font-semibold tracking-tight text-slate-950"
              >
                Nova Reunião
              </h2>
              <button
                type="button"
                disabled={isUploading}
                onClick={closeModal}
                aria-label="Fechar janela de envio"
                className="cursor-pointer rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Abas Áudio-First (+ Nova Reunião) */}
            <div
              role="tablist"
              aria-label="Modo de captura da reunião"
              className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 sm:grid-cols-4"
            >
              {(
                [
                  { id: 'AUDIO', label: 'Áudio / WhatsApp', icon: Mic, badge: 'Rec.' },
                  { id: 'UPLOAD', label: 'Vídeo MP4', icon: UploadCloud },
                  { id: 'LINK', label: 'Link MP4', icon: Link2 },
                  { id: 'BOT', label: 'Bot', icon: Bot, badge: 'Opcional' },
                ] as Array<{
                  id: CaptureModalTab;
                  label: string;
                  icon: typeof Mic;
                  badge?: string;
                }>
              ).map((tab) => {
                const TabIcon = tab.icon;
                const active = activeModalTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    disabled={isUploading}
                    onClick={() => {
                      setActiveModalTab(tab.id);
                      setSelectedFile(null);
                      setUploadError(null);
                      setTitleError(null);
                      setFileError(null);
                    }}
                    className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11.5px] font-semibold transition ${
                      active
                        ? 'bg-slate-950 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    <TabIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{tab.label}</span>
                    {tab.badge && (
                      <span
                        className={`hidden rounded px-1 py-0.2 text-[9px] font-bold sm:inline ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={handleUploadSubmit}
              noValidate
              className="space-y-4"
            >
              {activeModalTab === 'AUDIO' && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-indigo-950">
                    <strong>Áudio-First (Recomendado):</strong> Mais rápido, sem
                    robô na sala e compatível com ligações e áudios do WhatsApp
                    (.mp3, .m4a, .ogg, .opus, .wav).
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-700">
                      Origem da gravação
                    </span>
                    <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'PHONE_CALL_AUDIO', label: 'Ligação Gravada' },
                          { id: 'WHATSAPP_AUDIO', label: 'Áudio WhatsApp' },
                          { id: 'AUDIO_UPLOAD', label: 'Reunião Sem Bot' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isUploading}
                          onClick={() => setAudioSource(opt.id)}
                          className={`cursor-pointer rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                            audioSource === opt.id
                              ? 'border-slate-950 bg-slate-950 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeModalTab === 'BOT' && (
                <div>
                  <label
                    htmlFor="bot-meeting-url"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Link do Google Meet, Zoom ou Teams
                  </label>
                  <input
                    id="bot-meeting-url"
                    type="url"
                    required
                    disabled={isUploading}
                    value={botMeetingUrl}
                    onChange={(e) => setBotMeetingUrl(e.target.value)}
                    placeholder="https://meet.google.com/abc-defg-hij"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    O bot entra automaticamente na call, grava e envia o MP4
                    para o pipeline de IA.
                  </p>
                </div>
              )}

              {activeModalTab === 'LINK' && (
                <div>
                  <label
                    htmlFor="external-recording-url"
                    className="block text-sm font-medium text-slate-700"
                  >
                    URL Direta da Gravação (.mp4)
                  </label>
                  <input
                    id="external-recording-url"
                    type="url"
                    required
                    disabled={isUploading}
                    value={externalRecordingUrl}
                    onChange={(e) => setExternalRecordingUrl(e.target.value)}
                    placeholder="https://cdn.exemplo.com/gravacoes/reuniao.mp4"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="meeting-title"
                  className="block text-sm font-medium text-slate-700"
                >
                  {activeModalTab === 'BOT'
                    ? 'Título da Reunião (opcional)'
                    : 'Título da Reunião'}
                </label>
                <input
                  id="meeting-title"
                  type="text"
                  required={activeModalTab !== 'BOT'}
                  maxLength={200}
                  disabled={isUploading}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  aria-invalid={Boolean(titleError)}
                  aria-describedby={
                    titleError ? 'meeting-title-error' : undefined
                  }
                  placeholder="Ex: Demonstração Comercial — Cliente Acme"
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
                {titleError && (
                  <p
                    id="meeting-title-error"
                    className="mt-1.5 text-xs font-medium text-rose-700"
                  >
                    {titleError}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="meeting-playbook"
                  className="block text-sm font-medium text-slate-700"
                >
                  Playbook de Auditoria
                </label>
                <select
                  id="meeting-playbook"
                  disabled={isUploading}
                  value={selectedPlaybookId}
                  onChange={(e) => setSelectedPlaybookId(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                >
                  <option value="">Análise Geral (sem playbook)</option>
                  {playbooks.map((pb) => (
                    <option key={pb.id} value={pb.id}>
                      {pb.name} ({pb.methodology})
                      {pb.isDefault ? ' — Padrão' : ''}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500">
                  O Amazon Bedrock auditará a gravação critério a critério com
                  base no playbook selecionado.
                </p>
              </div>

              {activeModalTab === 'AUDIO' && (
                <div>
                  <span className="block text-sm font-medium text-slate-700">
                    Arquivo de Áudio (.mp3, .m4a, .ogg, .opus, .wav)
                  </span>
                  <label
                    htmlFor="meeting-audio"
                    className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-600/20 hover:border-indigo-400 hover:bg-indigo-50/40"
                  >
                    <FileAudio
                      className="h-7 w-7 text-indigo-600"
                      aria-hidden="true"
                    />
                    <span className="mt-2 text-sm font-medium text-slate-700">
                      {selectedFile
                        ? selectedFile.name
                        : 'Clique para selecionar o arquivo de áudio'}
                    </span>
                    {selectedFile ? (
                      <span className="mt-1 font-mono text-xs tabular-nums text-slate-600">
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                      </span>
                    ) : (
                      <span className="mt-0.5 text-xs text-slate-500">
                        Até 200 MB · Processamento direto sem FFmpeg
                      </span>
                    )}
                    <input
                      id="meeting-audio"
                      type="file"
                      accept="audio/*,.mp3,.m4a,.ogg,.opus,.wav,.webm"
                      disabled={isUploading}
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        setSelectedFile(f);
                        if (f && !title.trim()) {
                          setTitle(f.name.replace(/\.[^.]+$/, ''));
                        }
                      }}
                      className="sr-only"
                    />
                  </label>
                  {fileError && (
                    <p className="mt-1.5 text-xs font-medium text-rose-700">
                      {fileError}
                    </p>
                  )}
                </div>
              )}

              {activeModalTab === 'UPLOAD' && (
                <div>
                  <span className="block text-sm font-medium text-slate-700">
                    Arquivo de Vídeo (.mp4)
                  </span>
                  <label
                    htmlFor="meeting-video"
                    className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center transition focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-600/20 hover:border-indigo-400 hover:bg-indigo-50/40"
                  >
                    <UploadCloud
                      className="h-8 w-8 text-indigo-600"
                      aria-hidden="true"
                    />
                    <span className="mt-2 text-sm font-medium text-slate-700">
                      {selectedFile
                        ? selectedFile.name
                        : 'Clique para selecionar um arquivo .mp4'}
                    </span>
                    {selectedFile && (
                      <span className="mt-1 font-mono text-xs tabular-nums text-slate-600">
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                      </span>
                    )}
                    <input
                      id="meeting-video"
                      type="file"
                      accept="video/mp4"
                      disabled={isUploading}
                      aria-invalid={Boolean(fileError)}
                      aria-describedby={
                        fileError ? 'meeting-video-error' : undefined
                      }
                      onChange={(e) =>
                        setSelectedFile(e.target.files?.[0] ?? null)
                      }
                      className="sr-only"
                    />
                  </label>
                  {fileError && (
                    <p
                      id="meeting-video-error"
                      className="mt-1.5 text-xs font-medium text-rose-700"
                    >
                      {fileError}
                    </p>
                  )}
                </div>
              )}

              {activeModalTab === 'AUDIO' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs text-slate-700">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">
                      Script de aviso verbal (Sem Bot · LGPD)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (navigator.clipboard && window.isSecureContext) {
                          void navigator.clipboard
                            .writeText(VERBAL_CONSENT_SCRIPT)
                            .then(() => {
                              setConsentScriptCopied(true);
                              window.setTimeout(
                                () => setConsentScriptCopied(false),
                                2000,
                              );
                            })
                            .catch(() => undefined);
                        }
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:underline"
                    >
                      {consentScriptCopied ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {consentScriptCopied ? 'Copiado' : 'Copiar script'}
                    </button>
                  </div>
                  <p className="mt-1 italic text-slate-600">
                    “{VERBAL_CONSENT_SCRIPT}”
                  </p>
                </div>
              )}

              <label
                htmlFor="meeting-lgpd-consent"
                className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs leading-relaxed text-slate-700"
              >
                <input
                  id="meeting-lgpd-consent"
                  type="checkbox"
                  checked={consentConfirmed}
                  disabled={isUploading}
                  onChange={(e) => setConsentConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>
                  Confirmo que os participantes foram avisados sobre a gravação
                  desta reunião (LGPD).
                </span>
              </label>

              {uploadError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                >
                  {uploadError}
                </div>
              )}

              {uploadStep && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-medium text-indigo-800"
                >
                  {uploadStep}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={closeModal}
                  className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isUploading}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isUploading
                    ? 'Processando...'
                    : activeModalTab === 'BOT'
                      ? 'Enviar Bot para Call'
                      : activeModalTab === 'LINK'
                        ? 'Importar Gravação'
                        : 'Iniciar Upload'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Reenvio quando vídeo original não existe no S3 */}
      {reuploadContext && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reupload-modal-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h2
              id="reupload-modal-title"
              className="text-base font-semibold text-slate-950"
            >
              Reenviar vídeo para &ldquo;{reuploadContext.meeting.title}&rdquo;
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              O arquivo original não foi encontrado no Amazon S3 (o envio
              anterior foi interrompido). Selecione o vídeo .mp4 para reiniciar
              a análise.
            </p>
            <form onSubmit={handleReuploadSubmit} className="mt-4 space-y-4">
              <label
                htmlFor="reupload-video"
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition hover:border-indigo-400"
              >
                <UploadCloud
                  className="h-7 w-7 text-indigo-600"
                  aria-hidden="true"
                />
                <span className="mt-2 text-xs font-medium text-slate-700">
                  {reuploadFile
                    ? reuploadFile.name
                    : 'Clique para selecionar o arquivo .mp4'}
                </span>
                <input
                  id="reupload-video"
                  type="file"
                  accept="video/mp4"
                  disabled={isReuploading}
                  onChange={(e) => setReuploadFile(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </label>

              {reuploadError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                >
                  {reuploadError}
                </div>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  disabled={isReuploading}
                  onClick={() => setReuploadContext(null)}
                  className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isReuploading}
                  className="cursor-pointer rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {isReuploading ? 'Reenviando...' : 'Reenviar Vídeo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de confirmação de exclusão */}
      {deletingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-meeting-modal-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h2
              id="delete-meeting-modal-title"
              className="text-base font-semibold text-slate-950"
            >
              Excluir reunião &ldquo;{deletingTarget.title}&rdquo;?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Esta ação remove permanentemente o registro da reunião, a nota de
              conformidade e os itens de ação associados.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingTarget(null)}
                className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="cursor-pointer rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {isDeleting ? 'Excluindo...' : 'Confirmar exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
