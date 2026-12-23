import type { KeyboardEvent, MouseEvent } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const ORGANIC_BARS = [
  28, 44, 62, 48, 82, 92, 58, 76, 40, 88, 66, 52, 96, 70, 46, 84, 60, 74, 38,
  90, 64, 50, 86, 72, 44, 78, 56, 92, 62, 48, 68, 36,
];

interface LiveWaveformProps {
  variant?: 'dark' | 'light';
  isPlaying?: boolean;
  /** Progresso de leitura normalizado entre 0 e 1 */
  progress?: number;
  onSeek?: (ratio: number) => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * Onda acústica SVG/Motion de alta precisão com 32 barras orgânicas,
 * cabeçote luminoso e suporte a clique/teclado para seek interativo.
 */
export function LiveWaveform({
  variant = 'light',
  isPlaying = false,
  progress = 0,
  onSeek,
  ariaLabel = 'Linha de onda acústica da audiência',
  className = '',
}: LiveWaveformProps) {
  const reducedMotion = useReducedMotion();
  const clamped = Math.min(1, Math.max(0, progress));

  const handleClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!onSeek) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onSeek(ratio);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!onSeek) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSeek(Math.min(1, clamped + 0.08));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSeek(Math.max(0, clamped - 0.08));
    }
  };

  const activeBarClass =
    variant === 'dark' ? 'bg-[#C99D4E]' : 'bg-[#6B1D33]';
  const playedAccentClass =
    variant === 'dark' ? 'bg-[#EAD09B]' : 'bg-[#B5893D]';
  const idleBarClass =
    variant === 'dark' ? 'bg-white/22' : 'bg-[#D9CFC0]';
  const playheadClass =
    variant === 'dark'
      ? 'bg-[#EAD09B] shadow-[0_0_10px_rgba(234,208,155,0.85)]'
      : 'bg-[#B5893D] shadow-[0_0_8px_rgba(181,137,61,0.75)]';

  return (
    <div
      role={onSeek ? 'slider' : 'img'}
      aria-label={ariaLabel}
      aria-valuemin={onSeek ? 0 : undefined}
      aria-valuemax={onSeek ? 100 : undefined}
      aria-valuenow={onSeek ? Math.round(clamped * 100) : undefined}
      tabIndex={onSeek ? 0 : undefined}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={`relative flex h-8 flex-1 items-center gap-[3px] select-none ${
        onSeek ? 'oitiva-focus cursor-pointer rounded-lg px-0.5' : ''
      } ${className}`}
    >
      {ORGANIC_BARS.map((height, idx) => {
        const barRatio = (idx + 0.5) / ORGANIC_BARS.length;
        const isPlayed = barRatio <= clamped;
        const isNearHead = Math.abs(barRatio - clamped) < 0.07;

        return (
          <motion.span
            key={idx}
            aria-hidden="true"
            animate={
              isPlaying && !reducedMotion
                ? {
                    scaleY: [
                      0.55,
                      isNearHead ? 1.18 : 1.05,
                      0.65,
                      1,
                      0.55,
                    ],
                  }
                : { scaleY: 1 }
            }
            transition={
              isPlaying && !reducedMotion
                ? {
                    repeat: Infinity,
                    duration: 0.95 + (idx % 5) * 0.14,
                    delay: (idx % 7) * 0.05,
                    ease: 'easeInOut',
                  }
                : { duration: 0.2 }
            }
            className={`flex-1 origin-center rounded-full transition-colors duration-150 ${
              isNearHead && isPlaying
                ? playedAccentClass
                : isPlayed
                  ? activeBarClass
                  : idleBarClass
            }`}
            style={{ height: `${height}%` }}
          />
        );
      })}

      {/* Cabeçote luminoso */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0.5 bottom-0.5 w-[2px] -translate-x-1/2 rounded-full transition-[left] duration-150 ease-linear ${playheadClass}`}
        style={{ left: `${clamped * 100}%` }}
      />
    </div>
  );
}
