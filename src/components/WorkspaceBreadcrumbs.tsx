import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

interface BreadcrumbSegment {
  label: string;
  to?: string;
}

function resolveBreadcrumbs(
  pathname: string,
  organizationName: string,
): BreadcrumbSegment[] {
  const root: BreadcrumbSegment = {
    label: organizationName,
    to: '/cases',
  };

  if (pathname.startsWith('/billing')) {
    return [root, { label: 'Plano & Créditos' }];
  }
  if (pathname.startsWith('/team')) {
    return [root, { label: 'Equipe' }];
  }
  if (pathname.startsWith('/share-audio')) {
    return [root, { label: 'Upload de Áudio' }];
  }
  if (pathname.startsWith('/cases/')) {
    return [root, { label: 'Processos', to: '/cases' }, { label: 'Dossiê' }];
  }
  if (pathname === '/meetings') {
    return [root, { label: 'Audiências' }];
  }
  if (pathname.startsWith('/meetings/')) {
    return [
      root,
      { label: 'Audiências', to: '/meetings' },
      { label: 'Revisão Forense' },
    ];
  }
  return [root, { label: 'Processos' }];
}

export function WorkspaceBreadcrumbs({
  pathname,
  organizationName,
}: {
  pathname: string;
  organizationName: string;
}) {
  const segments = resolveBreadcrumbs(pathname, organizationName);

  return (
    <nav
      aria-label="Localização atual"
      className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-[#6B5D62]"
    >
      {segments.map((seg, idx) => {
        const isLast = idx === segments.length - 1;
        return (
          <div key={`${seg.label}-${idx}`} className="flex min-w-0 items-center gap-1.5">
            {idx > 0 && (
              <ChevronRight
                className="h-3.5 w-3.5 shrink-0 text-[#B5A9AD]"
                aria-hidden="true"
              />
            )}
            {isLast || !seg.to ? (
              <span className="truncate font-semibold text-[#1F191C]">
                {seg.label}
              </span>
            ) : (
              <Link
                to={seg.to}
                className="oitiva-focus max-w-[200px] truncate rounded transition-colors hover:text-[#6B1D33]"
              >
                {seg.label}
              </Link>
            )}
          </div>
        );
      })}
    </nav>
  );
}
