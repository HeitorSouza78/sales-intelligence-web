import { type ReactNode, useId } from 'react';
import { motion } from 'framer-motion';

export interface AnimatedTabItem<T extends string = string> {
  id: T;
  label: string;
  shortLabel?: string;
  count?: number;
  icon?: ReactNode;
}

interface AnimatedTabsProps<T extends string = string> {
  items: AnimatedTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  variant?: 'pill' | 'underline' | 'dark';
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  className?: string;
  layoutId?: string;
}

export function AnimatedTabs<T extends string = string>({
  items,
  value,
  onChange,
  ariaLabel = 'Seletor de abas',
  variant = 'pill',
  size = 'md',
  fullWidth = false,
  className = '',
  layoutId,
}: AnimatedTabsProps<T>) {
  const autoId = useId();
  const sharedLayoutId = layoutId ?? `oitiva-tabs-${autoId}`;

  const containerClass =
    variant === 'underline'
      ? 'inline-flex items-center gap-1 border-b border-[#E5DEC9]'
      : variant === 'dark'
        ? 'inline-flex items-center gap-1 rounded-xl border border-white/12 bg-white/[0.04] p-1'
        : 'inline-flex items-center gap-1 rounded-xl border border-[#E5DEC9] bg-[#F7F4EE] p-1';

  const paddingClass =
    size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs sm:text-sm';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`${containerClass} ${fullWidth ? 'flex w-full' : ''} ${className}`}
    >
      {items.map((item) => {
        const isSelected = item.id === value;

        const textClass =
          variant === 'underline'
            ? isSelected
              ? 'text-[#6B1D33]'
              : 'text-[#5A4D52] hover:text-[#1F191C]'
            : variant === 'dark'
              ? isSelected
                ? 'text-white'
                : 'text-[#D6C3C9] hover:text-white'
              : isSelected
                ? 'text-white'
                : 'text-[#5A4D52] hover:text-[#1F191C]';

        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onChange(item.id)}
            className={`relative inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-semibold transition-colors ${paddingClass} ${textClass} ${
              variant === 'dark' ? 'oitiva-focus-dark' : 'oitiva-focus'
            } ${fullWidth ? 'flex-1' : ''}`}
          >
            {isSelected && variant === 'pill' && (
              <motion.span
                layoutId={sharedLayoutId}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                aria-hidden="true"
                className="absolute inset-0 rounded-lg bg-[#6B1D33] shadow-xs"
              />
            )}
            {isSelected && variant === 'dark' && (
              <motion.span
                layoutId={sharedLayoutId}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                aria-hidden="true"
                className="absolute inset-0 rounded-lg border border-[#C99D4E]/55 bg-white/[0.11] shadow-xs"
              />
            )}
            {isSelected && variant === 'underline' && (
              <motion.span
                layoutId={sharedLayoutId}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                aria-hidden="true"
                className="absolute inset-x-1 -bottom-[1px] h-[2px] rounded-full bg-[#B5893D]"
              />
            )}

            <span className="relative z-10 inline-flex items-center gap-1.5">
              {item.icon}
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none ${
                    isSelected && variant !== 'underline'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#E5DEC9]/80 text-[#521426]'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
