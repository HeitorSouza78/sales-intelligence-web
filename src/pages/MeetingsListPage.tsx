import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileVideo,
  ListChecks,
  Plus,
  Search,
  ShieldCheck,
  UploadCloud,
  Video,
  X,
} from 'lucide-react';
import {
  fetchMeetings,
  type MeetingListItem,
  requestUploadUrl,
  uploadVideoToS3,
} from '../services/api';
import {
  extractNumericScore,
  formatPtBrDateTime,
  getMeetingStatusPresentation,
  getScoreBadgeClass,
  MEETING_TYPE_LABELS,
  MEETING_TYPE_STYLES,
} from '../utils/meetingLabels';

type StatusFilter = 'ALL' | 'COMPLETED' | 'PROCESSING';

const STATUS_FILTER_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'ALL', label: 'Todas' },
  { value: 'COMPLETED', label: 'Concluídas' },
  { value: 'PROCESSING', label: 'Em processamento' },
];

export function MeetingsListPage() {
  const navigate = useNavigate();

  const [meetings, setMeetings] = useState<MeetingListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStep, setUploadStep] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchMeetings()
      .then((data) => {
        if (active) {
          setMeetings(data);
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
  }, []);

  const closeModal = useCallback(() => {
    if (isUploading) return;
    setIsModalOpen(false);
    setTitle('');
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

  const openUploadModal = () => {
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

    const trimmedTitle = title.trim();
    let valid = true;
    if (!trimmedTitle || trimmedTitle.length > 200) {
      setTitleError('Informe um título com até 200 caracteres.');
      valid = false;
    } else {
      setTitleError(null);
    }

    if (!selectedFile) {
      setFileError('Selecione um arquivo de vídeo .mp4.');
      valid = false;
    } else {
      setFileError(null);
    }

    if (!valid || !selectedFile) return;

    setIsUploading(true);
    try {
      setUploadStep('Gerando URL segura de upload...');
      const { meetingId, uploadUrl, contentType, requiredHeaders } =
        await requestUploadUrl(trimmedTitle, selectedFile.size);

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
          onClick={openUploadModal}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_rgba(15,23,42,0.16)] transition hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Enviar novo vídeo
        </button>
      </header>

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
            Gravações registradas na conta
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
      <main aria-label="Lista de reuniões">
        {loadError && (
          <div
            role="alert"
            className="mb-6 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {loadError}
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
              onClick={openUploadModal}
              className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Enviar primeiro vídeo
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
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            <ul className="divide-y divide-slate-100">
              {filteredMeetings.map((meeting) => {
                const statusInfo = getMeetingStatusPresentation(meeting.status);
                const numericScore = extractNumericScore(
                  meeting.complianceScore,
                );
                const resolvedType = meeting.meetingType ?? meeting.type ?? null;
                const actionCount = meeting.actionItemsCount ?? 0;

                const statusIconBoxClass =
                  meeting.status === 'COMPLETED'
                    ? 'bg-emerald-50/80 text-emerald-600 border-emerald-200/60'
                    : meeting.status === 'FAILED'
                      ? 'bg-rose-50/80 text-rose-600 border-rose-200/60'
                      : 'bg-amber-50/80 text-amber-600 border-amber-200/60';

                return (
                  <li key={meeting.id}>
                    <Link
                      to={`/meetings/${meeting.id}`}
                      className="group flex flex-col gap-3 px-6 py-4 transition hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${statusIconBoxClass}`}
                        >
                          <Video className="h-4.5 w-4.5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-semibold text-slate-950 transition group-hover:text-indigo-700">
                              {meeting.title}
                            </p>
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
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 sm:justify-end">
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

                        <ChevronRight
                          className="h-4 w-4 text-slate-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-slate-900"
                          aria-hidden="true"
                        />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </main>

      {/* Modal de Upload (.mp4) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="upload-modal-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2
                id="upload-modal-title"
                className="text-lg font-semibold tracking-tight text-slate-950"
              >
                Enviar Nova Reunião (.mp4)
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

            <form
              onSubmit={handleUploadSubmit}
              noValidate
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="meeting-title"
                  className="block text-sm font-medium text-slate-700"
                >
                  Título da Reunião
                </label>
                <input
                  id="meeting-title"
                  type="text"
                  required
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
                  {isUploading ? 'Enviando...' : 'Iniciar Upload'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
