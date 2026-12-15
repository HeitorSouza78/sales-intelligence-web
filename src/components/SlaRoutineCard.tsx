import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Target,
} from 'lucide-react';
import {
  fetchSlaOverview,
  type SlaOverviewResponse,
} from '../services/api';

export function SlaRoutineCard() {
  const [sla, setSla] = useState<SlaOverviewResponse | null>(null);

  useEffect(() => {
    let active = true;
    fetchSlaOverview()
      .then((data) => {
        if (active) setSla(data);
      })
      .catch(() => {
        // Complementar à listagem principal
      });
    return () => {
      active = false;
    };
  }, []);

  if (!sla) return null;

  const pctColor =
    sla.northStarPct >= 80
      ? 'text-emerald-700'
      : sla.northStarPct >= 50
        ? 'text-amber-700'
        : 'text-rose-700';

  return (
    <section
      aria-label="Rotina Diária e SLA de Próximo Passo"
      className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-white">
            <Target className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-950">
                Rotina Diária · SLA de Próximo Passo (&lt; 1h)
              </h2>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-600">
                Últimos 30 dias
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Métrica Norte: calls com próximo passo datado e ação de CRM /
              follow-up aprovada em até 60 minutos após análise.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-2 text-center">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
              Métrica Norte
            </p>
            <p className={`font-mono text-2xl font-bold ${pctColor}`}>
              {sla.northStarPct}%
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <div className="text-center">
              <p className="font-mono text-base font-bold text-emerald-700">
                {sla.metCount}
              </p>
              <p className="text-[11px] text-slate-500">No SLA</p>
            </div>
            <div className="text-center">
              <p className="font-mono text-base font-bold text-amber-700">
                {sla.atRiskCount}
              </p>
              <p className="text-[11px] text-slate-500">Em risco</p>
            </div>
            <div className="text-center">
              <p className="font-mono text-base font-bold text-rose-700">
                {sla.breachedCount}
              </p>
              <p className="text-[11px] text-slate-500">Pendentes</p>
            </div>
          </div>
        </div>
      </div>

      {sla.pendingAlerts.length > 0 ? (
        <div className="mt-4 space-y-2 border-t border-slate-100 pt-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Pendências de SLA ({sla.pendingAlerts.length})
          </p>
          <div className="grid gap-2 md:grid-cols-2">
            {sla.pendingAlerts.slice(0, 4).map((alert) => {
              const isBreached = alert.slaStatus === 'BREACHED';
              return (
                <div
                  key={alert.meetingId}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                    isBreached
                      ? 'border-rose-200/80 bg-rose-50/50'
                      : 'border-amber-200/80 bg-amber-50/50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {isBreached ? (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      )}
                      <p className="truncate font-semibold text-slate-900">
                        {alert.title}
                      </p>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-600">
                      {alert.sellerName}
                      {alert.prospectAccountName
                        ? ` · ${alert.prospectAccountName}`
                        : ''}{' '}
                      ·{' '}
                      {isBreached
                        ? `há ${alert.minutesSinceAnalysis} min sem aprovação`
                        : `${Math.max(1, 60 - alert.minutesSinceAnalysis)} min restantes`}
                    </p>
                  </div>

                  <Link
                    to={`/meetings/${alert.meetingId}`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                  >
                    Revisar e aprovar ações
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        sla.totalEvaluated > 0 && (
          <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            Todas as reuniões avaliadas nos últimos 30 dias estão dentro do SLA
            de 1 hora.
          </div>
        )
      )}
    </section>
  );
}
