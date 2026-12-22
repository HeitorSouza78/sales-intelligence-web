import { useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import {
  getDynamicBreadcrumbLabel,
  subscribeDynamicBreadcrumb,
} from '../services/breadcrumbContext';

interface BreadcrumbSegment {
  label: string;
  to?: string;
}

function resolveBreadcrumbs(
  pathname: string,
  organizationName: string,
  dynamicLabel: string | null,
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
    return [
      root,
      { label: 'Processos', to: '/cases' },
      { label: dynamicLabel || 'Dossiê' },
    ];
  }
  if (pathname === '/meetings') {
    return [root, { label: 'Audiências' }];
  }
  if (pathname.startsWith('/meetings/')) {
    return [
      root,
      { label: 'Audiências', to: '/meetings' },
      { label: dynamicLabel || 'Revisão Forense' },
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
  const dynamicLabel = useSyncExternalStore(
    subscribeDynamicBreadcrumb,
    () => getDynamicBreadcrumbLabel(pathname),
    () => null,
  );

  const segments = resolveBreadcrumbs(pathname, organizationName, dynamicLabel);

  return (
    <nav
      aria-label="Localização atual"
      className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-[#6B5D62]"
    >
      {segments.map((seg, idx) => {
        const isLast = idx === segments.length - 1;
        return (
          <div
            key={`${seg.label}-${idx}`}
            className="flex min-w-0 items-center gap-1.5"
          >
            {idx > 0 && (
              <ChevronRight
                className="h-3.5 w-3.5 shrink-0 text-[#B5A9AD]"
                aria-hidden="true"
              />
            )}
            {isLast || !seg.to ? (
              <span
                title={seg.label}
                className="max-w-[260px] truncate font-semibold text-[#1F191C]"
              >
                {seg.label}
              </span>
            ) : (
              <Link
                to={seg.to}
                className="oitiva-focus max-w-[180px] truncate rounded transition-colors hover:text-[#6B1D33]"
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
