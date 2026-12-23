import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowUpDown,
  Briefcase,
  ChevronRight,
  FileText,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Video,
} from 'lucide-react';
import {
  AnimatedNumber,
  Button,
  Card,
  CasesListSkeleton,
  CheckboxField,
  EmptyState,
  ErrorState,
  FieldLabel,
  Input,
  Modal,
  Select,
  SpotlightCard,
  StatusBadge,
  useToast,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import {
  type CasePartySide,
  type CourtCode,
  createCase,
  fetchCases,
  formatCnj,
  isValidCnj,
  type LegalArea,
  type LegalCaseListItem,
  type MediaRetentionPolicy,
  seedDemoCase,
} from '../services/api';

type CaseSortOption = 'recent' | 'title' | 'hearings' | 'documents';

const AREA_LABELS: Record<LegalArea, string> = {
  TRABALHISTA: 'Trabalhista',
  CIVEL: 'Cível',
  OUTRO: 'Outro',
};

const COURT_LABELS: Record<CourtCode, string> = {
  TRT_2: 'TRT-2 (SP)',
  TRT_15: 'TRT-15 (Campinas)',
  TJSP: 'TJSP',
  OUTRO_TRT: 'Outro TRT',
  OUTRO_TJ: 'Outro TJ',
  OUTRO: 'Outro Tribunal',
};

const RETENTION_LABELS: Record<MediaRetentionPolicy, string> = {
  IMMEDIATE_AFTER_TRANSCRIPT: 'Apagar mídia logo após transcrever',
  HOURS_24: '24 horas',
  DAYS_7: '7 dias',
  DAYS_30: '30 dias',
  DAYS_90: '90 dias',
};

export function CasesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isManager = user?.role === 'MANAGER';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [cases, setCases] = useState<LegalCaseListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSeedingDemo, setIsSeedingDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filtros e ordenação
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState<'' | LegalArea>('');
  const [courtFilter, setCourtFilter] = useState<'' | CourtCode>('');
  const [secretOnly, setSecretOnly] = useState(false);
  const [sortBy, setSortBy] = useState<CaseSortOption>('recent');

  // Debounce de 250ms na busca textual
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  // Modal + Novo Processo
  const [isModalOpen, setIsModalOpen] = useState(
    () => searchParams.get('new') === '1',
  );

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const [cnjNumber, setCnjNumber] = useState('');
  const [title, setTitle] = useState('');
  const [area, setArea] = useState<LegalArea>('TRABALHISTA');
  const [court, setCourt] = useState<CourtCode>('TRT_15');
  const [representingSide, setRepresentingSide] =
    useState<CasePartySide>('AUTOR');
  const [clientPartyName, setClientPartyName] = useState('');
  const [opposingPartyName, setOpposingPartyName] = useState('');
  const [isSecretJustice, setIsSecretJustice] = useState(false);
  const [mediaRetentionPolicy, setMediaRetentionPolicy] =
    useState<MediaRetentionPolicy>('DAYS_90');
  const [formError, setFormError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const loadCases = useCallback(async () => {
    try {
      const list = await fetchCases({
        area: areaFilter || undefined,
        court: courtFilter || undefined,
        isSecretJustice: secretOnly ? true : undefined,
        q: debouncedSearch.trim() || undefined,
      });
      setCases(list);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os processos.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [areaFilter, courtFilter, secretOnly, debouncedSearch]);

  useEffect(() => {
    let active = true;
    fetchCases({
      area: areaFilter || undefined,
      court: courtFilter || undefined,
      isSecretJustice: secretOnly ? true : undefined,
      q: debouncedSearch.trim() || undefined,
    })
      .then((list) => {
        if (active) {
          setCases(list);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar os processos.',
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [areaFilter, courtFilter, secretOnly, debouncedSearch]);

  const hasActiveFilters = Boolean(
    search.trim() || areaFilter || courtFilter || secretOnly,
  );

  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setAreaFilter('');
    setCourtFilter('');
    setSecretOnly(false);
    setSortBy('recent');
  };

  const sortedCases = useMemo(() => {
    const copy = [...cases];
    if (sortBy === 'title') {
      return copy.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
    }
    if (sortBy === 'hearings') {
      return copy.sort((a, b) => b._count.meetings - a._count.meetings);
    }
    if (sortBy === 'documents') {
      return copy.sort((a, b) => b._count.documents - a._count.documents);
    }
    return copy; // 'recent': preserva ordenação updatedAt DESC da API
  }, [cases, sortBy]);

  const kpis = useMemo(() => {
    const total = cases.length;
    const secret = cases.filter((c) => c.isSecretJustice).length;
    const hearings = cases.reduce((acc, c) => acc + c._count.meetings, 0);
    const docs = cases.reduce((acc, c) => acc + c._count.documents, 0);
    return { total, secret, hearings, docs };
  }, [cases]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError('Informe o título do caso.');
      return;
    }
    if (cnjNumber.trim() && !isValidCnj(cnjNumber)) {
      setFormError(
        'Número CNJ inválido. Use 20 dígitos no padrão 0000000-00.0000.0.00.0000.',
      );
      return;
    }

    setIsCreating(true);
    try {
      const created = await createCase({
        cnjNumber: cnjNumber.trim() ? formatCnj(cnjNumber) : null,
        title: title.trim(),
        area,
        court,
        representingSide,
        clientPartyName: clientPartyName.trim() || null,
        opposingPartyName: opposingPartyName.trim() || null,
        isSecretJustice,
        mediaRetentionPolicy,
      });
      setIsModalOpen(false);
      setCnjNumber('');
      setTitle('');
      setClientPartyName('');
      setOpposingPartyName('');
      setIsSecretJustice(false);
      setMediaRetentionPolicy('DAYS_90');
      await loadCases();
      showToast('Processo criado com sucesso.', 'success');
      navigate(`/cases/${created.id}`);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Erro ao criar processo.',
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleSeedDemo = async () => {
    setIsSeedingDemo(true);
    setError(null);
    try {
      const res = await seedDemoCase();
      showToast(
        'Processo Trabalhista Demo (TRT-15) pronto para revisão.',
        'success',
      );
      navigate(`/cases/${res.caseId}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao carregar o Processo Demo (TRT-15).',
      );
    } finally {
      setIsSeedingDemo(false);
    }
  };

  const sideAutorLabel = area === 'TRABALHISTA' ? 'Reclamante' : 'Autor';
  const sideReuLabel = area === 'TRABALHISTA' ? 'Reclamada' : 'Réu';

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B5893D]">
            Central de Dossiês
          </p>
          <h1 className="font-editorial mt-1 text-3xl font-semibold tracking-tight text-[#1F191C]">
            Processos &amp; Dossiês de Prova Oral
          </h1>
          <p className="mt-1 text-sm text-[#5A4D52]">
            Centralize audiências, peças processuais em PDF, controles de
            Segredo de Justiça e retenção efêmera de mídia por processo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isManager && (
            <Button
              variant="secondary"
              loading={isSeedingDemo}
              loadingLabel="Carregando Demo..."
              leftIcon={
                <Sparkles className="h-4 w-4 text-[#B5893D]" aria-hidden="true" />
              }
              onClick={() => void handleSeedDemo()}
            >
              Carregar Processo Demo (TRT-15)
            </Button>
          )}
          <Button
            variant="primary"
            leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={() => {
              setFormError(null);
              setIsModalOpen(true);
            }}
          >
            Novo Processo
          </Button>
        </div>
      </header>

      {/* 4 Indicadores Reais */}
      <section
        aria-label="Indicadores de processos"
        className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4"
      >
        {[
          {
            label: 'Processos Ativos',
            value: kpis.total,
            icon: Briefcase,
            accent: 'text-[#1F191C]',
            chip: 'bg-[#F7F4EE] text-[#6B1D33]',
            selected: !secretOnly,
            onClick: () => setSecretOnly(false),
          },
          {
            label: 'Segredo de Justiça',
            value: kpis.secret,
            icon: Lock,
            accent: 'text-[#6B1D33]',
            chip: 'bg-[#FBF5E6] text-[#B5893D]',
            selected: secretOnly,
            onClick: () => setSecretOnly((prev) => !prev),
          },
          {
            label: 'Audiências',
            value: kpis.hearings,
            icon: Video,
            accent: 'text-[#6B1D33]',
            chip: 'bg-[#6B1D33]/10 text-[#6B1D33]',
            selected: false,
            onClick: () => navigate('/meetings'),
          },
          {
            label: 'PDFs Indexados',
            value: kpis.docs,
            icon: FileText,
            accent: 'text-[#0F6B4A]',
            chip: 'bg-[#ECFDF5] text-[#0F6B4A]',
            selected: false,
            onClick: undefined,
          },
        ].map((card) => {
          const Icon = card.icon;
          const isInteractive = typeof card.onClick === 'function';
          return (
            <SpotlightCard
              key={card.label}
              selected={card.selected}
              onClick={card.onClick}
              role={isInteractive ? 'button' : undefined}
              tabIndex={isInteractive ? 0 : undefined}
              onKeyDown={
                isInteractive
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        card.onClick?.();
                      }
                    }
                  : undefined
              }
              className={`p-4 sm:p-5 ${isInteractive ? 'oitiva-focus cursor-pointer' : ''}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5A4D52]">
                  {card.label}
                </span>
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${card.chip}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p
                className={`mt-2.5 font-mono text-2xl font-bold tabular-nums ${card.accent}`}
              >
                {isLoading ? '—' : <AnimatedNumber value={card.value} />}
              </p>
            </SpotlightCard>
          );
        })}
      </section>

      {/* Barra de Pesquisa, Filtros e Ordenação */}
      <Card padding="sm" className="space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8D8186]"
              aria-hidden="true"
            />
            <Input
              id="cases-search"
              name="casesSearch"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por CNJ, título, cliente ou parte contrária..."
              className="h-9.5 bg-[#FAF8F4] pl-9 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              id="cases-area-filter"
              name="areaFilter"
              aria-label="Filtrar por área"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value as '' | LegalArea)}
              className="h-9.5 w-auto text-xs font-medium"
            >
              <option value="">Todas as áreas</option>
              <option value="TRABALHISTA">Trabalhista</option>
              <option value="CIVEL">Cível</option>
              <option value="OUTRO">Outro</option>
            </Select>

            <Select
              id="cases-court-filter"
              name="courtFilter"
              aria-label="Filtrar por tribunal"
              value={courtFilter}
              onChange={(e) => setCourtFilter(e.target.value as '' | CourtCode)}
              className="h-9.5 w-auto text-xs font-medium"
            >
              <option value="">Todos os tribunais</option>
              <option value="TRT_2">TRT-2</option>
              <option value="TRT_15">TRT-15</option>
              <option value="TJSP">TJSP</option>
              <option value="OUTRO_TRT">Outro TRT</option>
              <option value="OUTRO_TJ">Outro TJ</option>
              <option value="OUTRO">Outro</option>
            </Select>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5C7] bg-white px-2.5">
              <ArrowUpDown
                className="h-3.5 w-3.5 text-[#786A6F]"
                aria-hidden="true"
              />
              <select
                id="cases-sort"
                aria-label="Ordenar processos"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as CaseSortOption)}
                className="h-9 bg-transparent text-xs font-medium text-[#1F191C] focus:outline-none"
              >
                <option value="recent">Mais recentes</option>
                <option value="title">Título (A–Z)</option>
                <option value="hearings">Mais audiências</option>
                <option value="documents">Mais PDFs</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE0] pt-2.5">
          <CheckboxField
            id="cases-secret-filter"
            name="secretOnly"
            checked={secretOnly}
            onChange={(e) => setSecretOnly(e.target.checked)}
            label="Somente Segredo de Justiça"
          />

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<RotateCcw className="h-3 w-3" aria-hidden="true" />}
              onClick={clearFilters}
            >
              Limpar filtros
            </Button>
          )}
        </div>
      </Card>

      {error && (
        <ErrorState
          title="Erro ao carregar processos"
          message={error}
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadCases()}
            >
              Tentar novamente
            </Button>
          }
        />
      )}

      {/* Listagem */}
      <Card padding="none" className="overflow-hidden">
        {isLoading ? (
          <CasesListSkeleton />
        ) : sortedCases.length === 0 ? (
          <div className="p-6">
            {hasActiveFilters ? (
              <EmptyState
                icon={<Search className="h-5 w-5" aria-hidden="true" />}
                title="Nenhum processo corresponde aos filtros"
                description="Ajuste a busca por CNJ/partes ou limpe os filtros de área, tribunal e Segredo de Justiça para visualizar os processos disponíveis."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    }
                    onClick={clearFilters}
                  >
                    Limpar filtros
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={<Briefcase className="h-5 w-5" aria-hidden="true" />}
                title="Nenhum processo cadastrado ainda"
                description="Crie seu primeiro dossiê jurídico para enviar peças em PDF e audiências gravadas com controle de sigilo."
                action={
                  <>
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      }
                      onClick={() => setIsModalOpen(true)}
                    >
                      Criar primeiro processo
                    </Button>
                    {isManager && (
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={isSeedingDemo}
                        leftIcon={
                          <Sparkles
                            className="h-3.5 w-3.5 text-[#B5893D]"
                            aria-hidden="true"
                          />
                        }
                        onClick={() => void handleSeedDemo()}
                      >
                        Carregar Processo Demo (TRT-15)
                      </Button>
                    )}
                  </>
                }
              />
            )}
          </div>
        ) : (
          <ul className="divide-y divide-[#EFEAE0]">
            {sortedCases.map((item) => {
              const partyLabel =
                item.area === 'TRABALHISTA'
                  ? item.representingSide === 'AUTOR'
                    ? 'Reclamante'
                    : 'Reclamada'
                  : item.representingSide === 'AUTOR'
                    ? 'Autor'
                    : 'Réu';

              return (
                <li key={item.id}>
                  <Link
                    to={`/cases/${item.id}`}
                    className="oitiva-focus flex flex-col gap-3 px-5 py-4 transition hover:bg-[#FAF8F4] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.cnjNumber && (
                          <span className="rounded-md bg-[#F7F4EE] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1F191C] ring-1 ring-[#E5DDD0]">
                            {item.cnjNumber}
                          </span>
                        )}
                        <span className="rounded-full bg-[#6B1D33]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#6B1D33] ring-1 ring-inset ring-[#6B1D33]/20">
                          {AREA_LABELS[item.area]}
                        </span>
                        <span className="rounded-full bg-[#F7F4EE] px-2.5 py-0.5 text-[11px] font-medium text-[#5A4D52]">
                          {COURT_LABELS[item.court]}
                        </span>
                        <span className="rounded-full bg-[#F7F4EE] px-2.5 py-0.5 text-[11px] font-medium text-[#5A4D52]">
                          Polo: {partyLabel}
                        </span>
                        {item.isDemo && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF5E6] px-2.5 py-0.5 text-[11px] font-semibold text-[#7C5818] ring-1 ring-inset ring-[#DFC99B]">
                            <Sparkles
                              className="h-3 w-3 text-[#B5893D]"
                              aria-hidden="true"
                            />
                            Processo Demo
                          </span>
                        )}
                        {item.isSecretJustice && (
                          <StatusBadge status="restricted" />
                        )}
                      </div>

                      <p className="mt-1.5 truncate text-sm font-bold text-[#1F191C]">
                        {item.title}
                      </p>

                      {(item.clientPartyName || item.opposingPartyName) && (
                        <p className="mt-0.5 truncate text-xs text-[#5A4D52]">
                          {item.clientPartyName || 'Cliente'} ×{' '}
                          {item.opposingPartyName || 'Parte contrária'}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-4">
                      <div className="flex items-center gap-3 font-mono text-xs text-[#5A4D52]">
                        <span
                          title="Audiências vinculadas"
                          className="inline-flex items-center gap-1"
                        >
                          <Video
                            className="h-3.5 w-3.5 text-[#6B1D33]"
                            aria-hidden="true"
                          />
                          {item._count.meetings} aud.
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          title="Peças PDF"
                          className="inline-flex items-center gap-1"
                        >
                          <FileText
                            className="h-3.5 w-3.5 text-[#B5893D]"
                            aria-hidden="true"
                          />
                          {item._count.documents} PDF(s)
                        </span>
                      </div>
                      <ChevronRight
                        className="h-4 w-4 text-[#8D8186]"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* Modal + Novo Processo */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        preventClose={isCreating}
        title="Novo Processo"
        subtitle="Cadastre a identificação do dossiê, regime de sigilo e política de retenção de mídia."
        size="lg"
        titleId="new-case-title"
      >
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="new-case-cnj">
                Número CNJ (opcional)
              </FieldLabel>
              <Input
                id="new-case-cnj"
                value={cnjNumber}
                onChange={(e) => setCnjNumber(formatCnj(e.target.value))}
                placeholder="0000000-00.0000.0.00.0000"
                className="font-mono text-xs"
              />
            </div>
            <div>
              <FieldLabel htmlFor="new-case-title-input" required>
                Título do Caso
              </FieldLabel>
              <Input
                id="new-case-title-input"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Reclamação Trabalhista — João × Alpha"
                className="text-xs"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <FieldLabel htmlFor="new-case-area">Área</FieldLabel>
              <Select
                id="new-case-area"
                value={area}
                onChange={(e) => {
                  const nextArea = e.target.value as LegalArea;
                  setArea(nextArea);
                  if (nextArea === 'CIVEL' && court.startsWith('TRT')) {
                    setCourt('TJSP');
                  } else if (nextArea === 'TRABALHISTA' && court === 'TJSP') {
                    setCourt('TRT_15');
                  }
                }}
                className="text-xs"
              >
                <option value="TRABALHISTA">Trabalhista</option>
                <option value="CIVEL">Cível</option>
                <option value="OUTRO">Outro</option>
              </Select>
            </div>

            <div>
              <FieldLabel htmlFor="new-case-court">Tribunal</FieldLabel>
              <Select
                id="new-case-court"
                value={court}
                onChange={(e) => setCourt(e.target.value as CourtCode)}
                className="text-xs"
              >
                {Object.entries(COURT_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <FieldLabel htmlFor="new-case-side">Polo Representado</FieldLabel>
              <Select
                id="new-case-side"
                value={representingSide}
                onChange={(e) =>
                  setRepresentingSide(e.target.value as CasePartySide)
                }
                className="text-xs"
              >
                <option value="AUTOR">{sideAutorLabel}</option>
                <option value="REU">{sideReuLabel}</option>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="new-case-client">
                Nome do Cliente (
                {representingSide === 'AUTOR' ? sideAutorLabel : sideReuLabel})
              </FieldLabel>
              <Input
                id="new-case-client"
                value={clientPartyName}
                onChange={(e) => setClientPartyName(e.target.value)}
                placeholder="Ex.: Maria da Silva"
                className="text-xs"
              />
            </div>
            <div>
              <FieldLabel htmlFor="new-case-opposing">
                Parte Contrária (
                {representingSide === 'AUTOR' ? sideReuLabel : sideAutorLabel})
              </FieldLabel>
              <Input
                id="new-case-opposing"
                value={opposingPartyName}
                onChange={(e) => setOpposingPartyName(e.target.value)}
                placeholder="Ex.: Indústria Beta Ltda"
                className="text-xs"
              />
            </div>
          </div>

          {/* Bloco Sigilo & Retenção */}
          <Card variant="alert" tone="warning" padding="sm" className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#6B1D33]">
              <Shield className="h-4 w-4 text-[#B5893D]" aria-hidden="true" />
              Sigilo Processual &amp; Retenção Efêmera de Mídia
            </div>

            <CheckboxField
              checked={isSecretJustice}
              onChange={(e) => setIsSecretJustice(e.target.checked)}
              label={
                <span>
                  <strong>Segredo de Justiça (Art. 189 do CPC)</strong> —
                  restringe o acesso exclusivamente aos membros explicitamente
                  autorizados neste processo (você entra como responsável).
                </span>
              }
            />

            <div>
              <FieldLabel htmlFor="new-case-retention">
                Política de retenção de vídeo / áudio no S3
              </FieldLabel>
              <Select
                id="new-case-retention"
                value={mediaRetentionPolicy}
                onChange={(e) =>
                  setMediaRetentionPolicy(
                    e.target.value as MediaRetentionPolicy,
                  )
                }
                className="text-xs"
              >
                {Object.entries(RETENTION_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
          </Card>

          {formError && (
            <Card
              variant="alert"
              tone="danger"
              padding="sm"
              role="alert"
              className="text-xs font-medium"
            >
              {formError}
            </Card>
          )}

          <div className="flex justify-end gap-2.5 border-t border-[#EFEAE0] pt-4">
            <Button
              variant="outline"
              size="sm"
              disabled={isCreating}
              onClick={() => setIsModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={isCreating}
              loadingLabel="Criando..."
            >
              Criar Processo
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
