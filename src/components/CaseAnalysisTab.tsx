import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Gavel,
  Loader2,
  Play,
  Scale,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  type CaseAnalysisRecord,
  fetchLatestCaseAnalysis,
  fetchLegalTheses,
  formatForensicCitation,
  type LegalCaseDetail,
  type LegalThesisTemplate,
  reviewCaseAnalysisFinding,
  runCaseAnalysis,
  type VerifiedVideoQuote,
} from '../services/api';
import {
  EVIDENTIARY_WEIGHT_META,
  getSpeakerRoleLabel,
} from '../utils/speakerRoles';
import { ExportDocxModal } from './ExportDocxModal';
import { useToast } from './ui/ToastProvider';

interface CaseAnalysisTabProps {
  caseDetail: LegalCaseDetail;
  onAnalysisCompleted?: () => void;
}

type SubTabKey = 'DOCUMENTS' | 'WITNESSES' | 'MATRIX';

function formatMmSs(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatSpeakerQuoteLabel(
  quote: {
    speakerKey: string;
    speakerName?: string;
    speakerRole?: VerifiedVideoQuote['speakerRole'];
  },
  area: LegalCaseDetail['area'],
): string {
  if (quote.speakerRole) {
    const roleLabel = getSpeakerRoleLabel(quote.speakerRole, area);
    return quote.speakerName ? `${roleLabel} · ${quote.speakerName}` : roleLabel;
  }
  return quote.speakerName || quote.speakerKey;
}

function buildJumpUrl(
  meetingId: string,
  startSeconds: number,
  segmentId?: string,
): string {
  const params = new URLSearchParams();
  params.set('t', String(Math.max(0, Math.floor(startSeconds))));
  if (segmentId) params.set('seg', segmentId);
  return `/meetings/${meetingId}?${params.toString()}`;
}

const THESIS_STATUS_META: Record<
  'POSSIVEL_CONFISSAO' | 'PROVADO' | 'CONTRADITO' | 'NAO_ABORDADO',
  { label: string; badgeClass: string }
> = {
  POSSIVEL_CONFISSAO: {
    label: 'Possível Confissão',
    badgeClass: 'bg-rose-50 text-rose-800 ring-rose-600/25',
  },
  PROVADO: {
    label: 'Provado (conferir)',
    badgeClass: 'bg-indigo-50 text-indigo-800 ring-indigo-600/20',
  },
  CONTRADITO: {
    label: 'Contradito',
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  },
  NAO_ABORDADO: {
    label: 'Não Abordado',
    badgeClass: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  },
};

export function CaseAnalysisTab({
  caseDetail,
  onAnalysisCompleted,
}: CaseAnalysisTabProps) {
  const { showToast } = useToast();
  const [allTheses, setAllTheses] = useState<LegalThesisTemplate[]>([]);
  const [showAllAreas, setShowAllAreas] = useState(false);
  const [selectedThesisKeys, setSelectedThesisKeys] = useState<string[]>([]);
  const [customPoints, setCustomPoints] = useState('');

  const [analysis, setAnalysis] = useState<CaseAnalysisRecord | null>(null);
  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<SubTabKey>('DOCUMENTS');
  const [busyFindingId, setBusyFindingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchLegalTheses(),
      fetchLatestCaseAnalysis(caseDetail.id),
    ])
      .then(([theses, latest]) => {
        if (!active) return;
        setAllTheses(theses);
        const areaMatches = theses.filter((t) => t.area === caseDetail.area);
        if (latest?.selectedTheses && latest.selectedTheses.length > 0) {
          setSelectedThesisKeys(latest.selectedTheses.map((t) => t.key));
        } else if (areaMatches.length > 0) {
          setSelectedThesisKeys([areaMatches[0].key]);
        }
        if (latest?.customPoints) {
          setCustomPoints(latest.customPoints);
        }
        setAnalysis(latest);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setIsLoadingInitial(false);
      });
    return () => {
      active = false;
    };
  }, [caseDetail.id, caseDetail.area]);

  const visibleTheses = showAllAreas
    ? allTheses
    : allTheses.filter(
        (t) => caseDetail.area === 'OUTRO' || t.area === caseDetail.area,
      );

  const speakerTotals = caseDetail.meetings.reduce(
    (acc, m) => ({
      total: acc.total + (m.speakerProgress?.totalSpeakers ?? 0),
      labeled: acc.labeled + (m.speakerProgress?.labeledSpeakers ?? 0),
    }),
    { total: 0, labeled: 0 },
  );
  const unlabeledSpeakers = Math.max(
    0,
    speakerTotals.total - speakerTotals.labeled,
  );

  const toggleThesis = (key: string) => {
    setSelectedThesisKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleRunAnalysis = async () => {
    setIsRunning(true);
    setError(null);
    try {
      const res = await runCaseAnalysis(caseDetail.id, {
        thesisKeys: selectedThesisKeys,
        ...(customPoints.trim() ? { customPoints: customPoints.trim() } : {}),
      });
      setAnalysis(res);
      onAnalysisCompleted?.();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao executar análise cruzada.',
      );
    } finally {
      setIsRunning(false);
    }
  };

  const handleReviewFinding = async (findingId: string, verified: boolean) => {
    if (!analysis) return;
    setBusyFindingId(findingId);
    setError(null);
    try {
      const res = await reviewCaseAnalysisFinding(
        caseDetail.id,
        analysis.id,
        findingId,
        { verified },
      );
      setAnalysis((prev) =>
        prev ? { ...prev, findingReviews: res.findingReviews } : prev,
      );
      showToast(
        verified
          ? 'Citação marcada como Conferida no áudio.'
          : 'Conferência removida (voltou para pendente).',
        verified ? 'success' : 'gold',
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao registrar conferência do achado.',
      );
    } finally {
      setBusyFindingId(null);
    }
  };

  const handleCopyCitation = async (
    key: string,
    quote: Parameters<typeof formatForensicCitation>[0],
    isHumanVerified: boolean,
  ) => {
    const formatted = formatForensicCitation(quote, { isHumanVerified });
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedId(key);
      showToast('Citação forense copiada para a área de transferência.', 'success');
      setTimeout(() => {
        setCopiedId((cur) => (cur === key ? null : cur));
      }, 2000);
    } catch {
      // ignora erro de clipboard
    }
  };

  const renderFindingReviewControls = (
    findingId: string,
    quoteToCopy: Parameters<typeof formatForensicCitation>[0],
  ) => {
    const rev = analysis?.findingReviews?.[findingId];
    const isVerified = Boolean(rev?.verified);
    const isBusy = busyFindingId === findingId;
    const revDate = rev?.reviewedAt
      ? new Date(rev.reviewedAt).toLocaleString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    return (
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {isVerified ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleReviewFinding(findingId, false)}
              title="Clique para desfazer conferência humana"
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-600/25 transition hover:bg-emerald-100 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Conferida · {rev?.reviewedByName}
              {revDate ? ` · ${revDate}` : ''}
            </button>
          ) : (
            <>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/25">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                Ancorada no áudio — conferir
              </span>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleReviewFinding(findingId, true)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50"
              >
                {isBusy ? (
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                )}
                Marcar como conferida
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() =>
            void handleCopyCitation(findingId, quoteToCopy, isVerified)
          }
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          {copiedId === findingId ? (
            <>
              <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
              Copiado!
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" aria-hidden="true" />
              Copiar citação
            </>
          )}
        </button>
      </div>
    );
  };

  if (isLoadingInitial) {
    return (
      <div className="flex items-center gap-2 py-10 text-xs text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        Carregando motor probatório...
      </div>
    );
  }

  const result = analysis?.result ?? null;
  const verifiedFindingsCount = Object.values(
    analysis?.findingReviews ?? {},
  ).filter((r) => r.verified).length;

  return (
    <section className="space-y-5" aria-label="Análise Probatória do Processo">
      {/* Painel de Configuração e Disparo */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-indigo-600" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-950">
                Motor de Cruzamento Multi-Vídeo × Peças Processuais
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Cruza todas as audiências concluídas com as peças PDF do processo,
              descartando automaticamente qualquer citação sem lastro literal na
              transcrição.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsExportOpen(true)}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar Word (.docx)
            </button>

            <button
              type="button"
              disabled={
                isRunning ||
                (selectedThesisKeys.length === 0 && !customPoints.trim())
              }
              onClick={() => void handleRunAnalysis()}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Scale className="h-3.5 w-3.5" />
              )}
              {isRunning
                ? 'Analisando prova oral...'
                : 'Executar Análise Cruzada'}
            </button>
          </div>
        </div>

        {unlabeledSpeakers > 0 && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>
              <strong>
                {unlabeledSpeakers} de {speakerTotals.total} depoentes ainda não
                identificados
              </strong>{' '}
              — rotular antes melhora a detecção de Possível Confissão Real e
              alertas de Informante.
            </span>
          </div>
        )}

        {/* Chips de Teses Jurídicas */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">
              Teses Jurídicas para Matriz de Prova
            </span>
            <button
              type="button"
              onClick={() => setShowAllAreas((v) => !v)}
              className="cursor-pointer text-[11px] font-semibold text-indigo-700 hover:underline"
            >
              {showAllAreas
                ? 'Filtrar pela área do processo'
                : 'Mostrar todas as áreas'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {visibleTheses.map((thesis) => {
              const selected = selectedThesisKeys.includes(thesis.key);
              return (
                <button
                  key={thesis.key}
                  type="button"
                  onClick={() => toggleThesis(thesis.key)}
                  className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    selected
                      ? 'bg-slate-950 text-white shadow-xs'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {thesis.title}
                </button>
              );
            })}
          </div>
        </div>

        {/* Pontos Controvertidos */}
        <div className="mt-4">
          <label
            htmlFor="case-custom-points"
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            Pontos Controvertidos / Fatos a Conferir (opcional)
          </label>
          <textarea
            id="case-custom-points"
            rows={2}
            value={customPoints}
            onChange={(e) => setCustomPoints(e.target.value)}
            placeholder="Ex.: Cole os pontos controvertidos da Decisão de Saneamento (Cível) ou fatos específicos que deseja auditar nos depoimentos..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            {error}
          </div>
        )}

        {analysis && result && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-2.5 font-mono text-[11px] text-slate-700">
            <span>
              Última execução:{' '}
              {new Date(analysis.createdAt).toLocaleString('pt-BR')} ·{' '}
              <strong>{result.stats.totalAnchoredFindings}</strong> achado(s)
              ancorado(s) · <strong>{verifiedFindingsCount}</strong>{' '}
              conferido(s) por humanos ·{' '}
              <strong>{analysis.discardedUnanchoredCount}</strong> descartado(s)
              por guardrail
            </span>
            {result.stats.potentialConfessionsCount > 0 && (
              <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-semibold text-rose-800">
                {result.stats.potentialConfessionsCount} Possível(is) Confissão
              </span>
            )}
          </div>
        )}
      </div>

      {/* Resultados em 3 Sub-Abas */}
      {analysis && result ? (
        <div className="space-y-4">
          {result.executiveOverview && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Síntese Probatória Preliminar (sujeita a conferência do
                advogado)
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                {result.executiveOverview}
              </p>
            </div>
          )}

          {/* 3 Sub-Abas */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                {
                  key: 'DOCUMENTS',
                  label: `Depoimentos × Peças (${result.documentContradictions.length})`,
                  icon: FileText,
                },
                {
                  key: 'WITNESSES',
                  label: `Contradições entre Depoentes (${result.witnessContradictions.length})`,
                  icon: Users,
                },
                {
                  key: 'MATRIX',
                  label: `Matriz por Tese & Incidentes (${result.proceduralIncidents.length})`,
                  icon: Gavel,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeSubTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveSubTab(tab.key)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* SUB-ABA 1 — Depoimentos × Peças (PDFs) */}
          {activeSubTab === 'DOCUMENTS' && (
            <div className="space-y-3">
              {result.documentContradictions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                  Nenhuma contradição ou possível confissão entre depoimentos e
                  peças PDF ancorada nesta execução.
                </div>
              ) : (
                result.documentContradictions.map((item) => (
                  <article
                    key={item.id}
                    className={`rounded-2xl border bg-white p-5 shadow-xs ${
                      item.isPotentialConfession
                        ? 'border-rose-300 ring-1 ring-rose-100'
                        : 'border-slate-200/90'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${
                            item.isPotentialConfession
                              ? 'bg-rose-50 text-rose-800 ring-rose-600/30'
                              : item.contradictionType === 'ADMISSAO_FAVORAVEL'
                                ? 'bg-indigo-50 text-indigo-800 ring-indigo-600/20'
                                : 'bg-amber-50 text-amber-800 ring-amber-600/25'
                          }`}
                        >
                          {item.isPotentialConfession
                            ? 'Possível Confissão Real'
                            : item.contradictionType === 'ADMISSAO_FAVORAVEL'
                              ? 'Admissão Favorável'
                              : 'Contradição com Peça'}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-600">
                          Severidade {item.severity}
                        </span>
                      </div>
                    </div>

                    {item.evidentiaryWarning && (
                      <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                        <span>{item.evidentiaryWarning}</span>
                      </div>
                    )}

                    <p className="mt-3 text-sm leading-relaxed text-slate-800">
                      {item.explanation}
                    </p>

                    <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                      {/* Coluna Esquerda: Áudio */}
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {formatSpeakerQuoteLabel(
                              item.videoQuote,
                              caseDetail.area,
                            )}
                          </span>
                          <Link
                            to={buildJumpUrl(
                              item.videoQuote.meetingId,
                              item.videoQuote.startSeconds,
                              item.videoQuote.segmentIds[0],
                            )}
                            className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-1 font-mono text-[11px] font-semibold text-white transition hover:bg-indigo-700"
                          >
                            <Play className="h-2.5 w-2.5 fill-current" />
                            {formatMmSs(item.videoQuote.startSeconds)} (Abrir
                            vídeo)
                          </Link>
                        </div>
                        <p className="mt-1 font-mono text-[10.5px] text-slate-500">
                          {item.videoQuote.hearingLabel} ·{' '}
                          {
                            EVIDENTIARY_WEIGHT_META[
                              item.videoQuote.evidentiaryWeight
                            ].label
                          }
                        </p>
                        <blockquote className="mt-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs italic leading-relaxed text-slate-800">
                          &ldquo;{item.videoQuote.verbatimQuote}&rdquo;
                        </blockquote>
                      </div>

                      {/* Coluna Direita: Peça PDF */}
                      <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {item.documentTitle}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold ring-1 ring-inset ${
                              item.documentAnchored
                                ? 'bg-indigo-50 text-indigo-700 ring-indigo-600/20'
                                : 'bg-slate-100 text-slate-600 ring-slate-500/20'
                            }`}
                          >
                            {item.documentAnchored
                              ? `Ancorado na pág. ${item.documentPage}`
                              : `Pág. ${item.documentPage} (conferir)`}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-[10.5px] text-slate-500">
                          {item.docType}
                        </p>
                        <blockquote className="mt-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs italic leading-relaxed text-slate-700">
                          &ldquo;{item.documentExcerpt}&rdquo;
                        </blockquote>
                      </div>
                    </div>

                    {renderFindingReviewControls(item.id, item.videoQuote)}
                  </article>
                ))
              )}
            </div>
          )}

          {/* SUB-ABA 2 — Contradições entre Depoentes */}
          {activeSubTab === 'WITNESSES' && (
            <div className="space-y-3">
              {result.witnessContradictions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                  Nenhuma contradição entre depoentes ancorada nesta execução.
                </div>
              ) : (
                result.witnessContradictions.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-950">
                        {item.topic}
                      </h3>
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-amber-800 ring-1 ring-amber-600/25">
                        Severidade {item.severity}
                      </span>
                    </div>

                    {item.evidentiaryWarning && (
                      <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                        <span>{item.evidentiaryWarning}</span>
                      </div>
                    )}

                    <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
                      {item.explanation}
                    </p>

                    <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                      {[
                        { label: 'Declaração A', q: item.statementA },
                        { label: 'Declaração B', q: item.statementB },
                      ].map((side) => (
                        <div
                          key={side.label}
                          className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                              {side.label}
                            </span>
                            <Link
                              to={buildJumpUrl(
                                side.q.meetingId,
                                side.q.startSeconds,
                                side.q.segmentIds[0],
                              )}
                              className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white hover:bg-indigo-700"
                            >
                              <Play className="h-2.5 w-2.5 fill-current" />
                              {formatMmSs(side.q.startSeconds)}
                            </Link>
                          </div>
                          <p className="mt-1 text-xs font-bold text-slate-900">
                            {formatSpeakerQuoteLabel(side.q, caseDetail.area)}
                          </p>
                          <p className="font-mono text-[10.5px] text-slate-500">
                            {side.q.hearingLabel} ·{' '}
                            {
                              EVIDENTIARY_WEIGHT_META[side.q.evidentiaryWeight]
                                .label
                            }
                          </p>
                          <blockquote className="mt-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs italic leading-relaxed text-slate-800">
                            &ldquo;{side.q.verbatimQuote}&rdquo;
                          </blockquote>
                        </div>
                      ))}
                    </div>

                    {renderFindingReviewControls(item.id, item.statementA)}
                  </article>
                ))
              )}
            </div>
          )}

          {/* SUB-ABA 3 — Matriz de Prova por Tese & Incidentes Processuais */}
          {activeSubTab === 'MATRIX' && (
            <div className="space-y-5">
              {result.thesisMatrix.map((thesis) => (
                <div
                  key={thesis.thesisKey}
                  className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
                >
                  <h3 className="text-sm font-bold text-slate-950">
                    {thesis.thesisTitle}
                  </h3>
                  <div className="mt-3 space-y-3">
                    {thesis.criteria.map((crit) => {
                      const statusMeta = THESIS_STATUS_META[crit.status];
                      return (
                        <div
                          key={crit.id}
                          className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <p className="text-xs font-bold text-slate-900">
                              {crit.criterion}
                            </p>
                            <span
                              className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${statusMeta.badgeClass}`}
                            >
                              {statusMeta.label}
                            </span>
                          </div>

                          {crit.evidentiaryWarning && (
                            <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                              <span>{crit.evidentiaryWarning}</span>
                            </div>
                          )}

                          <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                            {crit.summary}
                          </p>

                          {crit.evidences.length > 0 && (
                            <div className="mt-2.5 space-y-2">
                              {crit.evidences.map((ev, idx) => (
                                <div
                                  key={`${crit.id}-ev-${idx}`}
                                  className="rounded-lg border border-slate-200 bg-white p-3"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-[11px] font-semibold text-slate-800">
                                      {formatSpeakerQuoteLabel(
                                        ev,
                                        caseDetail.area,
                                      )}{' '}
                                      · {ev.hearingLabel}
                                    </span>
                                    <Link
                                      to={buildJumpUrl(
                                        ev.meetingId,
                                        ev.startSeconds,
                                        ev.segmentIds[0],
                                      )}
                                      className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-600/20 hover:bg-indigo-100"
                                    >
                                      <Play className="h-2.5 w-2.5 fill-current" />
                                      {formatMmSs(ev.startSeconds)}
                                    </Link>
                                  </div>
                                  <p className="mt-1 text-xs italic text-slate-700">
                                    &ldquo;{ev.verbatimQuote}&rdquo;
                                  </p>
                                </div>
                              ))}
                              {renderFindingReviewControls(
                                crit.id,
                                crit.evidences[0],
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Incidentes Processuais Detectados */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Gavel className="h-4 w-4 text-indigo-600" />
                    <h3 className="text-sm font-bold text-slate-950">
                      Incidentes Processuais Detectados (Preliminares &amp;
                      Nulidades)
                    </h3>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                    {result.proceduralIncidents.length} ocorrência(s)
                  </span>
                </div>

                {result.proceduralIncidents.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">
                    Nenhum marcador de contradita, protesto, indeferimento ou
                    cerceamento detectado nas audiências deste processo.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {result.proceduralIncidents.map((inc) => (
                      <div
                        key={inc.id}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-white">
                              {inc.label}
                            </span>
                            <span className="text-xs font-semibold text-slate-800">
                              {formatSpeakerQuoteLabel(inc, caseDetail.area)} ·{' '}
                              {inc.hearingLabel}
                            </span>
                          </div>
                          <Link
                            to={buildJumpUrl(
                              inc.meetingId,
                              inc.startSeconds,
                              inc.segmentId,
                            )}
                            className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white hover:bg-indigo-700"
                          >
                            <Play className="h-2.5 w-2.5 fill-current" />
                            {formatMmSs(inc.startSeconds)}
                          </Link>
                        </div>
                        <blockquote className="mt-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs italic text-slate-700">
                          &ldquo;{inc.verbatimQuote}&rdquo;
                        </blockquote>
                        {renderFindingReviewControls(inc.id, {
                          verbatimQuote: inc.verbatimQuote,
                          speakerKey: inc.speakerKey,
                          speakerName: inc.speakerName,
                          speakerRole: inc.speakerRole,
                          hearingLabel: inc.hearingLabel,
                          startSeconds: inc.startSeconds,
                          endSeconds: inc.endSeconds,
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
          Nenhuma análise probatória executada ainda. Selecione as teses acima e
          clique em <strong>Executar Análise Cruzada</strong>.
        </div>
      )}

      {isExportOpen && (
        <ExportDocxModal
          caseId={caseDetail.id}
          caseTitle={caseDetail.title}
          isSecretJustice={caseDetail.isSecretJustice}
          latestAnalysis={analysis}
          onClose={() => setIsExportOpen(false)}
          onExported={() => onAnalysisCompleted?.()}
        />
      )}
    </section>
  );
}
