import type { MeetingStatus } from '../hooks/useMeetingSocket';
import type {
  AiTelemetry,
  CaseAnalysisRecord,
  MediaType,
  SpeakerSample,
} from '../services/api';
import { formatPtBrDateTime } from './meetingLabels';

export type TimelineStepId =
  | 'UPLOAD'
  | 'AUDIO_PREP'
  | 'TRANSCRIPTION'
  | 'SPEAKERS'
  | 'CONTRADICTION_ANALYSIS'
  | 'DOCX_EXPORT';

export type TimelineStepState =
  | 'pending'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'awaiting_review';

export interface DocxExportState {
  status: 'idle' | 'generating' | 'completed' | 'failed';
  completedAt?: string | null;
  errorMessage?: string | null;
}

export interface ForensicTimelineStep {
  id: TimelineStepId;
  stepNumber: number;
  title: string;
  state: TimelineStepState;
  statusLabel: string;
  description: string;
  metaText?: string;
  timestampText?: string;
  errorMessage?: string;
  isIndependent?: boolean;
}

export interface ForensicTimelineInput {
  meetingStatus: MeetingStatus;
  mediaType: MediaType;
  createdAt?: string | null;
  aiTelemetry?: AiTelemetry | null;
  transcriptSegmentsCount: number;
  humanReviewedSegmentsCount: number;
  speakerSamples: SpeakerSample[];
  hasLegalCase: boolean;
  caseAnalysis?: CaseAnalysisRecord | null;
  docxExport?: DocxExportState;
}

function countAnalysisFindings(analysis: CaseAnalysisRecord): {
  total: number;
  verified: number;
} {
  const result = analysis.result;
  if (!result) return { total: 0, verified: 0 };
  const reviews = analysis.findingReviews ?? {};
  const ids: string[] = [
    ...result.documentContradictions.map((d) => d.id),
    ...result.witnessContradictions.map((w) => w.id),
    ...result.thesisMatrix.flatMap((t) =>
      t.criteria.filter((c) => c.evidences.length > 0).map((c) => c.id),
    ),
    ...result.proceduralIncidents.map((inc) => inc.id),
  ];
  const verified = ids.filter((id) => reviews[id]?.verified === true).length;
  return { total: ids.length, verified };
}

/**
 * Deriva deterministicamente o estado real das 6 etapas do ciclo forense
 * exclusivamente a partir de dados confirmados pelo backend.
 * Nunca simula percentuais, timers ou conclusão antecipada.
 */
export function buildForensicTimelineSteps(
  input: ForensicTimelineInput,
): ForensicTimelineStep[] {
  const {
    meetingStatus,
    mediaType,
    createdAt,
    aiTelemetry,
    transcriptSegmentsCount,
    humanReviewedSegmentsCount,
    speakerSamples,
    hasLegalCase,
    caseAnalysis,
    docxExport,
  } = input;

  const isAudioDirect = mediaType === 'AUDIO';
  const createdLabel = createdAt ? formatPtBrDateTime(createdAt) : undefined;
  const totalPipelineMs = aiTelemetry?.stageTimingsMs?.totalMs;
  const pipelineLabel =
    typeof totalPipelineMs === 'number' && totalPipelineMs > 0
      ? `Pipeline: ${(totalPipelineMs / 1000).toFixed(1)}s`
      : null;

  // 1. Upload do arquivo
  const uploadStep: ForensicTimelineStep = {
    id: 'UPLOAD',
    stepNumber: 1,
    title: 'Upload do arquivo',
    state: 'completed',
    statusLabel: 'Confirmado',
    description: isAudioDirect
      ? 'Arquivo de áudio recebido e armazenado em nuvem criptografada (pipeline Áudio-First).'
      : 'Gravação de vídeo recebida e armazenada em nuvem criptografada (Amazon S3).',
    timestampText: createdLabel ? `Recebido em ${createdLabel}` : undefined,
  };

  // 2. Extração e preparação do áudio
  let audioPrepStep: ForensicTimelineStep;
  if (isAudioDirect) {
    audioPrepStep = {
      id: 'AUDIO_PREP',
      stepNumber: 2,
      title: 'Extração e preparação do áudio',
      state: 'completed',
      statusLabel: 'Bypass direto',
      description:
        'Áudio enviado diretamente à fila de transcrição sem necessidade de extração de vídeo.',
    };
  } else if (meetingStatus === 'PENDING') {
    audioPrepStep = {
      id: 'AUDIO_PREP',
      stepNumber: 2,
      title: 'Extração e preparação do áudio',
      state: 'processing',
      statusLabel: 'Na fila / Preparando',
      description:
        'Aguardando confirmação do pipeline de extração de áudio a partir do vídeo enviado.',
    };
  } else if (meetingStatus === 'EXTRACTING_AUDIO') {
    audioPrepStep = {
      id: 'AUDIO_PREP',
      stepNumber: 2,
      title: 'Extração e preparação do áudio',
      state: 'processing',
      statusLabel: 'Extraindo áudio',
      description:
        'Extraindo faixa de áudio do vídeo para preparação da transcrição forense.',
    };
  } else if (meetingStatus === 'FAILED' && transcriptSegmentsCount === 0) {
    audioPrepStep = {
      id: 'AUDIO_PREP',
      stepNumber: 2,
      title: 'Extração e preparação do áudio',
      state: 'failed',
      statusLabel: 'Interrompido',
      description:
        'O pipeline não concluiu a preparação ou transcrição da mídia.',
      errorMessage:
        'Verifique se o arquivo possui faixa de áudio válida ou solicite reprocessamento.',
    };
  } else {
    audioPrepStep = {
      id: 'AUDIO_PREP',
      stepNumber: 2,
      title: 'Extração e preparação do áudio',
      state: 'completed',
      statusLabel: 'Concluída',
      description: 'Faixa de áudio preparada e encaminhada para transcrição.',
    };
  }

  // 3. Transcrição
  let transcriptionStep: ForensicTimelineStep;
  if (meetingStatus === 'COMPLETED') {
    const hasReview = humanReviewedSegmentsCount > 0;
    const allReviewed =
      transcriptSegmentsCount > 0 &&
      humanReviewedSegmentsCount >= transcriptSegmentsCount;
    const transcribeMs = aiTelemetry?.stageTimingsMs?.transcribeMs;
    const timingHint =
      typeof transcribeMs === 'number' && transcribeMs > 0
        ? `Transcrição em ${(transcribeMs / 1000).toFixed(1)}s`
        : undefined;

    transcriptionStep = {
      id: 'TRANSCRIPTION',
      stepNumber: 3,
      title: 'Transcrição com diarização',
      state: allReviewed ? 'completed' : 'awaiting_review',
      statusLabel: allReviewed
        ? 'Transcrita e conferida'
        : 'Transcrita — conferir áudio',
      description:
        transcriptSegmentsCount > 0
          ? `${transcriptSegmentsCount} trecho(s) transcritos com carimbos de tempo. ${
              hasReview
                ? `${humanReviewedSegmentsCount} conferido(s) por advogado.`
                : 'Aguardando conferência humana no áudio.'
            }`
          : 'Transcrição concluída pelo servidor.',
      metaText: [pipelineLabel, timingHint]
        .filter(Boolean)
        .join(' · ') || undefined,
    };
  } else if (meetingStatus === 'FAILED') {
    transcriptionStep = {
      id: 'TRANSCRIPTION',
      stepNumber: 3,
      title: 'Transcrição com diarização',
      state: 'failed',
      statusLabel: 'Falhou',
      description:
        'Não foi possível concluir a transcrição automática desta gravação.',
      errorMessage:
        'O processamento retornou erro no servidor. Você pode solicitar reprocessamento.',
    };
  } else if (
    meetingStatus === 'PROCESSING' ||
    meetingStatus === 'ANALYZING' ||
    (isAudioDirect && meetingStatus === 'PENDING')
  ) {
    transcriptionStep = {
      id: 'TRANSCRIPTION',
      stepNumber: 3,
      title: 'Transcrição com diarização',
      state: 'processing',
      statusLabel: 'Em andamento',
      description:
        'Processando reconhecimento de fala em português jurídico e separação de vozes.',
    };
  } else {
    transcriptionStep = {
      id: 'TRANSCRIPTION',
      stepNumber: 3,
      title: 'Transcrição com diarização',
      state: 'pending',
      statusLabel: 'Aguardando',
      description:
        'Será iniciada automaticamente após a preparação do áudio.',
    };
  }

  // 4. Identificação dos depoentes
  let speakersStep: ForensicTimelineStep;
  const totalSpeakers = speakerSamples.length;
  const labeledSpeakers = speakerSamples.filter((s) =>
    Boolean(s.label?.role),
  ).length;

  if (meetingStatus === 'COMPLETED') {
    if (totalSpeakers === 0) {
      speakersStep = {
        id: 'SPEAKERS',
        stepNumber: 4,
        title: 'Identificação dos depoentes',
        state: 'completed',
        statusLabel: 'Sem vozes pendentes',
        description:
          'Nenhuma faixa separada de depoente pendente de rotulação nesta gravação.',
      };
    } else if (labeledSpeakers >= totalSpeakers) {
      speakersStep = {
        id: 'SPEAKERS',
        stepNumber: 4,
        title: 'Identificação dos depoentes',
        state: 'completed',
        statusLabel: 'Identificados',
        description: `Todos os ${totalSpeakers} depoentes foram identificados com papel jurídico e peso probatório.`,
        metaText: `${labeledSpeakers}/${totalSpeakers} rotulados`,
      };
    } else {
      speakersStep = {
        id: 'SPEAKERS',
        stepNumber: 4,
        title: 'Identificação dos depoentes',
        state: 'awaiting_review',
        statusLabel: 'Aguardando revisão',
        description:
          'Vozes separadas pela diarização. Ouça as amostras de ~5s para atribuir nome e papel jurídico.',
        metaText: `${labeledSpeakers}/${totalSpeakers} identificados`,
      };
    }
  } else if (meetingStatus === 'FAILED') {
    speakersStep = {
      id: 'SPEAKERS',
      stepNumber: 4,
      title: 'Identificação dos depoentes',
      state: 'pending',
      statusLabel: 'Indisponível',
      description:
        'Disponível após a conclusão bem-sucedida da transcrição.',
    };
  } else {
    speakersStep = {
      id: 'SPEAKERS',
      stepNumber: 4,
      title: 'Identificação dos depoentes',
      state: 'pending',
      statusLabel: 'Aguardando',
      description:
        'As amostras automáticas de voz serão geradas ao final da transcrição.',
    };
  }

  // 5. Análise de contradições (nível do Dossiê do Processo)
  let analysisStep: ForensicTimelineStep;
  if (!hasLegalCase) {
    analysisStep = {
      id: 'CONTRADICTION_ANALYSIS',
      stepNumber: 5,
      title: 'Análise de contradições',
      state: 'pending',
      statusLabel: 'Requer processo',
      description:
        'Vincule esta audiência a um processo para confrontar depoimentos com petições, contestações e outras oitivas.',
    };
  } else if (!caseAnalysis) {
    analysisStep = {
      id: 'CONTRADICTION_ANALYSIS',
      stepNumber: 5,
      title: 'Análise de contradições',
      state: 'pending',
      statusLabel: 'Pronta no dossiê',
      description:
        meetingStatus === 'COMPLETED'
          ? 'Nenhuma análise cruzada executada neste dossiê ainda. Dispare a análise na aba Análise Probatória.'
          : 'Será liberada no dossiê assim que a transcrição desta audiência concluir.',
    };
  } else if (
    caseAnalysis.status === 'PENDING' ||
    caseAnalysis.status === 'RUNNING'
  ) {
    analysisStep = {
      id: 'CONTRADICTION_ANALYSIS',
      stepNumber: 5,
      title: 'Análise de contradições',
      state: 'processing',
      statusLabel: 'Analisando dossiê',
      description:
        'Cruzando trechos transcritos com peças PDF e demais depoimentos do processo em segundo plano.',
      timestampText: caseAnalysis.createdAt
        ? `Iniciada em ${formatPtBrDateTime(caseAnalysis.createdAt)}`
        : undefined,
    };
  } else if (caseAnalysis.status === 'FAILED') {
    analysisStep = {
      id: 'CONTRADICTION_ANALYSIS',
      stepNumber: 5,
      title: 'Análise de contradições',
      state: 'failed',
      statusLabel: 'Falhou',
      description: 'A última execução da análise cruzada do processo falhou.',
      errorMessage:
        caseAnalysis.errorMessage ||
        'Erro ao executar a análise probatória. Tente novamente no dossiê.',
    };
  } else {
    const counts = countAnalysisFindings(caseAnalysis);
    const allFindingsReviewed =
      counts.total === 0 || counts.verified >= counts.total;

    analysisStep = {
      id: 'CONTRADICTION_ANALYSIS',
      stepNumber: 5,
      title: 'Análise de contradições',
      state: allFindingsReviewed ? 'completed' : 'awaiting_review',
      statusLabel: allFindingsReviewed
        ? 'Concluída e conferida'
        : 'Ancorada — conferir',
      description:
        counts.total > 0
          ? `Análise concluída com ${counts.total} achado(s) ancorado(s) no áudio (${counts.verified} conferido(s) por advogado).`
          : 'Análise cruzada do dossiê concluída pelo servidor.',
      metaText:
        counts.total > 0
          ? `${counts.verified}/${counts.total} achados conferidos`
          : undefined,
      timestampText: caseAnalysis.createdAt
        ? `Última execução em ${formatPtBrDateTime(caseAnalysis.createdAt)}`
        : undefined,
    };
  }

  // 6. Geração do documento Word (.docx) — operação independente sob demanda
  const exportState = docxExport ?? { status: 'idle' };
  let docxStep: ForensicTimelineStep;

  if (!hasLegalCase) {
    docxStep = {
      id: 'DOCX_EXPORT',
      stepNumber: 6,
      title: 'Geração do documento Word (.docx)',
      state: 'pending',
      statusLabel: 'Operação independente',
      description:
        'Disponível sob demanda para audiências vinculadas a um processo (Caderno de Prova Oral).',
      isIndependent: true,
    };
  } else if (exportState.status === 'generating') {
    docxStep = {
      id: 'DOCX_EXPORT',
      stepNumber: 6,
      title: 'Geração do documento Word (.docx)',
      state: 'processing',
      statusLabel: 'Gerando .docx',
      description:
        'Montando Caderno de Prova Forense no servidor com registro em auditoria.',
      isIndependent: true,
    };
  } else if (exportState.status === 'failed') {
    docxStep = {
      id: 'DOCX_EXPORT',
      stepNumber: 6,
      title: 'Geração do documento Word (.docx)',
      state: 'failed',
      statusLabel: 'Falha na exportação',
      description: 'Não foi possível gerar o arquivo Word nesta tentativa.',
      errorMessage:
        exportState.errorMessage ||
        'Verifique as permissões ou justificativa de sigilo e tente novamente.',
      isIndependent: true,
    };
  } else if (exportState.status === 'completed') {
    docxStep = {
      id: 'DOCX_EXPORT',
      stepNumber: 6,
      title: 'Geração do documento Word (.docx)',
      state: 'completed',
      statusLabel: 'Exportado',
      description:
        'Caderno de Prova (.docx) gerado sob demanda e registrado na trilha de auditoria.',
      timestampText: exportState.completedAt
        ? `Gerado em ${formatPtBrDateTime(exportState.completedAt)}`
        : undefined,
      isIndependent: true,
    };
  } else {
    docxStep = {
      id: 'DOCX_EXPORT',
      stepNumber: 6,
      title: 'Geração do documento Word (.docx)',
      state: 'pending',
      statusLabel: 'Sob demanda',
      description:
        'Operação independente: exporte o Caderno de Prova (.docx) com distinção explícita entre trechos conferidos e pendentes.',
      isIndependent: true,
    };
  }

  return [
    uploadStep,
    audioPrepStep,
    transcriptionStep,
    speakersStep,
    analysisStep,
    docxStep,
  ];
}
