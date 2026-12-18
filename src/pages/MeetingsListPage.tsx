import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileAudio,
  FileVideo,
  FolderOpen,
  Loader2,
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
import { AnimatedTabs } from '../components/ui/AnimatedTabs';
import { InteractiveDropzone } from '../components/ui/InteractiveDropzone';
import { CasesListSkeleton } from '../components/ui/Skeleton';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { useToast } from '../components/ui/ToastProvider';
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
import { formatPtBrDateTime } from '../utils/meetingLabels';

type FilterTab = 'ALL' | 'COMPLETED' | 'PROCESSING' | 'UNLINKED';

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

function statusMeta(status: MeetingListItem['status']) {
  switch (status) {
    case 'COMPLETED':
      return {
        label: 'Transcrita',
        classes: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
      };
    case 'FAILED':
      return {
        label: 'Falhou',
        classes: 'bg-rose-50 text-rose-800 ring-rose-600/20',
      };
    default:
      return {
        label: 'Em processamento',
        classes: 'bg-[#FBF6EB] text-[#7C5818] ring-[#B5893D]/40',
      };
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
  const [selectedLawyerId, setSelectedLawyerId] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');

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
        if (active) setCases(list);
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
      (m) => m.status === 'PENDING' || m.status === 'PROCESSING',
    ).length;
    const linked = meetings.filter((m) => Boolean(m.caseId || m.legalCase)).length;
    return { total, completed, processing, linked };
  }, [meetings]);

  const filteredMeetings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return meetings.filter((m) => {
      if (activeTab === 'COMPLETED' && m.status !== 'COMPLETED') return false;
      if (
        activeTab === 'PROCESSING' &&
        m.status !== 'PENDING' &&
        m.status !== 'PROCESSING'
      ) {
        return false;
      }
      if (activeTab === 'UNLINKED' && (m.caseId || m.legalCase)) return false;

      if (!q) return true;
      const linkedCase =
        m.legalCase ?? (m.caseId ? casesById.get(m.caseId) : undefined);
      return (
        m.title.toLowerCase().includes(q) ||
        (m.hearingLabel ?? '').toLowerCase().includes(q) ||
        (linkedCase?.title ?? '').toLowerCase().includes(q) ||
        (linkedCase?.cnjNumber ?? '').toLowerCase().includes(q)
      );
    });
  }, [activeTab, casesById, meetings, search]);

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
    <div className="space-y-6">
      {/* Cabeçalho */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-editorial text-3xl font-semibold tracking-tight text-[#1F191C]">
            Todas as Audiências
          </h1>
          <p className="mt-1 text-sm text-[#5A4D52]">
            Central de gravações de audiência, status de transcrição, rotulação
            de depoentes e vínculo aos processos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/cases"
            className="oitiva-focus oitiva-press inline-flex items-center gap-2 rounded-xl border border-[#DFC99B] bg-[#FBF5E6] px-4 py-2.5 text-sm font-semibold text-[#7C5818] shadow-xs transition hover:border-[#B5893D]"
          >
            <Scale className="h-4 w-4 text-[#B5893D]" aria-hidden="true" />
            Ver Processos
          </Link>
          <button
            type="button"
            onClick={() => {
              setUploadError(null);
              setPlanLimitError(null);
              setIsUploadOpen(true);
            }}
            className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#6B1D33] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#521426]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Enviar Audiência
          </button>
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
            selected: activeTab === 'UNLINKED',
            onClick: () =>
              setActiveTab((prev) => (prev === 'UNLINKED' ? 'ALL' : 'UNLINKED')),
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
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5A4D52]">
                  {kpi.label}
                </p>
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${kpi.chipClass}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p
                className={`mt-2.5 font-mono text-2xl font-bold tabular-nums ${kpi.valueClass}`}
              >
                {kpi.value}
              </p>
            </SpotlightCard>
          );
        })}
      </section>

      {/* Filtros & AnimatedTabs */}
      <section className="flex flex-col gap-3 rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[240px] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8D8186]"
              aria-hidden="true"
            />
            <input
              id="hearings-search"
              name="hearingsSearch"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar audiência por título ou processo..."
              className="oitiva-focus h-10 w-full rounded-xl border border-[#DDD5C7] bg-[#FAF8F4] pr-3.5 pl-10 text-sm text-[#1F191C] placeholder:text-[#8D8186]"
            />
          </div>

          {isManager && members.length > 0 && (
            <select
              id="hearings-lawyer-filter"
              name="lawyerId"
              aria-label="Filtrar por advogado"
              value={selectedLawyerId}
              onChange={(e) => setSelectedLawyerId(e.target.value)}
              className="oitiva-focus h-10 rounded-xl border border-[#DDD5C7] bg-white px-3 text-xs font-semibold text-[#1F191C]"
            >
              <option value="">Todos os advogados</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          )}
        </div>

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
            {
              id: 'UNLINKED',
              label: 'Sem processo',
              count: Math.max(0, kpis.total - kpis.linked),
            },
          ]}
        />
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Listagem */}
      <section className="rounded-2xl border border-[#E5DEC9] bg-white shadow-xs">
        {isLoading ? (
          <div className="p-6">
            <CasesListSkeleton />
          </div>
        ) : filteredMeetings.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FBF6EB] text-[#6B1D33] ring-1 ring-[#DFC99B]">
              <Video className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-editorial mt-4 text-xl font-semibold text-[#1F191C]">
              {meetings.length === 0
                ? 'Nenhuma audiência enviada ainda'
                : 'Nenhuma audiência corresponde aos filtros'}
            </h2>
            <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#5A4D52]">
              Envie gravações do PJe Mídias, Teams ou áudios de audiência (.mp4,
              .mp3, .m4a, .ogg) para transcrever com diarização e vincular a um
              processo.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setUploadError(null);
                  setPlanLimitError(null);
                  setIsUploadOpen(true);
                }}
                className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#6B1D33] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#521426]"
              >
                <UploadCloud className="h-4 w-4" aria-hidden="true" />
                Enviar primeira audiência
              </button>
              <Link
                to="/cases"
                className="oitiva-focus oitiva-press inline-flex items-center gap-2 rounded-xl border border-[#DFC99B] bg-[#FBF5E6] px-4 py-2.5 text-xs font-semibold text-[#7C5818] transition hover:border-[#B5893D]"
              >
                <FolderOpen className="h-4 w-4 text-[#B5893D]" aria-hidden="true" />
                Ir para Processos
              </Link>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-[#EFEAE0]">
            {filteredMeetings.map((item) => {
              const st = statusMeta(item.status);
              const linkedCase =
                item.legalCase ??
                (item.caseId ? casesById.get(item.caseId) : undefined);
              const isAudio = item.mediaType === 'AUDIO';

              return (
                <li
                  key={item.id}
                  className="flex flex-col gap-3 px-6 py-4 transition hover:bg-[#FAF8F4] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/meetings/${item.id}`}
                        className="oitiva-focus inline-flex items-center gap-2 rounded text-sm font-semibold text-[#1F191C] transition hover:text-[#6B1D33]"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F7F4EE] text-[#6B1D33]">
                          {isAudio ? (
                            <FileAudio className="h-3.5 w-3.5" />
                          ) : (
                            <FileVideo className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <span className="truncate">{item.title}</span>
                      </Link>

                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${st.classes}`}
                      >
                        {st.label}
                      </span>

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
                            <Lock className="h-3 w-3" />
                          ) : (
                            <Scale className="h-3 w-3" />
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
                          <User className="h-3 w-3 text-[#8D8186]" />
                          {item.owner.name}
                        </span>
                      )}

                      <span className="font-mono text-[11px] text-[#8D8186]">
                        {formatPtBrDateTime(item.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {item.status === 'FAILED' && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleReprocess(item)}
                        className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#DFC99B] bg-[#FBF5E6] px-2.5 py-1.5 text-xs font-semibold text-[#7C5818] hover:border-[#B5893D]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Reprocessar
                      </button>
                    )}

                    <Link
                      to={`/meetings/${item.id}`}
                      className="oitiva-focus oitiva-press inline-flex items-center gap-1 rounded-xl border border-[#DDD5C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#1F191C] transition hover:border-[#6B1D33] hover:text-[#6B1D33]"
                    >
                      Abrir
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>

                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleDelete(item)}
                      aria-label={`Excluir audiência ${item.title}`}
                      className="oitiva-focus cursor-pointer rounded-lg p-1.5 text-[#8D8186] transition hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {nextCursor && (
          <div className="border-t border-[#EFEAE0] px-6 py-4 text-center">
            <button
              type="button"
              disabled={isLoadingMore}
              onClick={() => void handleLoadMore()}
              className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#DDD5C7] bg-white px-4 py-2 text-xs font-semibold text-[#521426] hover:border-[#6B1D33]"
            >
              {isLoadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Carregar mais audiências
            </button>
          </div>
        )}
      </section>

      {/* Modal Enviar Audiência (100% Jurídico — sem Bot / sem Playbook de vendas) */}
      {isUploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B090F]/60 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="upload-hearing-modal-title"
            className="w-full max-w-lg rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2
                  id="upload-hearing-modal-title"
                  className="font-editorial text-xl font-semibold text-[#1F191C]"
                >
                  Enviar Gravação de Audiência
                </h2>
                <p className="mt-0.5 text-xs text-[#5A4D52]">
                  Vídeo do PJe Mídias/Teams (.mp4, .webm) ou áudio direto (.mp3,
                  .m4a, .ogg, .wav).
                </p>
              </div>
              <button
                type="button"
                disabled={isUploading}
                onClick={() => setIsUploadOpen(false)}
                aria-label="Fechar modal"
                className="oitiva-focus cursor-pointer rounded-lg p-1 text-[#8D8186] hover:bg-[#F7F4EE] hover:text-[#1F191C]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {planLimitError && (
              <div className="mb-4">
                <PlanLimitBanner error={planLimitError} />
              </div>
            )}

            {uploadError && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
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
                  <label
                    htmlFor="modal-hearing-title"
                    className="block text-xs font-semibold text-[#1F191C]"
                  >
                    Título da audiência
                  </label>
                  <input
                    id="modal-hearing-title"
                    name="hearingTitle"
                    type="text"
                    disabled={isUploading}
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="Ex.: Audiência de Instrução — Parte 1"
                    className="oitiva-focus mt-1 h-10 w-full rounded-xl border border-[#DDD5C7] bg-white px-3 text-sm text-[#1F191C] placeholder:text-[#998E92]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-hearing-label"
                    className="block text-xs font-semibold text-[#1F191C]"
                  >
                    Rótulo (opcional)
                  </label>
                  <input
                    id="modal-hearing-label"
                    name="hearingLabel"
                    type="text"
                    disabled={isUploading}
                    value={uploadHearingLabel}
                    onChange={(e) => setUploadHearingLabel(e.target.value)}
                    placeholder="Ex.: Oitiva Preposto e Testemunhas"
                    className="oitiva-focus mt-1 h-10 w-full rounded-xl border border-[#DDD5C7] bg-white px-3 text-sm text-[#1F191C] placeholder:text-[#998E92]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="modal-hearing-case"
                  className="block text-xs font-semibold text-[#1F191C]"
                >
                  Vincular a um Processo (opcional)
                </label>
                <select
                  id="modal-hearing-case"
                  name="caseId"
                  disabled={isUploading}
                  value={uploadCaseId}
                  onChange={(e) => setUploadCaseId(e.target.value)}
                  className="oitiva-focus mt-1 h-10 w-full rounded-xl border border-[#DDD5C7] bg-white px-3 text-sm text-[#1F191C]"
                >
                  <option value="">Sem vínculo por enquanto</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.cnjNumber ? `${c.cnjNumber} — ${c.title}` : c.title}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] p-3 text-xs text-[#5A4D52]">
                <input
                  id="modal-hearing-consent"
                  name="consentConfirmed"
                  type="checkbox"
                  checked={consentConfirmed}
                  onChange={(e) => setConsentConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#DDD5C7] accent-[#6B1D33]"
                />
                <span>
                  Confirmo o tratamento desta gravação sob base legal processual
                  (LGPD Art. 7º VI) e sigilo profissional.
                </span>
              </label>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => setIsUploadOpen(false)}
                  className="oitiva-focus cursor-pointer rounded-xl border border-[#DDD5C7] bg-white px-4 py-2 text-xs font-semibold text-[#5A4D52] hover:bg-[#F7F4EE]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isUploading}
                  className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#6B1D33] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#521426] disabled:opacity-60"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {uploadStep || 'Enviando...'}
                    </>
                  ) : (
                    <>
                      <UploadCloud className="h-3.5 w-3.5" />
                      Enviar para Transcrição
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
