import {
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
  useRef,
} from 'react';

interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  variant?: 'paper' | 'wine';
  selected?: boolean;
  interactive?: boolean;
}

export function SpotlightCard({
  children,
  variant = 'paper',
  selected = false,
  interactive = true,
  className = '',
  onMouseMove,
  ...rest
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mouse-x', `${event.clientX - rect.left}px`);
      el.style.setProperty('--mouse-y', `${event.clientY - rect.top}px`);
    }
    onMouseMove?.(event);
  };

  const baseClass =
    variant === 'wine'
      ? 'border-white/12 bg-[#2B0F18] text-white'
      : 'border-[#E5DEC9] bg-white text-[#1F191C]';

  const selectedClass = selected
    ? variant === 'wine'
      ? 'border-[#C99D4E] ring-2 ring-[#C99D4E]/30'
      : 'border-[#6B1D33] ring-2 ring-[#6B1D33]/15 shadow-sm'
    : '';

  const hoverClass = interactive
    ? variant === 'wine'
      ? 'transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C99D4E]/50'
      : 'transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C99D4E]/75 hover:shadow-[0_12px_28px_-14px_rgba(43,15,24,0.18)]'
    : '';

  const spotlightGradient =
    variant === 'wine'
      ? 'radial-gradient(320px circle at var(--mouse-x, -200px) var(--mouse-y, -200px), rgba(201, 157, 78, 0.16), transparent 65%)'
      : 'radial-gradient(300px circle at var(--mouse-x, -200px) var(--mouse-y, -200px), rgba(181, 137, 61, 0.12), rgba(107, 29, 51, 0.04) 45%, transparent 70%)';

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      className={`group relative overflow-hidden rounded-2xl border shadow-xs ${baseClass} ${selectedClass} ${hoverClass} ${className}`}
      {...rest}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: spotlightGradient }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
