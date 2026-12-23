import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  FileAudio,
  FileVideo,
  FolderOpen,
  Lock,
  Plus,
  RefreshCw,
  Scale,
  Search,
  Trash2,
  UploadCloud,
  User,
  Video,
  X,
} from 'lucide-react';
import { PlanLimitBanner } from '../components/PlanLimitBanner';
import {
  AnimatedNumber,
  AnimatedTabs,
  Button,
  Card,
  CasesListSkeleton,
  CheckboxField,
  EmptyState,
  ErrorState,
  FieldLabel,
  Input,
  InteractiveDropzone,
  Modal,
  Select,
  SpotlightCard,
  StatusBadge,
  type OitivaBadgeStatus,
  useToast,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import {
  confirmAudioUpload,
  deleteMeeting,
  fetchCases,
  fetchMeetings,
  fetchOrganizationMembers,
  type LegalCaseListItem,
  type MeetingListItem,
  type OrganizationMemberItem,
  PlanLimitError,
  reprocessMeeting,
  requestAudioUploadUrl,
  requestUploadUrl,
  uploadVideoToS3,
} from '../services/api';
import { resolveMeetingCaseLink } from '../utils/meetingCaseLink';
import { formatPtBrDateTime } from '../utils/meetingLabels';

type FilterTab =
  | 'ALL'
  | 'COMPLETED'
  | 'PROCESSING'
  | 'FAILED'
  | 'LINKED'
  | 'UNLINKED';
type SortMode = 'recent' | 'oldest' | 'title';

const MAX_VIDEO_SIZE_BYTES = 2 * 1024 * 1024 * 1024;
const MAX_AUDIO_SIZE_BYTES = 200 * 1024 * 1024;

function isAudioFile(file: File): boolean {
  if (file.type.startsWith('audio/')) return true;
  return /\.(mp3|m4a|ogg|opus|wav|aac)$/i.test(file.name);
}

function inferMimeType(file: File): string {
  const raw = (file.type || '').split(';')[0].trim().toLowerCase();
  if (raw && (raw.startsWith('audio/') || raw.startsWith('video/'))) {
    return raw;
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  if (lower.endsWith('.opus')) return 'audio/opus';
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.webm')) return 'video/webm';
  return 'video/mp4';
}

function mapMeetingBadge(status: MeetingListItem['status']): {
  badge: OitivaBadgeStatus;
  label: string;
} {
  switch (status) {
    case 'COMPLETED':
      return { badge: 'completed', label: 'Transcrita' };
    case 'FAILED':
      return { badge: 'failed', label: 'Falhou' };
    case 'PENDING':
      return { badge: 'pending', label: 'Na fila' };
    default:
      return { badge: 'processing', label: 'Em processamento' };
  }
}

export function MeetingsListPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const isManager = user?.role === 'MANAGER';

  const [meetings, setMeetings] = useState<MeetingListItem[]>([]);
  const [cases, setCases] = useState<LegalCaseListItem[]>([]);
  const [members, setMembers] = useState<OrganizationMemberItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filtros
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedLawyerId, setSelectedLawyerId] = useState('');
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  // Modal de envio de audiência
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCaseId, setUploadCaseId] = useState('');
  const [uploadHearingLabel, setUploadHearingLabel] = useState('');
  const [consentConfirmed, setConsentConfirmed] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStep, setUploadStep] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [planLimitError, setPlanLimitError] = useState<PlanLimitError | null>(
    null,
  );

  // Ações por item
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingDeleteItem, setPendingDeleteItem] =
    useState<MeetingListItem | null>(null);

  const loadInitial = useCallback(async () => {
    setError(null);
    try {
      const [meetingsPage, casesList] = await Promise.all([
        fetchMeetings({
          limit: 30,
          userId: selectedLawyerId || undefined,
        }),
        fetchCases().catch(() => [] as LegalCaseListItem[]),
      ]);
      setMeetings(meetingsPage.items);
      setNextCursor(meetingsPage.nextCursor);
      setCases(casesList);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar as audiências.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [selectedLawyerId]);

  useEffect(() => {
    let active = true;
    fetchMeetings({
      limit: 30,
      userId: selectedLawyerId || undefined,
    })
      .then((page) => {
        if (!active) return;
        setMeetings(page.items);
        setNextCursor(page.nextCursor);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar as audiências.',
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    fetchCases()
      .then((list) => {
        if (!active) return;
        setCases(list);
      })
      .catch(() => undefined);

    if (isManager) {
      fetchOrganizationMembers()
        .then((res) => {
          if (active) setMembers(res.members);
        })
        .catch(() => undefined);
    }

    return () => {
      active = false;
    };
  }, [isManager, selectedLawyerId]);

  useEffect(() => {
    if (!isUploadOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isUploading) {
        setIsUploadOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isUploadOpen, isUploading]);

  const casesById = useMemo(() => {
    const map = new Map<string, LegalCaseListItem>();
    for (const c of cases) map.set(c.id, c);
    return map;
  }, [cases]);

  const kpis = useMemo(() => {
    const total = meetings.length;
    const completed = meetings.filter((m) => m.status === 'COMPLETED').length;
    const processing = meetings.filter(
      (m) =>
        m.status === 'PENDING' ||
        m.status === 'PROCESSING' ||
        m.status === 'EXTRACTING_AUDIO' ||
        m.status === 'ANALYZING',
    ).length;
    const failed = meetings.filter((m) => m.status === 'FAILED').length;
    const linked = meetings.filter((m) =>
      Boolean(resolveMeetingCaseLink(m, casesById)),
    ).length;
    return { total, completed, processing, failed, linked };
  }, [casesById, meetings]);

  const hasActiveFilters = Boolean(
    search.trim() ||
      selectedLawyerId ||
      selectedCaseId ||
      activeTab !== 'ALL' ||
      sortMode !== 'recent',
  );

  const handleClearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setSelectedLawyerId('');
    setSelectedCaseId('');
    setSortMode('recent');
    setActiveTab('ALL');
  };

  const filteredMeetings = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const list = meetings.filter((m) => {
      if (activeTab === 'COMPLETED' && m.status !== 'COMPLETED') return false;
      if (
        activeTab === 'PROCESSING' &&
        m.status !== 'PENDING' &&
        m.status !== 'PROCESSING' &&
        m.status !== 'EXTRACTING_AUDIO' &&
        m.status !== 'ANALYZING'
      ) {
        return false;
      }
      if (activeTab === 'FAILED' && m.status !== 'FAILED') return false;
      const linkedCase = resolveMeetingCaseLink(m, casesById);
      if (activeTab === 'LINKED' && !linkedCase) return false;
      if (activeTab === 'UNLINKED' && linkedCase) return false;

      if (selectedCaseId) {
        if ((linkedCase?.id ?? '') !== selectedCaseId) return false;
      }

      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        (m.hearingLabel ?? '').toLowerCase().includes(q) ||
        (linkedCase?.title ?? '').toLowerCase().includes(q) ||
        (linkedCase?.cnjNumber ?? '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'title') {
        return a.title.localeCompare(b.title, 'pt-BR');
      }
      const timeA = new Date(a.createdAt).getTime();
      const timeB = new Date(b.createdAt).getTime();
      return sortMode === 'oldest' ? timeA - timeB : timeB - timeA;
    });
  }, [
    activeTab,
    casesById,
    debouncedSearch,
    meetings,
    selectedCaseId,
    sortMode,
  ]);

  const handleLoadMore = async () => {
    if (!nextCursor || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const page = await fetchMeetings({
        cursor: nextCursor,
        limit: 30,
        userId: selectedLawyerId || undefined,
      });
      setMeetings((prev) => [...prev, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao carregar mais audiências.',
        'error',
      );
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleUploadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setPlanLimitError(null);

    if (!uploadFile) {
      setUploadError(
        'Selecione um arquivo de vídeo (.mp4, .webm) ou áudio (.mp3, .m4a, .ogg, .wav).',
      );
      return;
    }
    const audio = isAudioFile(uploadFile);
    if (audio && uploadFile.size > MAX_AUDIO_SIZE_BYTES) {
      setUploadError('O arquivo de áudio ultrapassa o limite de 200 MB.');
      return;
    }
    if (!audio && uploadFile.size > MAX_VIDEO_SIZE_BYTES) {
      setUploadError('O arquivo de vídeo ultrapassa o limite de 2 GB.');
      return;
    }
    if (!consentConfirmed) {
      setUploadError(
        'Confirme a base legal de tratamento/sigilo processual (LGPD) antes de enviar.',
      );
      return;
    }

    const resolvedTitle =
      uploadTitle.trim() ||
      uploadFile.name.replace(/\.[^.]+$/, '') ||
      'Audiência de Instrução';

    setIsUploading(true);
    try {
      const mimeType = inferMimeType(uploadFile);
      setUploadStep('Gerando endereço seguro de envio...');

      if (audio) {
        const uploadData = await requestAudioUploadUrl({
          title: resolvedTitle,
          fileSize: uploadFile.size,
          contentType: mimeType,
          source: 'AUDIO_UPLOAD',
          recordingConsentConfirmed: true,
          caseId: uploadCaseId || undefined,
          hearingLabel: uploadHearingLabel.trim() || undefined,
        });

        setUploadStep('Enviando áudio para nuvem criptografada...');
        await uploadVideoToS3(
          uploadData.uploadUrl,
          uploadFile,
          uploadData.contentType ?? mimeType,
          uploadData.requiredHeaders,
        );

        setUploadStep('Iniciando transcrição com diarização jurídica...');
        await confirmAudioUpload(uploadData.meetingId);

        showToast('Audiência enviada e em transcrição.', 'success');
        setIsUploadOpen(false);
        navigate(`/meetings/${uploadData.meetingId}`);
      } else {
        const uploadData = await requestUploadUrl(
          resolvedTitle,
          uploadFile.size,
          undefined,
          true,
          {
            caseId: uploadCaseId || undefined,
            hearingLabel: uploadHearingLabel.trim() || undefined,
            contentType: mimeType,
          },
        );

        setUploadStep('Enviando vídeo para nuvem criptografada...');
        await uploadVideoToS3(
          uploadData.uploadUrl,
          uploadFile,
          uploadData.contentType ?? mimeType,
          uploadData.requiredHeaders,
        );

        showToast('Vídeo da audiência enviado para processamento.', 'success');
        setIsUploadOpen(false);
        navigate(`/meetings/${uploadData.meetingId}`);
      }
    } catch (err) {
      if (err instanceof PlanLimitError) {
        setPlanLimitError(err);
      } else {
        setUploadError(
          err instanceof Error
            ? err.message
            : 'Não foi possível enviar a audiência no momento.',
        );
      }
    } finally {
      setIsUploading(false);
      setUploadStep(null);
    }
  };

  const handleDelete = async (item: MeetingListItem) => {
    setBusyId(item.id);
    try {
      await deleteMeeting(item.id);
      setMeetings((prev) => prev.filter((m) => m.id !== item.id));
      showToast('Audiência removida com sucesso.', 'gold');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao excluir audiência.',
        'error',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleReprocess = async (item: MeetingListItem) => {
    setBusyId(item.id);
    try {
      await reprocessMeeting(item.id);
      showToast('Reprocessamento solicitado.', 'success');
      await loadInitial();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao reprocessar audiência.',
        'error',
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-w-0 space-y-6">
      {/* Cabeçalho */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B5893D]">
            Central de Prova Oral
          </p>
          <h1 className="font-editorial mt-1 text-3xl font-semibold tracking-tight text-[#1F191C]">
            Todas as Audiências
          </h1>
          <p className="mt-1 text-sm text-[#5A4D52]">
            Acompanhe gravações enviadas, status real de transcrição, rotulação
            de depoentes e vínculo aos processos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/cases"
            className="oitiva-focus oitiva-press inline-flex h-9.5 items-center gap-2 rounded-xl border border-[#DFC99B] bg-[#FBF5E6] px-4 text-xs font-semibold text-[#6B1D33] shadow-2xs transition hover:border-[#B5893D] sm:text-[13px]"
          >
            <Scale className="h-4 w-4 text-[#B5893D]" aria-hidden="true" />
            Ver Processos
          </Link>
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              setUploadError(null);
              setPlanLimitError(null);
              setIsUploadOpen(true);
            }}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Enviar Audiência
          </Button>
        </div>
      </header>

      {/* 4 KPIs Jurídicos Clicáveis (Paleta Oitiva) */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          {
            label: 'TOTAL DE AUDIÊNCIAS',
            value: kpis.total,
            icon: Video,
            chipClass: 'bg-[#F7F4EE] text-[#6B1D33]',
            valueClass: 'text-[#1F191C]',
            selected: activeTab === 'ALL',
            onClick: () => setActiveTab('ALL'),
          },
          {
            label: 'TRANSCRITAS',
            value: kpis.completed,
            icon: CheckCircle2,
            chipClass: 'bg-emerald-50 text-[#1F6F50]',
            valueClass: 'text-[#1F6F50]',
            selected: activeTab === 'COMPLETED',
            onClick: () =>
              setActiveTab((prev) => (prev === 'COMPLETED' ? 'ALL' : 'COMPLETED')),
          },
          {
            label: 'EM PROCESSAMENTO',
            value: kpis.processing,
            icon: Clock,
            chipClass: 'bg-[#FBF6EB] text-[#B5893D]',
            valueClass: 'text-[#8C6520]',
            selected: activeTab === 'PROCESSING',
            onClick: () =>
              setActiveTab((prev) =>
                prev === 'PROCESSING' ? 'ALL' : 'PROCESSING',
              ),
          },
          {
            label: 'VINCULADAS A PROCESSOS',
            value: kpis.linked,
            icon: Scale,
            chipClass: 'bg-[#6B1D33]/10 text-[#6B1D33]',
            valueClass: 'text-[#6B1D33]',
            selected: activeTab === 'LINKED',
            onClick: () =>
              setActiveTab((prev) => (prev === 'LINKED' ? 'ALL' : 'LINKED')),
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <SpotlightCard
              key={kpi.label}
              selected={kpi.selected}
              onClick={kpi.onClick}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  kpi.onClick();
                }
              }}
              className="oitiva-focus cursor-pointer p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 break-words text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#5A4D52] sm:text-[11px] sm:tracking-[0.12em]">
                  {kpi.label}
                </p>
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg sm:h-8 sm:w-8 ${kpi.chipClass}`}
                >
                  <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                </span>
              </div>
              <p
                className={`mt-2.5 font-mono text-2xl font-bold tabular-nums ${kpi.valueClass}`}
              >
                <AnimatedNumber value={kpi.value} />
              </p>
            </SpotlightCard>
          );
        })}
      </section>

      {/* Filtros & AnimatedTabs */}
      <Card padding="sm" className="space-y-3">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8D8186]"
              aria-hidden="true"
            />
            <Input
              id="hearings-search"
              name="hearingsSearch"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por título, rótulo, processo ou CNJ..."
              className="pl-10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {cases.length > 0 && (
              <Select
                id="hearings-case-filter"
                name="caseIdFilter"
                aria-label="Filtrar por processo"
                value={selectedCaseId}
                onChange={(e) => setSelectedCaseId(e.target.value)}
                className="w-full sm:w-52"
              >
                <option value="">Todos os processos</option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.cnjNumber ? `${c.cnjNumber} — ${c.title}` : c.title}
                  </option>
                ))}
              </Select>
            )}

            {isManager && members.length > 0 && (
              <Select
                id="hearings-lawyer-filter"
                name="lawyerId"
                aria-label="Filtrar por advogado"
                value={selectedLawyerId}
                onChange={(e) => setSelectedLawyerId(e.target.value)}
                className="w-full sm:w-44"
              >
                <option value="">Todos os advogados</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            )}

            <Select
              id="hearings-sort"
              name="hearingsSort"
              aria-label="Ordenar audiências"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="w-full sm:w-40"
            >
              <option value="recent">Mais recentes</option>
              <option value="oldest">Mais antigas</option>
              <option value="title">Ordem alfabética</option>
            </Select>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearFilters}
                leftIcon={<X className="h-3.5 w-3.5" />}
              >
                Limpar filtros
              </Button>
            )}
          </div>
        </div>

        <div className="-mx-1 overflow-x-auto px-1 pb-0.5">
          <AnimatedTabs<FilterTab>
            ariaLabel="Filtrar audiências por status"
            size="sm"
            value={activeTab}
            onChange={setActiveTab}
            layoutId="hearings-filter-tabs"
            items={[
              { id: 'ALL', label: 'Todas', count: kpis.total },
              { id: 'COMPLETED', label: 'Transcritas', count: kpis.completed },
              {
                id: 'PROCESSING',
                label: 'Em processamento',
                count: kpis.processing,
              },
              ...(kpis.failed > 0
                ? [{ id: 'FAILED' as const, label: 'Falhas', count: kpis.failed }]
                : []),
              {
                id: 'UNLINKED',
                label: 'Sem processo',
                count: Math.max(0, kpis.total - kpis.linked),
              },
            ]}
          />
        </div>
      </Card>

      {error && (
        <ErrorState
          title="Erro ao carregar audiências"
          message={error}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadInitial()}
            >
              Tentar novamente
            </Button>
          }
        />
      )}

      {/* Listagem */}
      <Card padding="none" className="overflow-hidden">
        {isLoading ? (
          <div className="p-6">
            <CasesListSkeleton />
          </div>
        ) : filteredMeetings.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Video className="h-6 w-6" />}
              title={
                meetings.length === 0
                  ? 'Nenhuma audiência enviada ainda'
                  : 'Nenhuma audiência corresponde aos filtros'
              }
              description={
                meetings.length === 0
                  ? 'Envie gravações do PJe Mídias, Teams ou áudios de audiência (.mp4, .mp3, .m4a, .ogg) para transcrever com diarização e vincular a um processo.'
                  : 'Tente ajustar o termo de busca, o filtro de processo ou a aba de status selecionada.'
              }
              action={
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {meetings.length > 0 && hasActiveFilters && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleClearFilters}
                    >
                      Limpar filtros
                    </Button>
                  )}
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setUploadError(null);
                      setPlanLimitError(null);
                      setIsUploadOpen(true);
                    }}
                    leftIcon={<UploadCloud className="h-4 w-4" />}
                  >
                    {meetings.length === 0
                      ? 'Enviar primeira audiência'
                      : 'Enviar nova audiência'}
                  </Button>
                  <Link
                    to="/cases"
                    className="oitiva-focus inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DFC99B] bg-[#FBF5E6] px-3 text-xs font-semibold text-[#6B1D33] transition hover:border-[#B5893D]"
                  >
                    <FolderOpen className="h-3.5 w-3.5 text-[#B5893D]" aria-hidden="true" />
                    Ir para Processos
                  </Link>
                </div>
              }
            />
          </div>
        ) : (
          <ul className="divide-y divide-[#EFEAE0]">
            {filteredMeetings.map((item) => {
              const st = mapMeetingBadge(item.status);
              const linkedCase = resolveMeetingCaseLink(item, casesById);
              const isAudio = item.mediaType === 'AUDIO';

              return (
                <li
                  key={item.id}
                  className="flex flex-col gap-3 px-5 py-4 transition hover:bg-[#FAF8F4] sm:flex-row sm:items-center sm:justify-between sm:px-6"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/meetings/${item.id}`}
                        className="oitiva-focus inline-flex min-w-0 items-center gap-2 rounded text-sm font-semibold text-[#1F191C] transition hover:text-[#6B1D33]"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F7F4EE] text-[#6B1D33]">
                          {isAudio ? (
                            <FileAudio className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <FileVideo className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </span>
                        <span className="truncate">{item.title}</span>
                      </Link>

                      <StatusBadge status={st.badge} label={st.label} />

                      {item.isDemo && (
                        <span className="inline-flex items-center rounded-full bg-[#FBF6EB] px-2 py-0.5 text-[10.5px] font-semibold text-[#7C5818] ring-1 ring-[#DFC99B]">
                          Demo TRT-15
                        </span>
                      )}

                      {item.mediaPurgedAt && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#F3EFE6] px-2 py-0.5 text-[10.5px] font-medium text-[#5A4D52]">
                          Mídia expurgada (LGPD)
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5A4D52]">
                      {linkedCase ? (
                        <Link
                          to={`/cases/${linkedCase.id}`}
                          className="oitiva-focus inline-flex items-center gap-1 rounded-full bg-[#6B1D33]/8 px-2.5 py-0.5 text-[11px] font-semibold text-[#6B1D33] transition hover:bg-[#6B1D33]/15"
                        >
                          {linkedCase.isSecretJustice ? (
                            <Lock className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <Scale className="h-3 w-3" aria-hidden="true" />
                          )}
                          {linkedCase.cnjNumber || linkedCase.title}
                        </Link>
                      ) : (
                        <span className="text-[11px] text-[#8D8186]">
                          Sem processo vinculado
                        </span>
                      )}

                      {item.owner && (
                        <span className="inline-flex items-center gap-1 text-[11px]">
                          <User className="h-3 w-3 text-[#8D8186]" aria-hidden="true" />
                          {item.owner.name}
                        </span>
                      )}

                      <span className="font-mono text-[11px] text-[#8D8186]">
                        {formatPtBrDateTime(item.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {item.status === 'FAILED' && !item.mediaPurgedAt && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busyId === item.id}
                        onClick={() => void handleReprocess(item)}
                        leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                      >
                        Reprocessar
                      </Button>
                    )}

                    <Link
                      to={`/meetings/${item.id}`}
                      className="oitiva-focus oitiva-press inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5DDD0] bg-white px-3 text-xs font-semibold text-[#1F191C] transition hover:border-[#6B1D33] hover:text-[#6B1D33]"
                    >
                      Abrir
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>

                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => setPendingDeleteItem(item)}
                      aria-label={`Excluir audiência ${item.title}`}
                      className="oitiva-focus cursor-pointer rounded-lg p-1.5 text-[#8D8186] transition hover:bg-[#FFF1F2] hover:text-[#9F1239] disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {nextCursor && (
          <div className="border-t border-[#EFEAE0] px-6 py-4 text-center">
            <Button
              variant="outline"
              size="sm"
              loading={isLoadingMore}
              onClick={() => void handleLoadMore()}
            >
              Carregar mais audiências
            </Button>
          </div>
        )}
      </Card>

      {/* Modal de confirmação de exclusão */}
      <Modal
        open={Boolean(pendingDeleteItem)}
        onClose={() => {
          if (!busyId) setPendingDeleteItem(null);
        }}
        title="Excluir audiência permanentemente?"
        subtitle="Esta ação remove o arquivo de mídia do armazenamento criptografado e a transcrição associada."
        size="sm"
        preventClose={Boolean(busyId)}
      >
        {pendingDeleteItem && (
          <div className="space-y-4">
            <p className="rounded-xl border border-[#E5DDD0] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-medium text-[#1F191C]">
              {pendingDeleteItem.title}
            </p>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={Boolean(busyId)}
                onClick={() => setPendingDeleteItem(null)}
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                size="sm"
                loading={busyId === pendingDeleteItem.id}
                onClick={() => {
                  const target = pendingDeleteItem;
                  void handleDelete(target).finally(() =>
                    setPendingDeleteItem(null),
                  );
                }}
              >
                Confirmar exclusão
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Enviar Audiência (Design System Oitiva) */}
      <Modal
        open={isUploadOpen}
        onClose={() => {
          if (!isUploading) setIsUploadOpen(false);
        }}
        title="Enviar Gravação de Audiência"
        subtitle="Vídeo do PJe Mídias/Teams (.mp4, .webm) ou áudio direto (.mp3, .m4a, .ogg, .wav)."
        size="md"
        preventClose={isUploading}
      >
        {planLimitError && (
          <div className="mb-4">
            <PlanLimitBanner error={planLimitError} />
          </div>
        )}

        {uploadError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-[#9F1239]/25 bg-[#FFF1F2] px-3.5 py-2.5 text-xs font-medium text-[#9F1239]"
          >
            {uploadError}
          </div>
        )}

        <form
          onSubmit={(e) => void handleUploadSubmit(e)}
          className="space-y-4"
        >
          <InteractiveDropzone
            inputId="modal-hearing-file"
            file={uploadFile}
            disabled={isUploading}
            accept="video/mp4,video/webm,audio/*,.mp4,.webm,.mp3,.m4a,.ogg,.opus,.wav"
            label="Arraste o vídeo ou áudio da audiência aqui"
            helperText="Vídeo até 2 GB · Áudio direto até 200 MB"
            onFileSelect={(picked) => {
              setUploadFile(picked);
              if (picked && !uploadTitle.trim()) {
                setUploadTitle(picked.name.replace(/\.[^.]+$/, ''));
              }
            }}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="modal-hearing-title">
                Título da audiência
              </FieldLabel>
              <Input
                id="modal-hearing-title"
                name="hearingTitle"
                type="text"
                disabled={isUploading}
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Ex.: Audiência de Instrução — Parte 1"
                className="mt-1"
              />
            </div>

            <div>
              <FieldLabel htmlFor="modal-hearing-label">
                Rótulo (opcional)
              </FieldLabel>
              <Input
                id="modal-hearing-label"
                name="hearingLabel"
                type="text"
                disabled={isUploading}
                value={uploadHearingLabel}
                onChange={(e) => setUploadHearingLabel(e.target.value)}
                placeholder="Ex.: Oitiva Preposto e Testemunhas"
                className="mt-1"
              />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="modal-hearing-case">
              Vincular a um Processo (opcional)
            </FieldLabel>
            <Select
              id="modal-hearing-case"
              name="caseId"
              disabled={isUploading}
              value={uploadCaseId}
              onChange={(e) => setUploadCaseId(e.target.value)}
              className="mt-1"
            >
              <option value="">Sem vínculo por enquanto</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.cnjNumber ? `${c.cnjNumber} — ${c.title}` : c.title}
                </option>
              ))}
            </Select>
          </div>

          <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] p-3">
            <CheckboxField
              id="modal-hearing-consent"
              name="consentConfirmed"
              checked={consentConfirmed}
              onChange={(e) => setConsentConfirmed(e.target.checked)}
              label="Confirmo o tratamento desta gravação sob base legal processual (LGPD Art. 7º VI) e sigilo profissional."
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isUploading}
              onClick={() => setIsUploadOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isUploading}
              loading={isUploading}
              loadingLabel={uploadStep || 'Enviando...'}
              leftIcon={
                !isUploading ? <UploadCloud className="h-3.5 w-3.5" /> : undefined
              }
            >
              Enviar para Transcrição
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
