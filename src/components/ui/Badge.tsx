import type { ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
  XCircle,
} from 'lucide-react';

/**
 * Estados padronizados separando estritamente:
 * - Processamento técnico: completed, processing, pending, failed
 * - Conferência humana / sigilo jurídico: awaiting_review, human_verified, restricted
 */
export type OitivaBadgeStatus =
  | 'completed'
  | 'processing'
  | 'pending'
  | 'failed'
  | 'awaiting_review'
  | 'human_verified'
  | 'restricted';

const STATUS_META: Record<
  OitivaBadgeStatus,
  { defaultLabel: string; classes: string; icon: typeof CheckCircle2; spin?: boolean }
> = {
  completed: {
    defaultLabel: 'Concluído',
    classes: 'bg-[#ECFDF5] text-[#0F6B4A] ring-[#0F6B4A]/20',
    icon: CheckCircle2,
  },
  processing: {
    defaultLabel: 'Em processamento',
    classes: 'bg-[#FBF5E6] text-[#7C5818] ring-[#B5893D]/40',
    icon: Loader2,
    spin: true,
  },
  pending: {
    defaultLabel: 'Pendente',
    classes: 'bg-[#EFEAE0] text-[#5A4D52] ring-[#D4C8B6]',
    icon: Clock,
  },
  failed: {
    defaultLabel: 'Falhou',
    classes: 'bg-[#FFF1F2] text-[#9F1239] ring-[#9F1239]/25',
    icon: XCircle,
  },
  awaiting_review: {
    defaultLabel: 'Ancorada no áudio — conferir',
    classes: 'bg-[#FFFBEB] text-[#92400E] ring-[#B5893D]/45',
    icon: AlertTriangle,
  },
  human_verified: {
    defaultLabel: 'Conferida',
    classes: 'bg-[#ECFDF5] text-[#0F6B4A] ring-[#0F6B4A]/30',
    icon: CheckCircle2,
  },
  restricted: {
    defaultLabel: 'Segredo de Justiça',
    classes: 'bg-[#FFF1F2] text-[#6B1D33] ring-[#6B1D33]/25',
    icon: Lock,
  },
};

export function StatusBadge({
  status,
  label,
  showIcon = true,
  className = '',
}: {
  status: OitivaBadgeStatus;
  label?: ReactNode;
  showIcon?: boolean;
  className?: string;
}) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${meta.classes} ${className}`}
    >
      {showIcon && (
        <Icon
          className={`h-3 w-3 shrink-0 ${meta.spin ? 'animate-spin' : ''}`}
          aria-hidden="true"
        />
      )}
      <span>{label ?? meta.defaultLabel}</span>
    </span>
  );
}
