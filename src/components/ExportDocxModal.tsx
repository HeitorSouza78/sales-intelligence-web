import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
} from 'lucide-react';
import {
  type CaseAnalysisRecord,
  exportCaseDocx,
  fetchLatestCaseAnalysis,
} from '../services/api';
import { Button, Input, Modal, useToast } from './ui';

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
  // Trava síncrona contra duplo clique antes do re-render
  const exportInFlightRef = useRef(false);

  const justificationTrimmed = exportJustification.trim();
  const isJustificationMissing =
    isSecretJustice && justificationTrimmed.length < 8;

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
    if (exportInFlightRef.current) return;
    if (isJustificationMissing) {
      setError(
        'Informe a justificativa da exportação (mínimo de 8 caracteres) para processos sob Segredo de Justiça.',
      );
      return;
    }

    exportInFlightRef.current = true;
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

      if (!blob || blob.size === 0) {
        throw new Error(
          'O servidor retornou um arquivo vazio. Tente exportar novamente.',
        );
      }

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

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
      exportInFlightRef.current = false;
      setIsExporting(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => {
        if (!isExporting) onClose();
      }}
      title="Exportar Caderno de Prova (.docx)"
      subtitle={caseTitle}
      icon={<FileText className="h-5 w-5 text-[#6B1D33]" />}
      size="md"
      preventClose={isExporting}
      titleId="export-docx-modal-title"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isExporting}
            onClick={onClose}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={isExporting || isJustificationMissing}
            loading={isExporting}
            loadingLabel="Gerando Word..."
            onClick={() => void handleDownload()}
            leftIcon={
              !isExporting ? <Download className="h-3.5 w-3.5" /> : undefined
            }
          >
            Baixar Caderno de Prova (.docx)
          </Button>
        </>
      }
    >
      {/* Resumo de Conferência Humana */}
      <div className="space-y-3">
        {isLoadingAnalysis ? (
          <div className="flex items-center gap-2 rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] p-3.5 text-xs text-[#5A4D52]">
            <Loader2
              className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none text-[#6B1D33]"
              aria-hidden="true"
            />
            Carregando resumo de conferência humana...
          </div>
        ) : totalFindings === 0 ? (
          <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] p-3.5 text-xs text-[#5A4D52]">
            Nenhuma análise probatória com achados selecionados ainda. O Word
            será gerado com a identificação do processo, depoentes rotulados e
            (se marcado) o apêndice de transcrição.
          </div>
        ) : unverifiedCount > 0 ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#B5893D]/45 bg-[#FFFBEB] p-3.5 text-xs leading-relaxed text-[#92400E]">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-[#B5893D]"
              aria-hidden="true"
            />
            <span>
              <strong>
                {unverifiedCount} de {totalFindings} achados ainda não foram
                conferidos no áudio.
              </strong>{' '}
              Eles sairão marcados no Word com aviso obrigatório de revisão — ou
              marque a opção abaixo para exportar apenas achados já conferidos (
              {verifiedCount}).
            </span>
          </div>
        ) : (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#0F6B4A]/30 bg-[#ECFDF5] p-3.5 text-xs leading-relaxed text-[#0F6B4A]">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>
              <strong>
                Todos os {totalFindings} achados selecionados possuem
                conferência humana registrada no áudio.
              </strong>
            </span>
          </div>
        )}

        {isSecretJustice && (
          <div className="space-y-2 rounded-xl border border-[#9F1239]/25 bg-[#FFF1F2]/90 p-3.5">
            <p className="text-[11px] font-semibold leading-relaxed text-[#9F1239]">
              Processo sob Segredo de Justiça (Art. 189 do CPC): seu nome,
              e-mail e data/hora sairão gravados no rodapé confidencial de todas
              as páginas do Word e no log de auditoria.
            </p>
            <div>
              <label
                htmlFor="export-docx-justification"
                className="block text-[11px] font-bold text-[#881337]"
              >
                Justificativa da exportação (Segredo de Justiça) *
              </label>
              <Input
                id="export-docx-justification"
                type="text"
                required
                disabled={isExporting}
                minLength={8}
                maxLength={500}
                value={exportJustification}
                onChange={(e) => setExportJustification(e.target.value)}
                placeholder="Ex.: Elaboração de Razões Finais — prazo fatal"
                className="mt-1 h-9 border-[#9F1239]/30 text-xs"
              />
              <p className="mt-1 font-mono text-[10.5px] text-[#9F1239]">
                Mínimo de 8 caracteres ({justificationTrimmed.length}/8).
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Opções de Seções */}
      <div className="mt-4 space-y-2.5">
        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] p-3 text-xs">
          <input
            type="checkbox"
            disabled={isExporting}
            checked={onlyVerifiedFindings}
            onChange={(e) => setOnlyVerifiedFindings(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[#DDD5C7] accent-[#6B1D33]"
          />
          <div>
            <span className="font-semibold text-[#1F191C]">
              Exportar somente achados já conferidos no áudio ({verifiedCount})
            </span>
            {onlyVerifiedFindings && verifiedCount === 0 && (
              <p className="mt-1 text-[11px] text-[#92400E]">
                Nenhum achado conferido ainda: apenas identificação, depoentes e
                transcrição (se marcada) serão incluídos.
              </p>
            )}
          </div>
        </label>

        <p className="pt-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#786B70]">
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
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#E5DEC9] bg-white px-3 py-2 text-xs text-[#1F191C] transition hover:bg-[#FAF8F4]"
            >
              <input
                type="checkbox"
                disabled={isExporting}
                checked={opt.checked}
                onChange={(e) => opt.set(e.target.checked)}
                className="h-4 w-4 rounded border-[#DDD5C7] accent-[#6B1D33]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>

        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#E5DEC9] bg-white px-3 py-2.5 text-xs text-[#1F191C] transition hover:bg-[#FAF8F4]">
          <input
            type="checkbox"
            disabled={isExporting}
            checked={includeFullTranscript}
            onChange={(e) => setIncludeFullTranscript(e.target.checked)}
            className="h-4 w-4 rounded border-[#DDD5C7] accent-[#6B1D33]"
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
          className="mt-4 rounded-xl border border-[#9F1239]/25 bg-[#FFF1F2] px-3.5 py-2 text-xs font-medium text-[#9F1239]"
        >
          {error}
        </div>
      )}
    </Modal>
  );
}
