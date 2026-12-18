import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Briefcase,
  ChevronRight,
  FileText,
  Loader2,
  Lock,
  Plus,
  Search,
  Shield,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { CasesListSkeleton } from '../components/ui/Skeleton';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { useToast } from '../components/ui/ToastProvider';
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

  // Filtros
  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState<'' | LegalArea>('');
  const [courtFilter, setCourtFilter] = useState<'' | CourtCode>('');
  const [secretOnly, setSecretOnly] = useState(false);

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
        q: search.trim() || undefined,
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
  }, [areaFilter, courtFilter, secretOnly, search]);

  useEffect(() => {
    let active = true;
    fetchCases({
      area: areaFilter || undefined,
      court: courtFilter || undefined,
      isSecretJustice: secretOnly ? true : undefined,
      q: search.trim() || undefined,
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
  }, [areaFilter, courtFilter, secretOnly, search]);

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
      showToast('Processo Trabalhista Demo (TRT-15) pronto para revisão.', 'success');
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
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-editorial text-3xl font-semibold tracking-tight text-[#1F191C]">
            Processos &amp; Dossiês de Prova Oral
          </h1>
          <p className="mt-1 text-sm text-[#5A4D52]">
            Centralize audiências, peças processuais em PDF, controles de
            Segredo de Justiça e retenção efêmera de mídia por processo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isManager && (
            <button
              type="button"
              disabled={isSeedingDemo}
              onClick={() => void handleSeedDemo()}
              className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#B5893D]/45 bg-[#FBF6EB] px-4 py-2.5 text-sm font-semibold text-[#6B1D33] shadow-xs transition hover:bg-[#F5EBD6] disabled:opacity-60"
            >
              {isSeedingDemo ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4 text-[#B5893D]" aria-hidden="true" />
              )}
              Carregar Processo Demo (TRT-15)
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setIsModalOpen(true);
            }}
            className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#6B1D33] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#521426]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo Processo
          </button>
        </div>
      </header>

      {/* 4 KPIs Clicáveis */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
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
            chip: 'bg-[#FBF6EB] text-[#B5893D]',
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
            accent: 'text-[#1F6F50]',
            chip: 'bg-emerald-50 text-[#1F6F50]',
            selected: false,
            onClick: () => undefined,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <SpotlightCard
              key={card.label}
              selected={card.selected}
              onClick={card.onClick}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  card.onClick();
                }
              }}
              className="oitiva-focus cursor-pointer p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5A4D52]">
                  {card.label}
                </span>
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${card.chip}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p
                className={`mt-2.5 font-mono text-2xl font-bold ${card.accent}`}
              >
                {isLoading ? '—' : card.value}
              </p>
            </SpotlightCard>
          );
        })}
      </section>

      {/* Filtros */}
      <section className="flex flex-col gap-3 rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-xs lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8D8186]" />
          <input
            id="cases-search"
            name="casesSearch"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por CNJ, título, cliente ou parte contrária..."
            className="oitiva-focus w-full rounded-xl border border-[#DDD5C7] bg-[#FAF8F4] py-2 pr-3 pl-9 text-xs text-[#1F191C] placeholder:text-[#8D8186]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            id="cases-area-filter"
            name="areaFilter"
            aria-label="Filtrar por área"
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value as '' | LegalArea)}
            className="oitiva-focus rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-xs font-medium text-[#1F191C]"
          >
            <option value="">Todas as áreas</option>
            <option value="TRABALHISTA">Trabalhista</option>
            <option value="CIVEL">Cível</option>
            <option value="OUTRO">Outro</option>
          </select>

          <select
            id="cases-court-filter"
            name="courtFilter"
            aria-label="Filtrar por tribunal"
            value={courtFilter}
            onChange={(e) => setCourtFilter(e.target.value as '' | CourtCode)}
            className="oitiva-focus rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-xs font-medium text-[#1F191C]"
          >
            <option value="">Todos os tribunais</option>
            <option value="TRT_2">TRT-2</option>
            <option value="TRT_15">TRT-15</option>
            <option value="TJSP">TJSP</option>
            <option value="OUTRO_TRT">Outro TRT</option>
            <option value="OUTRO_TJ">Outro TJ</option>
            <option value="OUTRO">Outro</option>
          </select>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-xs font-semibold text-[#521426]">
            <input
              id="cases-secret-filter"
              name="secretOnly"
              type="checkbox"
              checked={secretOnly}
              onChange={(e) => setSecretOnly(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-[#DDD5C7] accent-[#6B1D33]"
            />
            Somente Segredo de Justiça
          </label>
        </div>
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
        ) : cases.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FBF6EB] text-[#6B1D33] ring-1 ring-[#DFC99B]">
              <Briefcase className="h-6 w-6" />
            </div>
            <p className="font-editorial mt-4 text-xl font-semibold text-[#1F191C]">
              Nenhum processo cadastrado ainda
            </p>
            <p className="mt-1 text-xs text-[#5A4D52]">
              Crie seu primeiro dossiê jurídico para enviar peças em PDF e
              audiências gravadas com controle de sigilo.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#6B1D33] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#521426]"
              >
                <Plus className="h-3.5 w-3.5" />
                Criar primeiro processo
              </button>
              {isManager && (
                <button
                  type="button"
                  disabled={isSeedingDemo}
                  onClick={() => void handleSeedDemo()}
                  className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#DFC99B] bg-[#FBF5E6] px-4 py-2.5 text-xs font-semibold text-[#7C5818] hover:border-[#B5893D] disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#B5893D]" />
                  Carregar Processo Demo (TRT-15)
                </button>
              )}
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-[#EFEAE0]">
            {cases.map((item) => {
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
                    className="flex flex-col gap-3 px-5 py-4 transition hover:bg-[#FAF8F4] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.cnjNumber && (
                          <span className="rounded-md bg-[#F7F4EE] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1F191C] ring-1 ring-[#E5DEC9]">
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
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF6EB] px-2.5 py-0.5 text-[11px] font-semibold text-[#7C5818] ring-1 ring-inset ring-[#DFC99B]">
                            <Sparkles className="h-3 w-3 text-[#B5893D]" />
                            Processo Demo
                          </span>
                        )}
                        {item.isSecretJustice && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 ring-1 ring-inset ring-amber-600/25">
                            <Lock className="h-3 w-3" />
                            Segredo de Justiça
                          </span>
                        )}
                      </div>

                      <p className="mt-1.5 truncate text-sm font-bold text-[#1F191C]">
                        {item.title}
                      </p>

                      {(item.clientPartyName || item.opposingPartyName) && (
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {item.clientPartyName || 'Cliente'} ×{' '}
                          {item.opposingPartyName || 'Parte contrária'}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-4">
                      <div className="flex items-center gap-3 font-mono text-xs text-slate-600">
                        <span title="Audiências vinculadas">
                          {item._count.meetings} aud.
                        </span>
                        <span>·</span>
                        <span title="Peças PDF">
                          {item._count.documents} PDF(s)
                        </span>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Modal + Novo Processo */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B090F]/60 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-case-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2
                id="new-case-title"
                className="text-lg font-bold text-slate-950"
              >
                Novo Processo
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleCreate(e)}
              className="mt-4 space-y-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-800">
                    Número CNJ (opcional)
                  </label>
                  <input
                    value={cnjNumber}
                    onChange={(e) => setCnjNumber(formatCnj(e.target.value))}
                    placeholder="0000000-00.0000.0.00.0000"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs text-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-800">
                    Título do Caso *
                  </label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ex.: Reclamação Trabalhista — João × Alpha"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-950"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-800">
                    Área
                  </label>
                  <select
                    value={area}
                    onChange={(e) => {
                      const nextArea = e.target.value as LegalArea;
                      setArea(nextArea);
                      if (nextArea === 'CIVEL' && court.startsWith('TRT')) {
                        setCourt('TJSP');
                      } else if (
                        nextArea === 'TRABALHISTA' &&
                        court === 'TJSP'
                      ) {
                        setCourt('TRT_15');
                      }
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="TRABALHISTA">Trabalhista</option>
                    <option value="CIVEL">Cível</option>
                    <option value="OUTRO">Outro</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800">
                    Tribunal
                  </label>
                  <select
                    value={court}
                    onChange={(e) => setCourt(e.target.value as CourtCode)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    {Object.entries(COURT_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800">
                    Polo Representado
                  </label>
                  <select
                    value={representingSide}
                    onChange={(e) =>
                      setRepresentingSide(e.target.value as CasePartySide)
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="AUTOR">{sideAutorLabel}</option>
                    <option value="REU">{sideReuLabel}</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-800">
                    Nome do Cliente ({representingSide === 'AUTOR' ? sideAutorLabel : sideReuLabel})
                  </label>
                  <input
                    value={clientPartyName}
                    onChange={(e) => setClientPartyName(e.target.value)}
                    placeholder="Ex.: Maria da Silva"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-800">
                    Parte Contrária ({representingSide === 'AUTOR' ? sideReuLabel : sideAutorLabel})
                  </label>
                  <input
                    value={opposingPartyName}
                    onChange={(e) => setOpposingPartyName(e.target.value)}
                    placeholder="Ex.: Indústria Beta Ltda"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-950"
                  />
                </div>
              </div>

              {/* Bloco Sigilo & Retenção */}
              <div className="space-y-3 rounded-xl border border-amber-200/80 bg-amber-50/50 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                  <Shield className="h-4 w-4 text-amber-700" />
                  Sigilo Processual &amp; Retenção Efêmera de Mídia
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-800">
                  <input
                    type="checkbox"
                    checked={isSecretJustice}
                    onChange={(e) => setIsSecretJustice(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-950"
                  />
                  <span>
                    <strong>Segredo de Justiça</strong> — restringe acesso
                    exclusivamente a Sócios/Admins e membros autorizados neste
                    processo.
                  </span>
                </label>

                <div>
                  <label className="block text-xs font-semibold text-slate-800">
                    Política de retenção de vídeo / áudio no S3
                  </label>
                  <select
                    value={mediaRetentionPolicy}
                    onChange={(e) =>
                      setMediaRetentionPolicy(
                        e.target.value as MediaRetentionPolicy,
                      )
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    {Object.entries(RETENTION_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
                >
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="oitiva-focus cursor-pointer rounded-xl border border-[#DDD5C7] px-4 py-2 text-xs font-semibold text-[#5A4D52] hover:bg-[#F7F4EE]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#6B1D33] px-4 py-2 text-xs font-semibold text-white hover:bg-[#521426] disabled:opacity-60"
                >
                  {isCreating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Criar Processo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
