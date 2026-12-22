import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  AudioLines,
  CheckCircle2,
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

function getNodeClasses(state: TimelineStepState): string {
  switch (state) {
    case 'completed':
      return 'border-[#0F6B4A]/35 bg-[#ECFDF5] text-[#0F6B4A]';
    case 'processing':
      return 'border-[#B5893D] bg-[#FBF5E6] text-[#6B1D33] ring-4 ring-[#B5893D]/15';
    case 'awaiting_review':
      return 'border-[#B5893D]/60 bg-[#FFFBEB] text-[#92400E]';
    case 'failed':
      return 'border-[#9F1239]/45 bg-[#FFF1F2] text-[#9F1239]';
    default:
      return 'border-[#D9CFC0] bg-[#FAF8F4] text-[#786B70]';
  }
}

function getConnectorClasses(state: TimelineStepState): string {
  switch (state) {
    case 'completed':
      return 'bg-[#0F6B4A]/35';
    case 'processing':
    case 'awaiting_review':
      return 'bg-[#B5893D]/45';
    case 'failed':
      return 'bg-[#9F1239]/30';
    default:
      return 'bg-[#E5DEC9]';
  }
}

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
  return (
    <Card padding="md" className="min-w-0">
      <div className="flex flex-col gap-3 border-b border-[#E5DEC9]/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B5893D]">
            Ciclo Real de Processamento Forense
          </p>
          <h2 className="font-editorial mt-0.5 text-lg font-semibold text-[#1F191C]">
            Linha do Tempo da Prova Oral
          </h2>
          <p className="mt-0.5 text-xs text-[#5A4D52]">
            Estados confirmados pelo servidor em tempo real, separando conclusão
            técnica de conferência jurídica humana.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${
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
      </div>

      <ol
        aria-label="Etapas reais de processamento da audiência"
        className="mt-5 space-y-0"
      >
        {steps.map((step, index) => {
          const Icon = STEP_ICONS[step.id];
          const isLast = index === steps.length - 1;
          const isCurrent =
            step.state === 'processing' || step.state === 'awaiting_review';

          return (
            <li
              key={step.id}
              aria-current={isCurrent ? 'step' : undefined}
              className="relative flex gap-3.5 pb-5 last:pb-0"
            >
              {/* Coluna esquerda: nó + conector vertical */}
              <div className="relative flex flex-col items-center">
                <div
                  className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${getNodeClasses(step.state)}`}
                >
                  {step.state === 'processing' ? (
                    <Loader2
                      className="h-4 w-4 animate-spin motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                  ) : step.state === 'completed' ? (
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  ) : step.state === 'failed' ? (
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                  ) : step.state === 'awaiting_review' ? (
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 w-[2px] flex-1 rounded-full ${getConnectorClasses(step.state)}`}
                  />
                )}
              </div>

              {/* Conteúdo da etapa */}
              <div className="min-w-0 flex-1 rounded-xl border border-[#EFEAE0] bg-[#FAF8F4]/70 px-3.5 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="font-mono text-[10.5px] font-semibold text-[#8B7E83]">
                      0{step.stepNumber}
                    </span>
                    <Icon
                      className="h-3.5 w-3.5 shrink-0 text-[#6B1D33]"
                      aria-hidden="true"
                    />
                    <h3 className="text-xs font-bold text-[#1F191C] sm:text-[13px]">
                      {step.title}
                    </h3>
                    {step.isIndependent && (
                      <span className="rounded-full border border-[#DFC99B] bg-[#FBF6EB] px-2 py-0.5 text-[10px] font-semibold text-[#7C5818]">
                        Independente
                      </span>
                    )}
                  </div>

                  <StatusBadge
                    status={mapStateToBadge(step.state)}
                    label={step.statusLabel}
                  />
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-[#5A4D52]">
                  {step.description}
                </p>

                {(step.metaText || step.timestampText) && (
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[#786B70]">
                    {step.metaText && (
                      <span className="font-semibold text-[#521426]">
                        {step.metaText}
                      </span>
                    )}
                    {step.timestampText && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {step.timestampText}
                      </span>
                    )}
                  </div>
                )}

                {step.errorMessage && (
                  <p
                    role="alert"
                    className="mt-2 rounded-lg border border-[#9F1239]/25 bg-[#FFF1F2] px-2.5 py-1.5 text-[11px] font-medium text-[#9F1239]"
                  >
                    {step.errorMessage}
                  </p>
                )}

                {/* Ações reais suportadas por etapa */}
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

                  {step.id === 'DOCX_EXPORT' &&
                    legalCaseId &&
                    onOpenExportDocx && (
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
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
