import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FlaskConical,
  Link2,
  Loader2,
  PlugZap,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Unplug,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  connectMockCrm,
  type CrmConnectionStatusResponse,
  type CrmFieldMapping,
  type CrmStageOption,
  disconnectCrm,
  fetchCrmConnection,
  fetchCrmStages,
  fetchPipedriveAuthUrl,
  PlanLimitError,
  updateCrmConnection,
} from '../services/api';
import { PlanLimitBanner } from './PlanLimitBanner';

export function CrmConnectorSection() {
  const { user } = useAuth();
  const isManager = user?.role === 'MANAGER';

  const [status, setStatus] = useState<CrmConnectionStatusResponse | null>(null);
  const [stages, setStages] = useState<CrmStageOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planLimitError, setPlanLimitError] = useState<PlanLimitError | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [hotStageId, setHotStageId] = useState('');
  const [warmStageId, setWarmStageId] = useState('');
  const [atRiskStageId, setAtRiskStageId] = useState('');

  const loadCrm = useCallback(async (showSpinner = true) => {
    if (showSpinner) {
      setIsLoading(true);
    }
    setError(null);
    try {
      const connRes = await fetchCrmConnection();
      setStatus(connRes);
      setHotStageId(connRes.connection?.fieldMapping?.hotStageId ?? '');
      setWarmStageId(connRes.connection?.fieldMapping?.warmStageId ?? '');
      setAtRiskStageId(connRes.connection?.fieldMapping?.atRiskStageId ?? '');

      if (connRes.connected) {
        try {
          const loadedStages = await fetchCrmStages();
          setStages(loadedStages);
        } catch {
          setStages([]);
        }
      } else {
        setStages([]);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar o status do CRM.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchCrmConnection()
      .then(async (connRes) => {
        if (!active) return;
        setStatus(connRes);
        setHotStageId(connRes.connection?.fieldMapping?.hotStageId ?? '');
        setWarmStageId(connRes.connection?.fieldMapping?.warmStageId ?? '');
        setAtRiskStageId(connRes.connection?.fieldMapping?.atRiskStageId ?? '');
        if (connRes.connected) {
          const loadedStages = await fetchCrmStages().catch(() => []);
          if (active) setStages(loadedStages);
        } else {
          setStages([]);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Não foi possível carregar o status do CRM.',
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleConnectPipedrive = async () => {
    setBusyAction('pipedrive');
    setError(null);
    setPlanLimitError(null);
    setFeedback(null);
    try {
      const { authUrl } = await fetchPipedriveAuthUrl();
      window.location.href = authUrl;
    } catch (err) {
      if (err instanceof PlanLimitError) {
        setPlanLimitError(err);
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Não foi possível iniciar a conexão com Pipedrive.',
        );
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleConnectMock = async () => {
    setBusyAction('mock');
    setError(null);
    setPlanLimitError(null);
    setFeedback(null);
    try {
      await connectMockCrm({ dryRun: false });
      setFeedback(
        'CRM Demo / Sandbox conectado com sucesso! Agora você pode testar aprovações, Dry-Run e Undo em qualquer reunião concluída.',
      );
      await loadCrm();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível ativar o CRM Demo.',
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleDryRun = async () => {
    if (!status?.connection) return;
    setBusyAction('dryrun');
    setError(null);
    setFeedback(null);
    try {
      const nextDryRun = !status.connection.dryRun;
      await updateCrmConnection({ dryRun: nextDryRun });
      setFeedback(
        nextDryRun
          ? 'Modo Simulação (Dry-Run) ativado: aprovações serão validadas e registradas sem alterar dados no CRM.'
          : 'Modo Simulação desativado: ações aprovadas serão sincronizadas normalmente no CRM.',
      );
      await loadCrm();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível alternar o modo Dry-Run.',
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveMapping = async () => {
    setBusyAction('mapping');
    setError(null);
    setFeedback(null);
    try {
      const fieldMapping: CrmFieldMapping = {
        hotStageId: hotStageId || null,
        warmStageId: warmStageId || null,
        atRiskStageId: atRiskStageId || null,
        defaultActivityType: 'task',
        autoSyncScorecard: true,
      };
      await updateCrmConnection({ fieldMapping });
      setFeedback('Mapeamento de etapas do funil salvo com sucesso.');
      await loadCrm();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar o mapeamento de etapas.',
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDisconnect = async () => {
    setBusyAction('disconnect');
    setError(null);
    setFeedback(null);
    try {
      await disconnectCrm();
      setFeedback('CRM desconectado com segurança e tokens removidos.');
      await loadCrm();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível desconectar o CRM.',
      );
    } finally {
      setBusyAction(null);
    }
  };

  const conn = status?.connection ?? null;

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <PlugZap className="h-5 w-5 text-indigo-600" aria-hidden="true" />
            <h2 className="text-lg font-semibold tracking-tight text-slate-950">
              Conector CRM Nativo &amp; Ações 1-Toque
            </h2>
            {status?.connected && conn ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {conn.provider === 'MOCK'
                  ? 'CRM Demo Ativo'
                  : `${conn.provider} Conectado`}
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                Desconectado
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Sincronize notas estruturadas, tarefas do Mutual Action Plan e etapas
            do funil com aprovação humana 1-toque, Dry-Run e Undo reversível.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadCrm()}
          disabled={isLoading}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Atualizar
        </button>
      </div>

      {planLimitError && (
        <div className="mt-4">
          <PlanLimitBanner error={planLimitError} />
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Cards de Provedores */}
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {/* Pipedrive */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-950">
                Pipedrive CRM
              </h3>
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
                OAuth 2.0
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Cria notas, atividades e atualiza etapas em negócios reais com
              refresh automático sob lock e Undo real.
            </p>
          </div>
          <div className="mt-4">
            {isManager ? (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleConnectPipedrive()}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {busyAction === 'pipedrive' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {conn?.provider === 'PIPEDRIVE' && status?.connected
                  ? 'Reconectar Pipedrive'
                  : 'Conectar Pipedrive'}
              </button>
            ) : (
              <p className="text-xs text-slate-500">
                Apenas gestores podem conectar o CRM da empresa.
              </p>
            )}
          </div>
        </div>

        {/* CRM Demo / Sandbox */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-950">
                CRM Demo / Sandbox
              </h3>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                1 Clique · QA
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Funil B2B simulado em português para testar toda a fila de ações
              pós-call, Dry-Run, Undo e Link 1-Toque sem conta externa.
            </p>
          </div>
          <div className="mt-4">
            {isManager ? (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleConnectMock()}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 transition hover:bg-slate-100 disabled:opacity-60"
              >
                {busyAction === 'mock' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                )}
                {conn?.provider === 'MOCK' && status?.connected
                  ? 'CRM Demo Ativo (Reativar)'
                  : 'Ativar CRM Demo'}
              </button>
            ) : (
              <p className="text-xs text-slate-500">
                Configurado pelo gestor da organização.
              </p>
            )}
          </div>
        </div>

        {/* RD Station CRM */}
        <div className="flex flex-col justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50/40 p-4 opacity-85">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                RD Station CRM
              </h3>
              <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                Em breve
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Adaptador nativo para RD Station CRM usando a mesma camada de
              aprovação 1-toque, Outbox e auditoria.
            </p>
          </div>
          <div className="mt-4">
            <button
              type="button"
              disabled
              className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-400"
            >
              Disponível em breve
            </button>
          </div>
        </div>
      </div>

      {/* Painel da Conexão Ativa */}
      {status?.connected && conn && (
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-slate-950">
                  Conexão ativa: {conn.accountLabel || conn.provider}
                </p>
                <p className="font-mono text-xs text-slate-500">
                  Provedor: {conn.provider}
                  {conn.apiDomain ? ` · ${conn.apiDomain}` : ''}
                </p>
              </div>
            </div>

            {isManager && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleToggleDryRun()}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    conn.dryRun
                      ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                  Modo Simulação (Dry-Run): {conn.dryRun ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleDisconnect()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
                >
                  <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
                  Desconectar
                </button>
              </div>
            )}
          </div>

          {/* Mapeamento de Etapas */}
          {isManager && stages.length > 0 && (
            <div className="mt-4 border-t border-slate-200/80 pt-4">
              <p className="text-xs font-semibold text-slate-800">
                Mapeamento automático de etapas por Saúde do Deal
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Quando a IA classificar o negócio como Quente, Morno ou Em Risco,
                uma ação reversível de atualização de etapa será sugerida.
              </p>

              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="text-xs font-medium text-emerald-700">
                    Deal Quente (HOT)
                  </span>
                  <select
                    value={hotStageId}
                    onChange={(e) => setHotStageId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="">Não mover automaticamente</option>
                    {stages.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.pipelineName ? `${s.pipelineName} — ` : ''}
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-amber-700">
                    Deal Morno (WARM)
                  </span>
                  <select
                    value={warmStageId}
                    onChange={(e) => setWarmStageId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="">Não mover automaticamente</option>
                    {stages.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.pipelineName ? `${s.pipelineName} — ` : ''}
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-rose-700">
                    Deal Em Risco (AT_RISK)
                  </span>
                  <select
                    value={atRiskStageId}
                    onChange={(e) => setAtRiskStageId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="">Não mover automaticamente</option>
                    {stages.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.pipelineName ? `${s.pipelineName} — ` : ''}
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleSaveMapping()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {busyAction === 'mapping' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Salvar mapeamento
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
