import { useEffect, useState } from 'react';
import { useReducedMotion, useSpring } from 'framer-motion';

export type AnimatedNumberFormat = 'integer' | 'decimal' | 'hours' | 'currency';

interface AnimatedNumberProps {
  value: number;
  format?: AnimatedNumberFormat;
  suffix?: string;
  className?: string;
}

function formatNumberPtBr(
  raw: number,
  format: AnimatedNumberFormat,
  suffix = '',
): string {
  if (!Number.isFinite(raw)) return '—';
  switch (format) {
    case 'currency':
      return `${raw.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}${suffix}`;
    case 'hours': {
      const safe = Math.max(0, raw);
      if (safe < 1 && safe > 0) {
        return `${Math.round(safe * 60)} min${suffix}`;
      }
      const rounded = Math.round(safe * 10) / 10;
      const formatted = Number.isInteger(rounded)
        ? String(rounded)
        : rounded.toLocaleString('pt-BR', {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
          });
      return `${formatted}h${suffix}`;
    }
    case 'decimal':
      return `${raw.toLocaleString('pt-BR', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })}${suffix}`;
    case 'integer':
    default:
      return `${Math.round(raw).toLocaleString('pt-BR')}${suffix}`;
  }
}

/**
 * Interpola transições numéricas via spring GPU-friendly do Framer Motion,
 * respeitando prefers-reduced-motion e usando tabular-nums sem layout shift.
 */
export function AnimatedNumber({
  value,
  format = 'integer',
  suffix = '',
  className = '',
}: AnimatedNumberProps) {
  const reducedMotion = useReducedMotion();
  const spring = useSpring(value, {
    stiffness: 180,
    damping: 26,
    mass: 0.7,
  });
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    if (reducedMotion) {
      spring.jump(value);
      return;
    }
    spring.set(value);
  }, [reducedMotion, spring, value]);

  useEffect(() => {
    const unsubscribe = spring.on('change', (latest) => {
      setDisplayValue(latest);
    });
    return unsubscribe;
  }, [spring]);

  const effective = reducedMotion ? value : displayValue;

  return (
    <span className={`tabular-nums ${className}`}>
      {formatNumberPtBr(effective, format, suffix)}
    </span>
  );
}
