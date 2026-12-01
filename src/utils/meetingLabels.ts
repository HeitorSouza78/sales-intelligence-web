import type {
  AnalyzedActionItem,
  MeetingAnalysisType,
  MeetingStatus,
} from '../hooks/useMeetingSocket';

export interface StatusPresentation {
  label: string;
  badgeClass: string;
  isProcessing: boolean;
}

export function getMeetingStatusPresentation(
  status: MeetingStatus,
): StatusPresentation {
  switch (status) {
    case 'COMPLETED':
      return {
        label: 'Concluída',
        badgeClass:
          'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
        isProcessing: false,
      };
    case 'FAILED':
      return {
        label: 'Falhou',
        badgeClass: 'bg-rose-50 text-rose-700 ring-rose-600/20',
        isProcessing: false,
      };
    case 'PENDING':
    case 'EXTRACTING_AUDIO':
    case 'ANALYZING':
    case 'PROCESSING':
    default:
      return {
        label: 'Processando',
        badgeClass: 'bg-amber-50 text-amber-800 ring-amber-600/20',
        isProcessing: true,
      };
  }
}

export const MEETING_TYPE_LABELS: Record<MeetingAnalysisType, string> = {
  DEMO: 'Demonstração',
  NEGOTIATION: 'Negociação',
  FOLLOW_UP: 'Follow-up',
  CLOSING: 'Fechamento',
};

export const MEETING_TYPE_STYLES: Record<MeetingAnalysisType, string> = {
  DEMO: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  NEGOTIATION: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  FOLLOW_UP: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  CLOSING: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
};

export const ACTION_ITEM_TYPE_LABELS: Record<
  AnalyzedActionItem['type'],
  { label: string; badgeClass: string }
> = {
  TASK: {
    label: 'Tarefa',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-indigo-600/15',
  },
  OBJECTION: {
    label: 'Objeção',
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  },
  BUDGET: {
    label: 'Orçamento',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  },
};

export function formatPtBrDateTime(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function extractNumericScore(
  complianceScore: number | { score: number } | null | undefined,
): number | null {
  if (typeof complianceScore === 'number' && Number.isFinite(complianceScore)) {
    return complianceScore;
  }
  if (
    complianceScore &&
    typeof complianceScore === 'object' &&
    typeof complianceScore.score === 'number' &&
    Number.isFinite(complianceScore.score)
  ) {
    return complianceScore.score;
  }
  return null;
}

export function getScoreBadgeClass(score: number): string {
  if (score >= 80) {
    return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';
  }
  if (score >= 60) {
    return 'bg-amber-50 text-amber-800 ring-amber-600/20';
  }
  return 'bg-rose-50 text-rose-700 ring-rose-600/20';
}
