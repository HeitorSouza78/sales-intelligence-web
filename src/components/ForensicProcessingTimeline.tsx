import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  AudioLines,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  FileDown,
  FileText,
  Loader2,
  RefreshCw,
  Scale,
  UploadCloud,
  Users,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import {
  type ForensicTimelineStep,
  type TimelineStepId,
  type TimelineStepState,
} from '../utils/forensicTimeline';
import { Button, Card, StatusBadge, type OitivaBadgeStatus } from './ui';

interface ForensicProcessingTimelineProps {
  steps: ForensicTimelineStep[];
  isSocketConnected: boolean;
  isPollingActive: boolean;
  legalCaseId?: string | null;
  canReprocess?: boolean;
  isReprocessing?: boolean;
  onReprocess?: () => void;
  onOpenExportDocx?: () => void;
  onJumpToSpeakers?: () => void;
}

const STEP_ICONS: Record<TimelineStepId, typeof UploadCloud> = {
  UPLOAD: UploadCloud,
  AUDIO_PREP: AudioLines,
  TRANSCRIPTION: FileText,
  SPEAKERS: Users,
  CONTRADICTION_ANALYSIS: Scale,
  DOCX_EXPORT: FileDown,
};

const SHORT_TITLES: Record<TimelineStepId, string> = {
  UPLOAD: 'Upload',
  AUDIO_PREP: 'Preparo',
  TRANSCRIPTION: 'Transcrição',
  SPEAKERS: 'Depoentes',
  CONTRADICTION_ANALYSIS: 'Análise',
  DOCX_EXPORT: 'Word .docx',
};

function mapStateToBadge(state: TimelineStepState): OitivaBadgeStatus {
  switch (state) {
    case 'completed':
      return 'completed';
    case 'processing':
      return 'processing';
    case 'failed':
      return 'failed';
    case 'awaiting_review':
      return 'awaiting_review';
    default:
      return 'pending';
  }
}

function getNodeClasses(
  state: TimelineStepState,
  isSelected: boolean,
): string {
  const ring = isSelected ? 'ring-2 ring-[#6B1D33]/40 ring-offset-1' : '';
  switch (state) {
    case 'completed':
      return `border-[#0F6B4A]/35 bg-[#ECFDF5] text-[#0F6B4A] ${ring}`;
    case 'processing':
      return `border-[#B5893D] bg-[#FBF5E6] text-[#6B1D33] ring-4 ring-[#B5893D]/15`;
    case 'awaiting_review':
      return `border-[#B5893D]/60 bg-[#FFFBEB] text-[#92400E] ${ring}`;
    case 'failed':
      return `border-[#9F1239]/45 bg-[#FFF1F2] text-[#9F1239] ${ring}`;
    default:
      return `border-[#D9CFC0] bg-[#FAF8F4] text-[#786B70] ${ring}`;
  }
}

function getStepIcon(step: ForensicTimelineStep) {
  const Icon = STEP_ICONS[step.id];
  if (step.state === 'processing') {
    return (
      <Loader2
        className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
        aria-hidden="true"
      />
    );
  }
  if (step.state === 'completed') {
    return <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />;
  }
  if (step.state === 'failed') {
    return <XCircle className="h-3.5 w-3.5" aria-hidden="true" />;
  }
  if (step.state === 'awaiting_review') {
    return <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />;
  }
  return <Icon className="h-3.5 w-3.5" aria-hidden="true" />;
}

/**
 * Stepper Horizontal Forense Compacto (desktop lg+) com painel expansível ao clique,
 * e pílula resumo recolhida por padrão no mobile (< lg) para manter player e transcrição
 * imediatamente visíveis acima da dobra.
 */
export function ForensicProcessingTimeline({
  steps,
  isSocketConnected,
  isPollingActive,
  legalCaseId,
  canReprocess = false,
  isReprocessing = false,
  onReprocess,
  onOpenExportDocx,
  onJumpToSpeakers,
}: ForensicProcessingTimelineProps) {
  const [selectedStepId, setSelectedStepId] = useState<TimelineStepId | null>(
    null,
  );
  const [isMobileExpanded, setIsMobileExpanded] = useState(false);

  const completedOrReadyCount = steps.filter(
    (s) => s.state === 'completed',
  ).length;
  const activeStep =
    steps.find((s) => s.id === selectedStepId) ?? null;

  const renderStepActions = (step: ForensicTimelineStep) => (
    <div className="mt-2.5 flex flex-wrap items-center gap-2">
      {step.id === 'TRANSCRIPTION' &&
        step.state === 'failed' &&
        canReprocess &&
        onReprocess && (
          <Button
            variant="secondary"
            size="sm"
            loading={isReprocessing}
            onClick={onReprocess}
            leftIcon={
              !isReprocessing ? (
                <RefreshCw className="h-3.5 w-3.5" />
              ) : undefined
            }
          >
            Solicitar reprocessamento
          </Button>
        )}

      {step.id === 'SPEAKERS' &&
        step.state === 'awaiting_review' &&
        onJumpToSpeakers && (
          <Button
            variant="outline"
            size="sm"
            onClick={onJumpToSpeakers}
            leftIcon={<Users className="h-3.5 w-3.5" />}
          >
            Identificar depoentes agora
          </Button>
        )}

      {step.id === 'CONTRADICTION_ANALYSIS' && legalCaseId && (
        <Link
          to={`/cases/${legalCaseId}`}
          className="oitiva-focus inline-flex items-center gap-1 rounded-lg border border-[#DFC99B] bg-[#FBF6EB] px-2.5 py-1 text-[11px] font-semibold text-[#6B1D33] transition hover:border-[#B5893D]"
        >
          Abrir Análise no Dossiê
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </Link>
      )}

      {step.id === 'DOCX_EXPORT' && legalCaseId && onOpenExportDocx && (
        <Button
          variant="secondary"
          size="sm"
          onClick={onOpenExportDocx}
          leftIcon={<Download className="h-3.5 w-3.5" />}
        >
          Exportar Word (.docx)
        </Button>
      )}
    </div>
  );

  return (
    <Card padding="sm" className="min-w-0">
      {/* MOBILE (< lg): Pílula resumo recolhida por padrão */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setIsMobileExpanded((v) => !v)}
          aria-expanded={isMobileExpanded}
          className="oitiva-focus flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-1 py-1 text-left"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#2B0F18] text-[#C99D4E]">
              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#1F191C]">
                Ciclo da Prova Oral · {completedOrReadyCount}/{steps.length}{' '}
                etapas concluídas
              </p>
              <p className="text-[10.5px] text-[#5A4D52]">
                {isSocketConnected
                  ? 'WebSocket ativo · toque para detalhes'
                  : isPollingActive
                    ? 'Sincronizando em segundo plano · toque para detalhes'
                    : 'Toque para expandir as 6 etapas'}
              </p>
            </div>
          </div>
          {isMobileExpanded ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-[#5A4D52]" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-[#5A4D52]" />
          )}
        </button>

        <AnimatePresence initial={false}>
          {isMobileExpanded && (
            <motion.ol
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              aria-label="Etapas reais de processamento da audiência"
              className="mt-3 space-y-2.5 overflow-hidden border-t border-[#EFEAE0] pt-3"
            >
              {steps.map((step) => (
                <li
                  key={step.id}
                  className="rounded-xl border border-[#EFEAE0] bg-[#FAF8F4] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F191C]">
                      <span className="font-mono text-[10px] text-[#8B7E83]">
                        0{step.stepNumber}
                      </span>
                      {step.title}
                    </span>
                    <StatusBadge
                      status={mapStateToBadge(step.state)}
                      label={step.statusLabel}
                    />
                  </div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-[#5A4D52]">
                    {step.description}
                  </p>
                  {step.errorMessage && (
                    <p
                      role="alert"
                      className="mt-1.5 rounded-lg border border-[#9F1239]/25 bg-[#FFF1F2] px-2.5 py-1 text-[11px] font-medium text-[#9F1239]"
                    >
                      {step.errorMessage}
                    </p>
                  )}
                  {renderStepActions(step)}
                </li>
              ))}
            </motion.ol>
          )}
        </AnimatePresence>
      </div>

      {/* DESKTOP (lg+): Stepper Horizontal Forense Compacto em 1 faixa */}
      <div className="hidden lg:block">
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#B5893D]">
              Linha do Tempo da Prova Oral
            </span>
            <span className="text-[11px] text-[#786B70]">
              · clique em qualquer etapa para ver detalhes
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
              isSocketConnected
                ? 'bg-[#ECFDF5] text-[#0F6B4A] ring-[#0F6B4A]/25'
                : 'bg-[#FFFBEB] text-[#92400E] ring-[#B5893D]/40'
            }`}
          >
            {isSocketConnected ? (
              <>
                <Wifi className="h-3 w-3" aria-hidden="true" />
                WebSocket ativo
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                {isPollingActive ? 'Fallback polling' : 'Reconectando'}
              </>
            )}
          </span>
        </div>

        <ol
          aria-label="Etapas reais de processamento da audiência"
          className="relative grid grid-cols-6 gap-2"
        >
          {/* Trilho conector horizontal */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[18px] right-10 left-10 h-[2px] bg-[#E5DEC9]"
          />

          {steps.map((step) => {
            const isSelected = selectedStepId === step.id;
            const isCurrent =
              step.state === 'processing' || step.state === 'awaiting_review';
            const conciseLabel = step.metaText || step.statusLabel;

            return (
              <li
                key={step.id}
                aria-current={isCurrent ? 'step' : undefined}
                className="relative z-10 flex flex-col items-center text-center"
              >
                <button
                  type="button"
                  onClick={() =>
                    setSelectedStepId((prev) =>
                      prev === step.id ? null : step.id,
                    )
                  }
                  aria-expanded={isSelected}
                  className={`oitiva-focus group flex w-full cursor-pointer flex-col items-center rounded-xl px-2 py-1.5 transition ${
                    isSelected
                      ? 'bg-[#FBF6EB] ring-1 ring-[#DFC99B]'
                      : 'hover:bg-[#FAF8F4]'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-xl border transition ${getNodeClasses(step.state, isSelected)}`}
                  >
                    {getStepIcon(step)}
                  </span>
                  <span className="mt-1.5 flex items-center gap-1 text-[11px] font-bold text-[#1F191C]">
                    <span className="font-mono text-[10px] text-[#8B7E83]">
                      0{step.stepNumber}
                    </span>
                    {SHORT_TITLES[step.id]}
                  </span>
                  <span className="mt-0.5 max-w-full truncate font-mono text-[10px] text-[#5A4D52]">
                    {conciseLabel}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        {/* Painel expansível compacto do nó clicado */}
        <AnimatePresence initial={false}>
          {activeStep && (
            <motion.div
              key={activeStep.id}
              initial={{ opacity: 0, y: -4, height: 0 }}
              animate={{ opacity: 1, y: 0, height: 'auto' }}
              exit={{ opacity: 0, y: -4, height: 0 }}
              transition={{ duration: 0.18 }}
              className="overflow-hidden"
            >
              <div className="mt-3 rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#6B1D33]">
                      0{activeStep.stepNumber}
                    </span>
                    <h3 className="text-xs font-bold text-[#1F191C]">
                      {activeStep.title}
                    </h3>
                    {activeStep.isIndependent && (
                      <span className="rounded-full border border-[#DFC99B] bg-[#FBF6EB] px-2 py-0.5 text-[10px] font-semibold text-[#7C5818]">
                        Independente
                      </span>
                    )}
                  </div>
                  <StatusBadge
                    status={mapStateToBadge(activeStep.state)}
                    label={activeStep.statusLabel}
                  />
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-[#5A4D52]">
                  {activeStep.description}
                </p>

                {(activeStep.metaText || activeStep.timestampText) && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[#786B70]">
                    {activeStep.metaText && (
                      <span className="font-semibold text-[#521426]">
                        {activeStep.metaText}
                      </span>
                    )}
                    {activeStep.timestampText && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {activeStep.timestampText}
                      </span>
                    )}
                  </div>
                )}

                {activeStep.errorMessage && (
                  <p
                    role="alert"
                    className="mt-2 rounded-lg border border-[#9F1239]/25 bg-[#FFF1F2] px-2.5 py-1.5 text-[11px] font-medium text-[#9F1239]"
                  >
                    {activeStep.errorMessage}
                  </p>
                )}

                {renderStepActions(activeStep)}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Card>
  );
}
