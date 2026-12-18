interface OitivaLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
  subtitle?: string;
}

export function OitivaLogo({
  variant = 'dark',
  size = 'md',
  showSubtitle = false,
  subtitle = 'Prova Oral & Audiências',
}: OitivaLogoProps) {
  const isLight = variant === 'light';
  const iconBox =
    size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const titleSize =
    size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`flex shrink-0 items-center justify-center rounded-xl border shadow-xs ${iconBox} ${
          isLight
            ? 'border-[#C99D4E]/45 bg-[#3D1522]'
            : 'border-[#C99D4E]/50 bg-[#2B0F18]'
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 36 36" fill="none" className="h-5 w-5">
          <path
            d="M8 18V18M13 13V23M18 8V28M23 11.5V24.5M28 15V21"
            stroke="#C99D4E"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div className="min-w-0">
        <div className="flex items-baseline gap-1.5">
          <span
            className={`font-editorial font-semibold tracking-tight ${titleSize} ${
              isLight ? 'text-[#FBF9F5]' : 'text-[#2B0F18]'
            }`}
          >
            Oitiva
          </span>
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isLight ? 'bg-[#C99D4E]' : 'bg-[#B5893D]'
            }`}
            aria-hidden="true"
          />
        </div>
        {showSubtitle && (
          <p
            className={`truncate text-[11px] font-medium ${
              isLight ? 'text-[#E7D7C1]/80' : 'text-[#6B5D61]'
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
