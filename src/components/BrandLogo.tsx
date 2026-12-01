import { useId } from 'react';

interface BrandLogoProps {
  theme?: 'dark' | 'light';
  size?: 'sm' | 'md';
  showSubtitle?: boolean;
  subtitle?: string;
}

export function BrandLogo({
  theme = 'light',
  size = 'md',
  showSubtitle = false,
  subtitle = 'Revenue & Compliance AI',
}: BrandLogoProps) {
  const uid = useId();
  const bgGradientId = `si-bg-${uid}`;
  const barGradientId = `si-bars-${uid}`;

  const iconSizeClass = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  const titleClass =
    size === 'sm'
      ? 'text-sm font-semibold tracking-tight'
      : 'text-[15px] font-semibold tracking-tight';

  const isDark = theme === 'dark';

  return (
    <div className="inline-flex items-center gap-2.5">
      <svg
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className={`${iconSizeClass} shrink-0 drop-shadow-xs`}
      >
        <defs>
          <linearGradient
            id={bgGradientId}
            x1="0"
            y1="0"
            x2="36"
            y2="36"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor={isDark ? '#181822' : '#0f172a'} />
            <stop offset="100%" stopColor={isDark ? '#09090b' : '#1e1b4b'} />
          </linearGradient>
          <linearGradient
            id={barGradientId}
            x1="7"
            y1="28"
            x2="29"
            y2="7"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#4f46e5" />
            <stop offset="58%" stopColor="#8b5cf6" />
            <stop offset="100%" stopColor="#22d3ee" />
          </linearGradient>
        </defs>

        <rect
          x="0.75"
          y="0.75"
          width="34.5"
          height="34.5"
          rx="9.25"
          fill={`url(#${bgGradientId})`}
          stroke={isDark ? 'rgba(255,255,255,0.14)' : 'rgba(99,102,241,0.28)'}
          strokeWidth="1.25"
        />

        {/* 4 barras verticais arredondadas em progressão ascendente + pulso de áudio */}
        <rect
          x="8"
          y="20"
          width="3.5"
          height="8"
          rx="1.75"
          fill={`url(#${barGradientId})`}
          opacity="0.82"
        />
        <rect
          x="13.5"
          y="15.5"
          width="3.5"
          height="12.5"
          rx="1.75"
          fill={`url(#${barGradientId})`}
          opacity="0.92"
        />
        <rect
          x="19"
          y="17.5"
          width="3.5"
          height="10.5"
          rx="1.75"
          fill={`url(#${barGradientId})`}
        />
        <rect
          x="24.5"
          y="8"
          width="3.5"
          height="20"
          rx="1.75"
          fill={`url(#${barGradientId})`}
        />
        <circle cx="20.75" cy="13.25" r="1.55" fill="#22d3ee" />
      </svg>

      <div className="min-w-0">
        <p
          className={`truncate ${titleClass} ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}
        >
          Sales Intelligence
        </p>
        {showSubtitle && (
          <p
            className={`truncate text-[11px] font-medium ${
              isDark ? 'text-zinc-400' : 'text-slate-500'
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
