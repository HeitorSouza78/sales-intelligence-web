export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`oitiva-skeleton rounded-xl ${className}`}
    />
  );
}

export function CasesListSkeleton() {
  return (
    <div
      className="space-y-3 p-5"
      role="status"
      aria-label="Carregando processos"
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="rounded-xl border border-[#E5DDD0] bg-[#FFFDFA] p-4"
        >
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <Skeleton className="mt-3 h-5 w-2/3" />
          <Skeleton className="mt-2 h-3.5 w-1/3" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({
  rows = 4,
  label = 'Carregando registros',
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-label={label}
      className="space-y-3 rounded-2xl border border-[#E5DDD0] bg-white p-6"
    >
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="mt-4 space-y-2.5">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="flex items-center justify-between gap-4 rounded-xl border border-[#EFEAE0] bg-[#FFFDFA] p-3.5"
          >
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 rounded-full" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-28" />
              </div>
            </div>
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardsGridSkeleton({
  cards = 3,
  label = 'Carregando informações',
}: {
  cards?: number;
  label?: string;
}) {
  return (
    <div role="status" aria-label={label} className="space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: cards }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-[#E5DDD0] bg-white p-5"
          >
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-3 h-7 w-32" />
            <Skeleton className="mt-4 h-3.5 w-full" />
            <Skeleton className="mt-2 h-3.5 w-4/5" />
            <Skeleton className="mt-5 h-9 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DetailPageSkeleton({
  label = 'Carregando detalhes',
}: {
  label?: string;
}) {
  return (
    <div role="status" aria-label={label} className="space-y-5">
      <Skeleton className="h-4 w-36" />
      <div className="rounded-2xl border border-[#E5DDD0] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex gap-2">
              <Skeleton className="h-5 w-24 rounded-full" />
              <Skeleton className="h-5 w-28 rounded-full" />
            </div>
            <Skeleton className="h-7 w-80 max-w-full" />
            <Skeleton className="h-4 w-56" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-9 w-36" />
            <Skeleton className="h-9 w-36" />
          </div>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-[#E5DDD0] bg-white p-5 lg:col-span-8">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
        <div className="space-y-3 rounded-2xl border border-[#E5DDD0] bg-white p-5 lg:col-span-4">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      </div>
    </div>
  );
}

export function AnalysisPanelSkeleton() {
  return (
    <div
      role="status"
      aria-label="Carregando motor probatório"
      className="space-y-4"
    >
      <div className="rounded-2xl border border-[#E5DDD0] bg-white p-6">
        <Skeleton className="h-5 w-72" />
        <Skeleton className="mt-2 h-3.5 w-96 max-w-full" />
        <div className="mt-4 flex flex-wrap gap-2">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-8 w-48" />
        </div>
      </div>
      <div className="rounded-2xl border border-[#E5DDD0] bg-white p-5">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="mt-3 h-20 w-full" />
      </div>
    </div>
  );
}
