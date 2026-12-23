import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  Download,
  FileText,
  Gavel,
  Info,
  Layers,
  Loader2,
  Play,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useCaseAnalysisSocket } from '../hooks/useMeetingSocket';
import {
  type CaseAnalysisRecord,
  type FindingCategory,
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
import {
  AnalysisPanelSkeleton,
  AnimatedNumber,
  AnimatedTabs,
  Button,
  Card,
  EmptyState,
  StatusBadge,
  useToast,
} from './ui';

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

const FINDING_CATEGORY_META: Record<
  FindingCategory,
  { label: string; badgeClass: string }
> = {
  ADMISSAO_RELEVANTE: {
    label: 'Admissão relevante — conferir no áudio',
    badgeClass: 'bg-rose-50 text-rose-800 ring-rose-600/30',
  },
  POSSIVEL_CONTRADICAO: {
    label: 'Possível contradição — conferir contexto',
    badgeClass: 'bg-amber-50 text-amber-900 ring-amber-600/25',
  },
  DIVERGENCIA_TEMPORAL: {
    label: 'Divergência temporal — conferir no áudio',
    badgeClass: 'bg-[#FBF5E6] text-[#6B1D33] ring-[#DFC99B]',
  },
  DIVERGENCIA_NUMERICA: {
    label: 'Divergência numérica — conferir no áudio',
    badgeClass: 'bg-[#FBF5E6] text-[#8C6520] ring-[#DFC99B]',
  },
  INFORMACAO_COMPLEMENTAR: {
    label: 'Informação complementar — revisar',
    badgeClass: 'bg-[#FAF8F4] text-[#5A4D52] ring-[#DDD5C7]',
  },
  CONTEXTO_INSUFICIENTE: {
    label: 'Contexto insuficiente — ouvir entorno',
    badgeClass: 'bg-slate-100 text-slate-700 ring-slate-400/30',
  },
};

function resolveFindingCategoryMeta(params: {
  findingCategory?: FindingCategory;
  isPotentialConfession?: boolean;
  contradictionType?: string;
}): { label: string; badgeClass: string } {
  if (params.findingCategory && FINDING_CATEGORY_META[params.findingCategory]) {
    return FINDING_CATEGORY_META[params.findingCategory];
  }
  if (
    params.isPotentialConfession ||
    params.contradictionType === 'ADMISSAO_FAVORAVEL'
  ) {
    return FINDING_CATEGORY_META.ADMISSAO_RELEVANTE;
  }
  return FINDING_CATEGORY_META.POSSIVEL_CONTRADICAO;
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
    badgeClass: 'bg-[#FBF5E6] text-[#6B1D33] ring-[#DFC99B]',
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<SubTabKey>('DOCUMENTS');
  const [busyFindingId, setBusyFindingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const runInFlightRef = useRef(false);

  const isProcessing =
    analysis?.status === 'RUNNING' || analysis?.status === 'PENDING';

  const refreshLatestAnalysis = useCallback(
    async (notifyOnFinish = false) => {
      try {
        const latest = await fetchLatestCaseAnalysis(caseDetail.id);
        if (!latest) return;
        setAnalysis(latest);
        if (notifyOnFinish) {
          if (latest.status === 'COMPLETED') {
            showToast('Análise probatória concluída com sucesso!', 'success');
            onAnalysisCompleted?.();
          } else if (latest.status === 'FAILED') {
            setError(
              latest.errorMessage ||
                'Falha ao concluir a análise probatória em segundo plano.',
            );
          }
        }
      } catch {
        // Silencioso em polling/ws refresh; próxima tentativa recupera
      }
    },
    [caseDetail.id, onAnalysisCompleted, showToast],
  );

  // Escuta WebSocket 'case.analysis_completed' em tempo real
  useCaseAnalysisSocket({
    caseId: caseDetail.id,
    enabled: !isLoadingInitial,
    onAnalysisCompleted: () => {
      void refreshLatestAnalysis(true);
    },
  });

  // Fallback de polling a cada 3 segundos apenas enquanto status === RUNNING/PENDING
  useEffect(() => {
    if (!isProcessing) {
      return;
    }
    const timer = window.setInterval(() => {
      void fetchLatestCaseAnalysis(caseDetail.id)
        .then((latest) => {
          if (!latest) return;
          setAnalysis(latest);
          if (latest.status === 'COMPLETED') {
            showToast('Análise probatória concluída com sucesso!', 'success');
            onAnalysisCompleted?.();
          } else if (latest.status === 'FAILED') {
            setError(
              latest.errorMessage ||
                'Falha ao concluir a análise probatória em segundo plano.',
            );
          }
        })
        .catch(() => undefined);
    }, 3000);

    return () => {
      window.clearInterval(timer);
    };
  }, [isProcessing, caseDetail.id, onAnalysisCompleted, showToast]);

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
    if (runInFlightRef.current) return;
    runInFlightRef.current = true;
    setIsSubmitting(true);
    setError(null);
    const previousCompleted = analysis?.result
      ? analysis
      : (analysis?.latestCompleted ?? null);
    try {
      const res = await runCaseAnalysis(caseDetail.id, {
        thesisKeys: selectedThesisKeys,
        ...(customPoints.trim() ? { customPoints: customPoints.trim() } : {}),
      });
      if (res.status === 'RUNNING' || res.status === 'PENDING') {
        setAnalysis({
          ...res,
          result: null,
          latestCompleted: previousCompleted,
        });
        showToast(
          'Análise iniciada em segundo plano. Você pode navegar normalmente.',
          'gold',
        );
      } else {
        setAnalysis(res);
        onAnalysisCompleted?.();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao executar análise cruzada.',
      );
    } finally {
      runInFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  const displayAnalysis = analysis?.result
    ? analysis
    : (analysis?.latestCompleted ?? null);

  const handleReviewFinding = async (findingId: string, verified: boolean) => {
    if (!displayAnalysis) return;
    setBusyFindingId(findingId);
    setError(null);
    try {
      const res = await reviewCaseAnalysisFinding(
        caseDetail.id,
        displayAnalysis.id,
        findingId,
        { verified },
      );
      setAnalysis((prev) => {
        if (!prev) return prev;
        if (prev.id === displayAnalysis.id) {
          return { ...prev, findingReviews: res.findingReviews };
        }
        if (prev.latestCompleted?.id === displayAnalysis.id) {
          return {
            ...prev,
            latestCompleted: {
              ...prev.latestCompleted,
              findingReviews: res.findingReviews,
            },
          };
        }
        return prev;
      });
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

  const renderLiteralContext = (
    quote: VerifiedVideoQuote,
    fallbackPrevText?: string | null,
    fallbackNextText?: string | null,
  ) => {
    const actual = quote.actualSegmentText?.trim() || quote.verbatimQuote?.trim();
    const prevText =
      quote.prevSegment?.text?.trim() ||
      quote.prevSegmentText?.trim() ||
      fallbackPrevText?.trim() ||
      null;
    const nextText =
      quote.nextSegment?.text?.trim() ||
      quote.nextSegmentText?.trim() ||
      fallbackNextText?.trim() ||
      null;
    const hasDiffActual = Boolean(
      quote.actualSegmentText?.trim() &&
        quote.actualSegmentText.trim().toLowerCase() !==
          quote.verbatimQuote?.trim().toLowerCase(),
    );
    if (!hasDiffActual && !prevText && !nextText) {
      return null;
    }
    return (
      <details className="mt-2 rounded-lg border border-[#E7DFD3] bg-[#FBF7F0]/70 px-3 py-2 text-[11px] text-slate-700">
        <summary className="cursor-pointer select-none font-semibold text-[#6B1D33] hover:underline">
          Ver contexto literal do segmento ({quote.segmentIds.join(', ')})
        </summary>
        <div className="mt-2 space-y-2">
          {prevText && (
            <div className="rounded-md border border-[#EFEAE0] bg-white/70 px-2.5 py-1.5 text-[#5A4D52]">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wide text-[#8D8186]">
                Fala anterior
                {quote.prevSegment
                  ? ` · ${quote.prevSegment.speakerLabel} · ${formatMmSs(quote.prevSegment.timestampSeconds)}`
                  : ''}
              </p>
              <p className="mt-0.5 leading-relaxed">{prevText}</p>
            </div>
          )}

          {actual && (
            <div className="rounded-md border border-[#DFC99B] border-l-4 border-l-[#6B1D33] bg-white px-2.5 py-1.5 text-[#1F191C]">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wide text-[#6B1D33]">
                Trecho citado ({quote.segmentIds.join(', ')})
              </p>
              <p className="mt-0.5 leading-relaxed">{actual}</p>
            </div>
          )}

          {nextText && (
            <div className="rounded-md border border-[#EFEAE0] bg-white/70 px-2.5 py-1.5 text-[#5A4D52]">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wide text-[#8D8186]">
                Fala posterior
                {quote.nextSegment
                  ? ` · ${quote.nextSegment.speakerLabel} · ${formatMmSs(quote.nextSegment.timestampSeconds)}`
                  : ''}
              </p>
              <p className="mt-0.5 leading-relaxed">{nextText}</p>
            </div>
          )}

          {quote.originalAiSegmentText && (
            <p className="text-[10.5px] text-amber-800">
              Trecho revisado manualmente na transcrição (texto original da IA
              preservado para auditoria).
            </p>
          )}
        </div>
      </details>
    );
  };

  const renderFindingReviewControls = (
    findingId: string,
    quoteToCopy: Parameters<typeof formatForensicCitation>[0],
  ) => {
    const rev = displayAnalysis?.findingReviews?.[findingId];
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
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE0] pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {isVerified ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleReviewFinding(findingId, false)}
              title="Clique para desfazer conferência humana"
              className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-semibold text-[#0F6B4A] ring-1 ring-inset ring-[#0F6B4A]/30 transition hover:bg-[#D1FAE5] disabled:opacity-50"
            >
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Conferida · {rev?.reviewedByName}
              {revDate ? ` · ${revDate}` : ''}
            </button>
          ) : (
            <>
              <StatusBadge
                status="awaiting_review"
                label="Ancorada no áudio — conferir"
              />
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleReviewFinding(findingId, true)}
                className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E5DEC9] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3F3539] transition hover:border-[#0F6B4A]/40 hover:bg-[#ECFDF5] hover:text-[#0F6B4A] disabled:opacity-50"
              >
                {isBusy ? (
                  <Loader2
                    className="h-3 w-3 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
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
          className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E5DEC9] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3F3539] transition hover:bg-[#FAF8F4]"
        >
          {copiedId === findingId ? (
            <>
              <Check className="h-3 w-3 text-[#0F6B4A]" aria-hidden="true" />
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
    return <AnalysisPanelSkeleton />;
  }

  const result = displayAnalysis?.result ?? null;
  const showConfigFields = !result || isConfigOpen;
  const verifiedFindingsCount = Object.values(
    displayAnalysis?.findingReviews ?? {},
  ).filter((r) => r.verified).length;
  const discardReasons = result?.stats.discardReasons;
  const pdfDiscardsTotal = discardReasons
    ? (discardReasons.pdfUnanchored ?? 0) +
      (discardReasons.pdfNegationMismatch ?? 0) +
      (discardReasons.pdfNumericMismatch ?? 0) +
      (discardReasons.pdfQuantifierMismatch ?? 0)
    : 0;
  const discardReasonsTooltip = discardReasons
    ? `Descartes do Verificador Forense V3 — Negações: ${discardReasons.negationMismatch} · Números/horários: ${discardReasons.numericMismatch} · Quantificadores: ${discardReasons.quantifierMismatch ?? 0} · Falante incompatível: ${discardReasons.speakerRoleMismatch ?? 0} · Lado PDF: ${pdfDiscardsTotal} · Não ancoradas: ${discardReasons.unanchored} · Segmento ausente: ${discardReasons.missingSegment}`
    : 'Citações sem lastro literal ou com inversão semântica descartadas automaticamente pelo Verificador Forense V3.';

  return (
    <section className="space-y-5" aria-label="Análise Probatória do Processo">
      {/* Banner Assíncrono Não-Bloqueante (202 Accepted) */}
      {isProcessing && (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-2xl border border-[#B5893D]/40 bg-[#FBF7F0] px-5 py-4 shadow-xs sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-[#6B1D33]" />
            <div>
              <p className="text-sm font-bold text-[#6B1D33]">
                Análise probatória em processamento em segundo plano...
              </p>
              <p className="mt-0.5 text-xs text-slate-700">
                O motor Map-Reduce + Verificador Forense V2 está auditando 100%
                das falas e peças PDF. Você pode navegar normalmente — a tela
                será atualizada automaticamente ao concluir.
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#6B1D33]/10 px-3 py-1 font-mono text-[11px] font-semibold text-[#6B1D33]">
            Em execução
          </span>
        </div>
      )}

      {analysis?.status === 'FAILED' && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
          <div>
            <p className="font-bold">
              A última tentativa de análise probatória falhou.
            </p>
            <p className="mt-0.5">
              {analysis.errorMessage ||
                'Erro inesperado ao processar o cruzamento. Tente novamente em instantes.'}
            </p>
          </div>
        </div>
      )}

      {/* Painel de Configuração e Disparo */}
      <Card padding="lg">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#6B1D33]" aria-hidden="true" />
              <h2 className="font-editorial text-lg font-semibold text-[#1F191C]">
                Motor de Cruzamento Multi-Vídeo × Peças Processuais
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#5A4D52]">
              Cruza 100% das audiências concluídas com as peças PDF do processo,
              validando negações, horários e trechos literais no Verificador
              Forense V2.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {result && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsConfigOpen((v) => !v)}
                rightIcon={
                  isConfigOpen ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )
                }
              >
                {isConfigOpen ? 'Ocultar teses' : 'Configurar teses'}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsExportOpen(true)}
              leftIcon={<Download className="h-3.5 w-3.5" />}
            >
              Exportar Word (.docx)
            </Button>

            <Button
              variant="primary"
              size="sm"
              disabled={
                isSubmitting ||
                isProcessing ||
                (selectedThesisKeys.length === 0 && !customPoints.trim())
              }
              loading={isSubmitting || isProcessing}
              loadingLabel={
                isSubmitting
                  ? 'Enfileirando análise...'
                  : 'Analisando em segundo plano...'
              }
              onClick={() => void handleRunAnalysis()}
              leftIcon={
                !isSubmitting && !isProcessing ? (
                  <Scale className="h-3.5 w-3.5" />
                ) : undefined
              }
            >
              Executar Análise Cruzada
            </Button>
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

        {/* Chips de Teses Jurídicas + Pontos Controvertidos (recolhíveis quando já existe análise) */}
        <AnimatePresence initial={false}>
          {showConfigFields && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="mt-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#3F3539]">
                    Teses Jurídicas para Matriz de Prova
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAllAreas((v) => !v)}
                    className="oitiva-focus cursor-pointer rounded text-[11px] font-semibold text-[#6B1D33] hover:underline"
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
                        className={`oitiva-focus cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? 'bg-[#6B1D33] text-white shadow-xs'
                            : 'border border-[#E7DFD3] bg-[#FBF7F0]/60 text-[#3F3539] hover:bg-[#FBF7F0]'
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
                  className="mb-1 block text-xs font-semibold text-[#3F3539]"
                >
                  Pontos Controvertidos / Fatos a Conferir (opcional)
                </label>
                <textarea
                  id="case-custom-points"
                  rows={2}
                  value={customPoints}
                  onChange={(e) => setCustomPoints(e.target.value)}
                  placeholder="Ex.: Cole os pontos controvertidos da Decisão de Saneamento (Cível) ou fatos específicos que deseja auditar nos depoimentos..."
                  className="oitiva-focus w-full rounded-xl border border-[#DDD5C7] bg-[#FAF8F4] p-3 text-xs text-[#1F191C] placeholder:text-[#968A8E] focus:border-[#B5893D] focus:bg-white focus:outline-none"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            {error}
          </div>
        )}

        {displayAnalysis && result && (
          <div className="mt-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7DFD3] bg-[#FBF7F0]/70 px-4 py-2.5 font-mono text-[11px] text-slate-700">
              <span>
                Última execução:{' '}
                {new Date(displayAnalysis.createdAt).toLocaleString('pt-BR')} ·{' '}
                <strong>
                  <AnimatedNumber value={result.stats.totalAnchoredFindings} />
                </strong>{' '}
                achado(s) ancorado(s) ·{' '}
                <strong className="text-[#0F6B4A]">
                  <AnimatedNumber value={verifiedFindingsCount} />
                </strong>{' '}
                conferido(s) por humanos
              </span>
              {result.stats.potentialConfessionsCount > 0 && (
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-semibold text-rose-800">
                  {result.stats.potentialConfessionsCount} Possível(is) Confissão
                </span>
              )}
            </div>

            {/* Chips de Transparência Forense V2 */}
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DFD3] bg-white px-2.5 py-1 font-medium text-slate-700">
                <Layers className="h-3 w-3 text-[#6B1D33]" aria-hidden="true" />
                Cobertura: {result.stats.transcriptCoveragePct ?? 100}% das falas
                {result.stats.usedMapReduce && result.stats.mapBlocksProcessed
                  ? ` (Map-Reduce · ${result.stats.mapBlocksProcessed} blocos)`
                  : ''}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium ring-1 ring-inset ${
                  result.stats.modelTier === 'ENTERPRISE'
                    ? 'bg-[#6B1D33]/10 text-[#6B1D33] ring-[#6B1D33]/25'
                    : 'bg-slate-50 text-slate-700 ring-slate-300/60'
                }`}
              >
                <Cpu className="h-3 w-3" aria-hidden="true" />
                Motor:{' '}
                {result.stats.modelTier === 'ENTERPRISE'
                  ? 'Modelo Avançado (Banca)'
                  : 'Padrão'}
              </span>

              {typeof result.stats.ragChunksUsed === 'number' &&
                result.stats.ragChunksUsed > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DFD3] bg-white px-2.5 py-1 font-medium text-slate-700">
                    <FileText className="h-3 w-3 text-[#B5893D]" aria-hidden="true" />
                    PDFs: {result.stats.ragChunksUsed} trecho(s) (
                    {result.stats.ragMode === 'PGVECTOR'
                      ? 'RAG Semântico'
                      : 'Busca Lexical'}
                    )
                  </span>
                )}

              <span
                title={discardReasonsTooltip}
                className="inline-flex cursor-help items-center gap-1.5 rounded-full border border-[#B5893D]/40 bg-[#FBF7F0] px-2.5 py-1 font-medium text-[#6B1D33]"
              >
                <ShieldCheck className="h-3 w-3 text-[#B5893D]" aria-hidden="true" />
                Verificador V3: {displayAnalysis.discardedUnanchoredCount}{' '}
                descartado(s)
              </span>
            </div>
          </div>
        )}
      </Card>

      {/* Resultados em 3 Sub-Abas */}
      {displayAnalysis && result ? (
        <div className="space-y-4">
          {/* Banner Permanente de Não-Exaustividade (Fase 9) */}
          <div
            role="note"
            className="flex items-start gap-2.5 rounded-xl border border-[#DFC99B] bg-[#FBF6EB]/85 px-4 py-2.5 text-xs text-[#521426]"
          >
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-[#B5893D]"
              aria-hidden="true"
            />
            <span>
              <strong>Análise automatizada de apoio</strong> — não é exaustiva e
              não substitui a audição integral pelo advogado. Confira cada
              trecho no áudio original antes de protocolar.
            </span>
          </div>
          {result.executiveOverview && (
            <Card padding="md">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B5893D]">
                Síntese Probatória Preliminar (sujeita a conferência do
                advogado)
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#1F191C]">
                {result.executiveOverview}
              </p>
            </Card>
          )}

          {/* 3 Sub-Abas com AnimatedTabs */}
          <div className="-mx-1 overflow-x-auto px-1 pb-1">
            <AnimatedTabs<SubTabKey>
              ariaLabel="Categorias da análise probatória"
              size="sm"
              layoutId="case-analysis-subtabs"
              value={activeSubTab}
              onChange={setActiveSubTab}
              items={[
                {
                  id: 'DOCUMENTS',
                  label: 'Depoimentos × Peças',
                  count: result.documentContradictions.length,
                  icon: <FileText className="h-3.5 w-3.5" aria-hidden="true" />,
                },
                {
                  id: 'WITNESSES',
                  label: 'Contradições entre Depoentes',
                  count: result.witnessContradictions.length,
                  icon: <Users className="h-3.5 w-3.5" aria-hidden="true" />,
                },
                {
                  id: 'MATRIX',
                  label: 'Matriz por Tese & Incidentes',
                  count: result.proceduralIncidents.length,
                  icon: <Gavel className="h-3.5 w-3.5" aria-hidden="true" />,
                },
              ]}
            />
          </div>

          {/* SUB-ABA 1 — Depoimentos × Peças (PDFs) */}
          {activeSubTab === 'DOCUMENTS' && (
            <div className="space-y-3">
              {result.documentContradictions.length === 0 ? (
                <EmptyState
                  icon={<FileText className="h-5 w-5" />}
                  title="Nenhuma contradição entre depoimentos e peças PDF"
                  description="Esta execução não encontrou divergências ancoradas entre as falas transcritas e os PDFs anexados. Consulte a Matriz por Tese ou a transcrição completa para conferência."
                />
              ) : (
                result.documentContradictions.map((item) => {
                  const categoryMeta = resolveFindingCategoryMeta({
                    findingCategory: item.findingCategory,
                    isPotentialConfession: item.isPotentialConfession,
                    contradictionType: item.contradictionType,
                  });
                  return (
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
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${categoryMeta.badgeClass}`}
                        >
                          {categoryMeta.label}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-600">
                          Severidade {item.severity}
                        </span>
                      </div>
                    </div>

                    {item.divergenceReason && (
                      <p className="mt-2 text-xs font-medium text-[#6B1D33]">
                        Motivo técnico: {item.divergenceReason}
                      </p>
                    )}

                    {item.evidentiaryWarning && (
                      <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                        <span>{item.evidentiaryWarning}</span>
                      </div>
                    )}

                    <p className="mt-3 text-sm leading-relaxed text-slate-800">
                      {item.explanation}
                    </p>

                    {/* Layout Forensic Diff: Áudio vs. Peça PDF com medalhão central */}
                    <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_1fr] md:items-stretch">
                      {/* Coluna Esquerda: Fala no Áudio */}
                      <div className="rounded-xl border border-[#E5DEC9] border-l-4 border-l-[#6B1D33] bg-[#FAF8F4] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1F191C]">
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
                            className="oitiva-focus inline-flex items-center gap-1 rounded-full bg-[#6B1D33] px-2.5 py-1 font-mono text-[11px] font-semibold text-white transition hover:bg-[#531426]"
                          >
                            <Play className="h-2.5 w-2.5 fill-current" />
                            {formatMmSs(item.videoQuote.startSeconds)} (Abrir
                            vídeo)
                          </Link>
                        </div>
                        <p className="mt-1 font-mono text-[10.5px] text-[#5A4D52]">
                          {item.videoQuote.hearingLabel} ·{' '}
                          {
                            EVIDENTIARY_WEIGHT_META[
                              item.videoQuote.evidentiaryWeight
                            ].label
                          }
                        </p>
                        <blockquote className="font-editorial mt-2.5 rounded-lg border border-[#EFEAE0] bg-white px-3.5 py-2.5 text-[13px] italic leading-relaxed text-[#1F191C]">
                          &ldquo;{item.videoQuote.verbatimQuote}&rdquo;
                        </blockquote>
                        {renderLiteralContext(
                          item.videoQuote,
                          item.prevSegmentText,
                          item.nextSegmentText,
                        )}
                      </div>

                      {/* Divisor central Forensic Diff */}
                      <div className="flex items-center justify-center py-0.5 md:flex-col md:px-1">
                        <span
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-bold shadow-2xs ${
                            item.isPotentialConfession
                              ? 'border-[#9F1239]/35 bg-[#FFF1F2] text-[#9F1239]'
                              : 'border-[#DFC99B] bg-[#FBF5E6] text-[#6B1D33]'
                          }`}
                          title={
                            item.isPotentialConfession
                              ? 'Possível Confissão Real'
                              : 'Contradição Direta'
                          }
                        >
                          ≠
                        </span>
                      </div>

                      {/* Coluna Direita: Peça PDF */}
                      <div className="rounded-xl border border-[#E5DEC9] border-l-4 border-l-[#B5893D] bg-[#FAF8F4] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1F191C]">
                            {item.documentTitle}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold ring-1 ring-inset ${
                              item.documentAnchored
                                ? 'bg-[#FBF5E6] text-[#6B1D33] ring-[#DFC99B]'
                                : 'bg-[#EFEAE0] text-[#5A4D52] ring-[#D4C8B6]'
                            }`}
                          >
                            {item.documentAnchored
                              ? `Ancorado na pág. ${item.documentPage}`
                              : `Pág. ${item.documentPage} (conferir)`}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-[10.5px] text-[#5A4D52]">
                          {item.docType}
                        </p>
                        <blockquote className="font-editorial mt-2.5 rounded-lg border border-[#EFEAE0] bg-white px-3.5 py-2.5 text-[13px] italic leading-relaxed text-[#3F3539]">
                          &ldquo;{item.documentExcerpt}&rdquo;
                        </blockquote>
                      </div>
                    </div>

                    {renderFindingReviewControls(item.id, item.videoQuote)}
                  </article>
                  );
                })
              )}
            </div>
          )}

          {/* SUB-ABA 2 — Contradições entre Depoentes */}
          {activeSubTab === 'WITNESSES' && (
            <div className="space-y-3">
              {result.witnessContradictions.length === 0 ? (
                <EmptyState
                  icon={<Users className="h-5 w-5" />}
                  title="Nenhuma contradição entre depoentes"
                  description="Não foram detectadas divergências ancoradas entre declarações de diferentes depoentes nesta execução."
                />
              ) : (
                result.witnessContradictions.map((item) => {
                  const witCategoryMeta = resolveFindingCategoryMeta({
                    findingCategory: item.findingCategory,
                  });
                  return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-950">
                          {item.topic}
                        </h3>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${witCategoryMeta.badgeClass}`}
                        >
                          {witCategoryMeta.label}
                        </span>
                      </div>
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-amber-800 ring-1 ring-amber-600/25">
                        Severidade {item.severity}
                      </span>
                    </div>

                    {item.divergenceReason && (
                      <p className="mt-2 text-xs font-medium text-[#6B1D33]">
                        Motivo técnico: {item.divergenceReason}
                      </p>
                    )}

                    {item.evidentiaryWarning && (
                      <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                        <span>{item.evidentiaryWarning}</span>
                      </div>
                    )}

                    <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
                      {item.explanation}
                    </p>

                    {/* Layout Forensic Diff: Declaração A vs. Declaração B */}
                    <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_1fr] md:items-stretch">
                      <div className="rounded-xl border border-[#E5DEC9] border-l-4 border-l-[#6B1D33] bg-[#FAF8F4] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-[#6B1D33]">
                            Declaração A
                          </span>
                          <Link
                            to={buildJumpUrl(
                              item.statementA.meetingId,
                              item.statementA.startSeconds,
                              item.statementA.segmentIds[0],
                            )}
                            className="oitiva-focus inline-flex items-center gap-1 rounded-full bg-[#6B1D33] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white transition hover:bg-[#531426]"
                          >
                            <Play className="h-2.5 w-2.5 fill-current" />
                            {formatMmSs(item.statementA.startSeconds)}
                          </Link>
                        </div>
                        <p className="mt-1 text-xs font-bold text-[#1F191C]">
                          {formatSpeakerQuoteLabel(
                            item.statementA,
                            caseDetail.area,
                          )}
                        </p>
                        <p className="font-mono text-[10.5px] text-[#5A4D52]">
                          {item.statementA.hearingLabel} ·{' '}
                          {
                            EVIDENTIARY_WEIGHT_META[
                              item.statementA.evidentiaryWeight
                            ].label
                          }
                        </p>
                        <blockquote className="font-editorial mt-2.5 rounded-lg border border-[#EFEAE0] bg-white px-3.5 py-2.5 text-[13px] italic leading-relaxed text-[#1F191C]">
                          &ldquo;{item.statementA.verbatimQuote}&rdquo;
                        </blockquote>
                        {renderLiteralContext(item.statementA)}
                      </div>

                      <div className="flex items-center justify-center py-0.5 md:flex-col md:px-1">
                        <span
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DFC99B] bg-[#FBF5E6] font-mono text-xs font-bold text-[#6B1D33] shadow-2xs"
                          title="Contradição entre Depoentes"
                        >
                          ≠
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#E5DEC9] border-l-4 border-l-[#B5893D] bg-[#FAF8F4] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-[#92400E]">
                            Declaração B
                          </span>
                          <Link
                            to={buildJumpUrl(
                              item.statementB.meetingId,
                              item.statementB.startSeconds,
                              item.statementB.segmentIds[0],
                            )}
                            className="oitiva-focus inline-flex items-center gap-1 rounded-full bg-[#6B1D33] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white transition hover:bg-[#531426]"
                          >
                            <Play className="h-2.5 w-2.5 fill-current" />
                            {formatMmSs(item.statementB.startSeconds)}
                          </Link>
                        </div>
                        <p className="mt-1 text-xs font-bold text-[#1F191C]">
                          {formatSpeakerQuoteLabel(
                            item.statementB,
                            caseDetail.area,
                          )}
                        </p>
                        <p className="font-mono text-[10.5px] text-[#5A4D52]">
                          {item.statementB.hearingLabel} ·{' '}
                          {
                            EVIDENTIARY_WEIGHT_META[
                              item.statementB.evidentiaryWeight
                            ].label
                          }
                        </p>
                        <blockquote className="font-editorial mt-2.5 rounded-lg border border-[#EFEAE0] bg-white px-3.5 py-2.5 text-[13px] italic leading-relaxed text-[#1F191C]">
                          &ldquo;{item.statementB.verbatimQuote}&rdquo;
                        </blockquote>
                        {renderLiteralContext(item.statementB)}
                      </div>
                    </div>

                    {renderFindingReviewControls(item.id, item.statementA)}
                  </article>
                  );
                })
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
                                      className="oitiva-focus inline-flex items-center gap-1 rounded-full bg-[#FBF5E6] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#6B1D33] ring-1 ring-[#DFC99B] transition hover:bg-[#F5EBD4]"
                                    >
                                      <Play className="h-2.5 w-2.5 fill-current" />
                                      {formatMmSs(ev.startSeconds)}
                                    </Link>
                                  </div>
                                  <p className="mt-1 text-xs italic text-slate-700">
                                    &ldquo;{ev.verbatimQuote}&rdquo;
                                  </p>
                                  {renderLiteralContext(ev)}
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
                    <Gavel className="h-4 w-4 text-[#6B1D33]" />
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
                            <span className="rounded-md bg-[#2B0F18] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#EAD09B]">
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
                            className="oitiva-focus inline-flex items-center gap-1 rounded-full bg-[#6B1D33] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white transition hover:bg-[#531426]"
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
        <EmptyState
          icon={<Scale className="h-6 w-6" />}
          title="Nenhuma análise probatória executada ainda"
          description="Selecione as teses jurídicas acima (ou cole pontos controvertidos) e clique em Executar Análise Cruzada para confrontar depoimentos e peças PDF."
        />
      )}

      {isExportOpen && (
        <ExportDocxModal
          caseId={caseDetail.id}
          caseTitle={caseDetail.title}
          isSecretJustice={caseDetail.isSecretJustice}
          latestAnalysis={displayAnalysis}
          onClose={() => setIsExportOpen(false)}
          onExported={() => onAnalysisCompleted?.()}
        />
      )}
    </section>
  );
}
