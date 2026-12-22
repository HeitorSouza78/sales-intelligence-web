import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  X,
} from 'lucide-react';
import {
  type CaseAnalysisRecord,
  exportCaseDocx,
  fetchLatestCaseAnalysis,
} from '../services/api';
import { useToast } from './ui/ToastProvider';

interface ExportDocxModalProps {
  caseId: string;
  caseTitle: string;
  isSecretJustice: boolean;
  latestAnalysis?: CaseAnalysisRecord | null;
  onClose: () => void;
  onExported?: () => void;
}

export function ExportDocxModal({
  caseId,
  caseTitle,
  isSecretJustice,
  latestAnalysis: providedAnalysis,
  onClose,
  onExported,
}: ExportDocxModalProps) {
  const { showToast } = useToast();
  const [analysis, setAnalysis] = useState<CaseAnalysisRecord | null>(
    providedAnalysis ?? null,
  );
  const [isLoadingAnalysis, setIsLoadingAnalysis] = useState(
    providedAnalysis === undefined,
  );
  const [onlyVerifiedFindings, setOnlyVerifiedFindings] = useState(false);
  const [includeDocumentContradictions, setIncludeDocumentContradictions] =
    useState(true);
  const [includeWitnessContradictions, setIncludeWitnessContradictions] =
    useState(true);
  const [includeThesisMatrix, setIncludeThesisMatrix] = useState(true);
  const [includeIncidents, setIncludeIncidents] = useState(true);
  const [includeFullTranscript, setIncludeFullTranscript] = useState(false);
  const [exportJustification, setExportJustification] = useState('');

  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const justificationTrimmed = exportJustification.trim();
  const isJustificationMissing =
    isSecretJustice && justificationTrimmed.length < 8;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isExporting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExporting, onClose]);

  useEffect(() => {
    if (providedAnalysis !== undefined) return;
    let active = true;
    fetchLatestCaseAnalysis(caseId)
      .then((data) => {
        if (active) setAnalysis(data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setIsLoadingAnalysis(false);
      });
    return () => {
      active = false;
    };
  }, [caseId, providedAnalysis]);

  const result = analysis?.result ?? null;
  const reviews = analysis?.findingReviews ?? {};

  const findingIds: string[] = result
    ? [
        ...(includeDocumentContradictions
          ? result.documentContradictions.map((d) => d.id)
          : []),
        ...(includeWitnessContradictions
          ? result.witnessContradictions.map((w) => w.id)
          : []),
        ...(includeThesisMatrix
          ? result.thesisMatrix.flatMap((t) =>
              t.criteria.filter((c) => c.evidences.length > 0).map((c) => c.id),
            )
          : []),
        ...(includeIncidents
          ? result.proceduralIncidents.map((inc) => inc.id)
          : []),
      ]
    : [];

  const totalFindings = findingIds.length;
  const verifiedCount = findingIds.filter(
    (id) => reviews[id]?.verified === true,
  ).length;
  const unverifiedCount = Math.max(0, totalFindings - verifiedCount);

  const handleDownload = async () => {
    if (isJustificationMissing) {
      setError(
        'Informe a justificativa da exportação (mínimo de 8 caracteres) para processos sob Segredo de Justiça.',
      );
      return;
    }
    setIsExporting(true);
    setError(null);
    try {
      const { blob, fileName } = await exportCaseDocx(caseId, {
        ...(analysis?.id ? { analysisId: analysis.id } : {}),
        ...(justificationTrimmed
          ? { exportJustification: justificationTrimmed }
          : {}),
        onlyVerifiedFindings,
        includeDocumentContradictions,
        includeWitnessContradictions,
        includeThesisMatrix,
        includeIncidents,
        includeFullTranscript,
      });

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      showToast('Caderno de Prova (.docx) exportado com sucesso.', 'success');
      onExported?.();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao exportar o Caderno de Prova (.docx).',
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B090F]/65 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-docx-modal-title"
        className="w-full max-w-lg rounded-2xl border border-[#E5DDD0] bg-white p-6 shadow-[var(--shadow-oitiva-modal)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FBF6EB] text-[#6B1D33] ring-1 ring-inset ring-[#DFC99B]">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="export-docx-modal-title"
                className="text-base font-bold text-slate-950"
              >
                Exportar Caderno de Prova (.docx)
              </h2>
              <p className="text-xs text-slate-500">{caseTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Resumo de Conferência Humana */}
        <div className="mt-4">
          {isLoadingAnalysis ? (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Carregando resumo de conferência humana...
            </div>
          ) : totalFindings === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
              Nenhuma análise probatória com achados selecionados ainda. O Word
              será gerado com a identificação do processo, depoentes rotulados e
              (se marcado) o apêndice de transcrição.
            </div>
          ) : unverifiedCount > 0 ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>
                <strong>
                  {unverifiedCount} de {totalFindings} achados ainda não foram
                  conferidos no áudio.
                </strong>{' '}
                Eles sairão marcados no Word com aviso obrigatório de revisão —
                ou marque a opção abaixo para exportar apenas achados já
                conferidos ({verifiedCount}).
              </span>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs leading-relaxed text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>
                <strong>
                  Todos os {totalFindings} achados selecionados possuem
                  conferência humana registrada no áudio.
                </strong>
              </span>
            </div>
          )}

          {isSecretJustice && (
            <div className="mt-3 space-y-2 rounded-xl border border-rose-200 bg-rose-50/80 p-3.5">
              <p className="text-[11px] font-semibold leading-relaxed text-rose-900">
                Processo sob Segredo de Justiça (Art. 189 do CPC): seu nome,
                e-mail e data/hora sairão gravados no rodapé confidencial de
                todas as páginas do Word e no log de auditoria.
              </p>
              <div>
                <label
                  htmlFor="export-docx-justification"
                  className="block text-[11px] font-bold text-rose-950"
                >
                  Justificativa da exportação (Segredo de Justiça) *
                </label>
                <input
                  id="export-docx-justification"
                  type="text"
                  required
                  minLength={8}
                  maxLength={500}
                  value={exportJustification}
                  onChange={(e) => setExportJustification(e.target.value)}
                  placeholder="Ex.: Elaboração de Razões Finais — prazo fatal"
                  className="oitiva-focus mt-1 h-9 w-full rounded-lg border border-rose-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400"
                />
                <p className="mt-1 text-[10.5px] text-rose-800">
                  Mínimo de 8 caracteres ({justificationTrimmed.length}/8).
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Opções de Seções */}
        <div className="mt-4 space-y-2.5">
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
            <input
              type="checkbox"
              checked={onlyVerifiedFindings}
              onChange={(e) => setOnlyVerifiedFindings(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-slate-950"
            />
            <div>
              <span className="font-semibold text-slate-900">
                Exportar somente achados já conferidos no áudio ({verifiedCount})
              </span>
              {onlyVerifiedFindings && verifiedCount === 0 && (
                <p className="mt-1 text-[11px] text-amber-800">
                  Nenhum achado conferido ainda: apenas identificação, depoentes
                  e transcrição (se marcada) serão incluídos.
                </p>
              )}
            </div>
          </label>

          <p className="pt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Seções incluídas no Word (ABNT · Recuo 4 cm)
          </p>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {[
              {
                label: 'Depoimentos × Peças (PDFs)',
                checked: includeDocumentContradictions,
                set: setIncludeDocumentContradictions,
              },
              {
                label: 'Contradições entre Depoentes',
                checked: includeWitnessContradictions,
                set: setIncludeWitnessContradictions,
              },
              {
                label: 'Matriz de Prova por Tese',
                checked: includeThesisMatrix,
                set: setIncludeThesisMatrix,
              },
              {
                label: 'Incidentes Processuais',
                checked: includeIncidents,
                set: setIncludeIncidents,
              },
            ].map((opt) => (
              <label
                key={opt.label}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={opt.checked}
                  onChange={(e) => opt.set(e.target.checked)}
                  className="rounded border-slate-300 text-slate-950"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs text-slate-800 hover:bg-slate-50">
            <input
              type="checkbox"
              checked={includeFullTranscript}
              onChange={(e) => setIncludeFullTranscript(e.target.checked)}
              className="rounded border-slate-300 text-slate-950"
            />
            <span>
              Incluir Apêndice com Transcrição Completa Rotulada (com edições
              manuais)
            </span>
          </label>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800"
          >
            {error}
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isExporting || isJustificationMissing}
            onClick={() => void handleDownload()}
            className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#6B1D33] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#521426] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isExporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {isExporting
              ? 'Gerando Word...'
              : 'Baixar Caderno de Prova (.docx)'}
          </button>
        </div>
      </div>
    </div>
  );
}
