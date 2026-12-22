import type { HTMLAttributes, ReactNode } from 'react';

export type CardVariant =
  | 'info'
  | 'metric'
  | 'interactive'
  | 'highlight'
  | 'alert';

export type CardAlertTone = 'warning' | 'danger' | 'success' | 'info';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  tone?: CardAlertTone;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  children: ReactNode;
}

const PADDING_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

const ALERT_TONE_CLASSES: Record<CardAlertTone, string> = {
  warning: 'border-[#DFC99B] bg-[#FFFBEB] text-[#92400E]',
  danger: 'border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]',
  success: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#0F6B4A]',
  info: 'border-[#E5DDD0] bg-[#FBF5E6]/75 text-[#6B1D33]',
};

export function Card({
  variant = 'info',
  tone = 'info',
  padding = 'md',
  className = '',
  children,
  ...rest
}: CardProps) {
  let variantClass =
    'border-[#E5DDD0] bg-white text-[#1F191C] shadow-[var(--shadow-oitiva-card)]';

  if (variant === 'metric') {
    variantClass =
      'border-[#E5DDD0] bg-[#FFFDFA] text-[#1F191C] shadow-[var(--shadow-oitiva-card)]';
  } else if (variant === 'interactive') {
    variantClass =
      'oitiva-card-interactive border-[#E5DDD0] bg-white text-[#1F191C] shadow-[var(--shadow-oitiva-card)]';
  } else if (variant === 'highlight') {
    variantClass =
      'border-[#DFC99B] bg-[#FFFDFA] text-[#1F191C] ring-1 ring-inset ring-[#B5893D]/20 shadow-[var(--shadow-oitiva-card)]';
  } else if (variant === 'alert') {
    variantClass = ALERT_TONE_CLASSES[tone];
  }

  return (
    <div
      className={`rounded-2xl border ${variantClass} ${PADDING_CLASSES[padding]} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
