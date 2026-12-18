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
    <div className="space-y-3 p-5" role="status" aria-label="Carregando processos">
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
