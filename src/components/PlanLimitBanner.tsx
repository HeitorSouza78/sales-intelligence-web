import { Link } from 'react-router-dom';
import { Crown, Lock } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import type { PlanLimitError } from '../services/api';

interface PlanLimitBannerProps {
  error: PlanLimitError;
}

export function PlanLimitBanner({ error }: PlanLimitBannerProps) {
  const { user } = useAuth();
  const isManager = user?.role === 'MANAGER';

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-amber-950 shadow-xs sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
          <Lock className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <p className="text-sm font-semibold text-amber-950">
            Recurso ou limite do plano atingido
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-amber-900">
            {error.message}
          </p>
        </div>
      </div>

      {isManager ? (
        <Link
          to={error.upgradeUrl || '/billing'}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#2B0F18] px-4 py-2 text-xs font-semibold text-[#F7F4EE] transition hover:bg-[#521426]"
        >
          <Crown className="h-3.5 w-3.5 text-[#C99D4E]" aria-hidden="true" />
          Ver Planos e Fazer Upgrade
        </Link>
      ) : (
        <span className="shrink-0 rounded-xl border border-[#DFC99B] bg-white px-3 py-1.5 text-xs font-medium text-[#521426]">
          Solicite o upgrade ao Sócio / Admin do escritório
        </span>
      )}
    </div>
  );
}
