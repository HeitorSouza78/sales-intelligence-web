import { type FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  KeyRound,
  Pencil,
  Plus,
  Send,
  ShieldAlert,
  Terminal,
  Trash2,
  Webhook,
  Workflow,
  X,
  XCircle,
} from 'lucide-react';
import { AutoCaptureSection } from '../components/AutoCaptureSection';
import { CrmConnectorSection } from '../components/CrmConnectorSection';
import { WebhookOutboxHistory } from '../components/WebhookOutboxHistory';
import { useAuth } from '../hooks/useAuth';
import {
  type CreatedWebhookEndpoint,
  createWebhook,
  deleteWebhook,
  fetchWebhooks,
  testWebhook,
  updateWebhook,
  type WebhookEndpointItem,
  type WebhookSubscribableEvent,
  type WebhookTestResult,
} from '../services/api';
import { formatPtBrDateTime } from '../utils/meetingLabels';

const EVENT_OPTIONS: Array<{
  value: WebhookSubscribableEvent;
  label: string;
  description: string;
}> = [
  {
    value: 'MEETING_COMPLETED',
    label: 'Reunião concluída',
    description:
      'Disparado assim que a IA finaliza resumo, score e itens de ação.',
  },
  {
    value: 'LOW_COMPLIANCE_ALERT',
    label: 'Alerta de baixa conformidade',
    description:
      'Disparado quando o Compliance Score ficar abaixo do limite configurado.',
  },
];

interface ConnectorTemplate {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  icon: typeof BellRing;
  iconBoxClass: string;
  badgeClass: string;
  presetName: string;
  presetEvents: WebhookSubscribableEvent[];
  presetThreshold: number;
  urlPlaceholder: string;
}

const QUICK_CONNECTORS: ConnectorTemplate[] = [
  {
    id: 'slack',
    title: 'Slack — Alertas de Conformidade',
    subtitle:
      'Notifique gestores no canal comercial quando o score ficar abaixo de 70%.',
    badge: 'Alerta em tempo real',
    icon: BellRing,
    iconBoxClass: 'bg-rose-50 text-rose-600 border-rose-200/60',
    badgeClass: 'bg-rose-50/80 text-rose-700 ring-1 ring-inset ring-rose-600/15',
    presetName: 'Alerta Slack Comercial',
    presetEvents: ['LOW_COMPLIANCE_ALERT'],
    presetThreshold: 70,
    urlPlaceholder: 'https://hooks.slack.com/services/T000/B000/XXXX',
  },
  {
    id: 'zapier-crm',
    title: 'HubSpot / Pipedrive via Zapier',
    subtitle:
      'Sincronize resumo executivo, score e itens de ação automaticamente no CRM.',
    badge: 'Sync CRM',
    icon: Workflow,
    iconBoxClass: 'bg-orange-50 text-orange-600 border-orange-200/60',
    badgeClass:
      'bg-orange-50/80 text-orange-700 ring-1 ring-inset ring-orange-600/15',
    presetName: 'Sync CRM (Zapier)',
    presetEvents: ['MEETING_COMPLETED'],
    presetThreshold: 70,
    urlPlaceholder: 'https://hooks.zapier.com/hooks/catch/123456/abcdef/',
  },
  {
    id: 'custom',
    title: 'Webhook Customizado',
    subtitle:
      'Conecte sua própria API HTTPS com validação criptográfica HMAC-SHA256.',
    badge: 'API própria',
    icon: Webhook,
    iconBoxClass: 'bg-indigo-50 text-indigo-600 border-indigo-200/60',
    badgeClass:
      'bg-indigo-50/80 text-indigo-700 ring-1 ring-inset ring-indigo-600/15',
    presetName: '',
    presetEvents: ['MEETING_COMPLETED', 'LOW_COMPLIANCE_ALERT'],
    presetThreshold: 70,
    urlPlaceholder: 'https://api.suaempresa.com/webhooks/sales-intelligence',
  },
];

const REFERENCE_PAYLOAD_SAMPLE = `POST https://sua-url-destino.com/webhook HTTP/1.1
Content-Type: application/json
X-SalesIntel-Event: MEETING_COMPLETED
X-SalesIntel-Timestamp: 1733068800
X-SalesIntel-Signature: sha256=9f3a8c...d41e

{
  "event": "MEETING_COMPLETED",
  "timestamp": "2026-12-01T16:00:00.000Z",
  "meeting": {
    "id": "58cebe30-8e53-4a12-9c21-1f2a3b4c5d6e",
    "title": "Negociação Enterprise — Acme Corp",
    "status": "COMPLETED",
    "meetingType": "NEGOTIATION",
    "complianceScore": 92,
    "summary": "Cliente aprovou escopo técnico e pediu contrato revisado.",
    "actionItems": [
      { "type": "TASK", "description": "Enviar minuta final até sexta-feira" }
    ]
  }
}`;

function formatEventLabel(event: string): string {
  switch (event) {
    case 'MEETING_COMPLETED':
      return 'Reunião concluída';
    case 'LOW_COMPLIANCE_ALERT':
      return 'Baixa conformidade';
    case 'WEBHOOK_TEST':
      return 'Teste de conexão';
    default:
      return event;
  }
}

export function IntegrationsPage() {
  const { user } = useAuth();
  const isManager = user?.role === 'MANAGER';

  const [webhooks, setWebhooks] = useState<WebhookEndpointItem[]>([]);
  const [isLoading, setIsLoading] = useState(isManager);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Modal de criação/edição
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingWebhook, setEditingWebhook] =
    useState<WebhookEndpointItem | null>(null);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [urlPlaceholder, setUrlPlaceholder] = useState(
    'https://hooks.zapier.com/hooks/catch/...',
  );
  const [events, setEvents] = useState<WebhookSubscribableEvent[]>([
    'MEETING_COMPLETED',
  ]);
  const [complianceThreshold, setComplianceThreshold] = useState(70);
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Modal de exibição única do secret HMAC
  const [createdSecretModal, setCreatedSecretModal] =
    useState<CreatedWebhookEndpoint | null>(null);
  const [secretCopied, setSecretCopied] = useState(false);

  // Confirmação de exclusão
  const [deletingTarget, setDeletingTarget] =
    useState<WebhookEndpointItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Estados por card
  const [togglingIds, setTogglingIds] = useState<Record<string, boolean>>({});
  const [testingIds, setTestingIds] = useState<Record<string, boolean>>({});
  const [testFeedback, setTestFeedback] = useState<
    Record<string, { result?: WebhookTestResult; error?: string }>
  >({});
  const [expandedDeliveries, setExpandedDeliveries] = useState<
    Record<string, boolean>
  >({});

  // Bloco de referência técnica
  const [isReferenceOpen, setIsReferenceOpen] = useState(false);
  const [referenceCopied, setReferenceCopied] = useState(false);

  const loadWebhooks = useCallback(async () => {
    try {
      const data = await fetchWebhooks();
      setWebhooks(data);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar suas integrações.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isManager) return;
    void loadWebhooks();
  }, [isManager, loadWebhooks]);

  const openCreateModal = (template?: ConnectorTemplate) => {
    setEditingWebhook(null);
    setName(template?.presetName ?? '');
    setUrl('');
    setUrlPlaceholder(
      template?.urlPlaceholder ?? 'https://hooks.zapier.com/hooks/catch/...',
    );
    setEvents(template?.presetEvents ?? ['MEETING_COMPLETED']);
    setComplianceThreshold(template?.presetThreshold ?? 70);
    setIsActive(true);
    setFormError(null);
    setUrlError(null);
    setIsFormOpen(true);
  };

  const openEditModal = (webhook: WebhookEndpointItem) => {
    setEditingWebhook(webhook);
    setName(webhook.name);
    setUrl(webhook.url);
    setUrlPlaceholder('https://hooks.zapier.com/hooks/catch/...');
    setEvents(webhook.events);
    setComplianceThreshold(webhook.complianceThreshold);
    setIsActive(webhook.isActive);
    setFormError(null);
    setUrlError(null);
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    if (isSaving) return;
    setIsFormOpen(false);
    setEditingWebhook(null);
  };

  const toggleEvent = (event: WebhookSubscribableEvent) => {
    setEvents((prev) =>
      prev.includes(event)
        ? prev.filter((item) => item !== event)
        : [...prev, event],
    );
  };

  const handleSaveWebhook = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setUrlError(null);

    const trimmedName = name.trim();
    const trimmedUrl = url.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setFormError('Informe um nome entre 2 e 100 caracteres.');
      return;
    }

    if (!trimmedUrl.startsWith('https://')) {
      setUrlError(
        'A URL de destino deve começar com https:// por segurança.',
      );
      return;
    }

    try {
      const parsed = new URL(trimmedUrl);
      if (parsed.protocol !== 'https:') {
        setUrlError('Apenas URLs HTTPS válidas são permitidas.');
        return;
      }
    } catch {
      setUrlError('Informe uma URL HTTPS válida.');
      return;
    }

    if (events.length === 0) {
      setFormError('Selecione pelo menos um evento para este webhook.');
      return;
    }

    const safeThreshold = Math.min(
      100,
      Math.max(0, Math.round(Number(complianceThreshold) || 0)),
    );

    setIsSaving(true);
    try {
      if (editingWebhook) {
        const updated = await updateWebhook(editingWebhook.id, {
          name: trimmedName,
          url: trimmedUrl,
          events,
          complianceThreshold: safeThreshold,
          isActive,
        });
        setWebhooks((prev) =>
          prev.map((item) =>
            item.id === updated.id
              ? { ...updated, deliveries: item.deliveries }
              : item,
          ),
        );
        setIsFormOpen(false);
        setEditingWebhook(null);
      } else {
        const created = await createWebhook({
          name: trimmedName,
          url: trimmedUrl,
          events,
          complianceThreshold: safeThreshold,
          isActive,
        });
        setIsFormOpen(false);
        setSecretCopied(false);
        setCreatedSecretModal(created);
        await loadWebhooks();
      }
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar o webhook.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickToggle = async (webhook: WebhookEndpointItem) => {
    setTogglingIds((prev) => ({ ...prev, [webhook.id]: true }));
    try {
      const updated = await updateWebhook(webhook.id, {
        isActive: !webhook.isActive,
      });
      setWebhooks((prev) =>
        prev.map((item) =>
          item.id === updated.id
            ? { ...updated, deliveries: item.deliveries }
            : item,
        ),
      );
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Não foi possível alterar o status do webhook.',
      );
    } finally {
      setTogglingIds((prev) => ({ ...prev, [webhook.id]: false }));
    }
  };

  const handleTestConnection = async (webhook: WebhookEndpointItem) => {
    setTestingIds((prev) => ({ ...prev, [webhook.id]: true }));
    setTestFeedback((prev) => {
      const next = { ...prev };
      delete next[webhook.id];
      return next;
    });

    try {
      const result = await testWebhook(webhook.id);
      setTestFeedback((prev) => ({ ...prev, [webhook.id]: { result } }));
      setExpandedDeliveries((prev) => ({ ...prev, [webhook.id]: true }));
      await loadWebhooks();
    } catch (err) {
      setTestFeedback((prev) => ({
        ...prev,
        [webhook.id]: {
          error:
            err instanceof Error
              ? err.message
              : 'Falha ao disparar teste de conexão.',
        },
      }));
    } finally {
      setTestingIds((prev) => ({ ...prev, [webhook.id]: false }));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;
    setIsDeleting(true);
    try {
      await deleteWebhook(deletingTarget.id);
      setWebhooks((prev) =>
        prev.filter((item) => item.id !== deletingTarget.id),
      );
      setDeletingTarget(null);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Não foi possível excluir.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCopySecret = async () => {
    if (!createdSecretModal) return;
    try {
      await navigator.clipboard.writeText(createdSecretModal.secret);
      setSecretCopied(true);
    } catch {
      setSecretCopied(false);
    }
  };

  const handleCopyReference = async () => {
    try {
      await navigator.clipboard.writeText(REFERENCE_PAYLOAD_SAMPLE);
      setReferenceCopied(true);
      window.setTimeout(() => setReferenceCopied(false), 2000);
    } catch {
      setReferenceCopied(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Cabeçalho */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
            Hub de Integrações
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Configure captura automática via Google Calendar e bot gravador
            {isManager
              ? ', além de Outbound Webhooks assinados com HMAC-SHA256 para CRM, Slack ou Zapier.'
              : ' para Google Meet, Zoom e Microsoft Teams.'}
          </p>
        </div>

        {isManager && (
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_rgba(15,23,42,0.16)] transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo Webhook
          </button>
        )}
      </header>

      {/* Seção Conector CRM Nativo & Ações 1-Toque (Fase 15) */}
      <CrmConnectorSection />

      {/* Seção Captura Automática de Reuniões (Disponível para SELLER e MANAGER) */}
      <AutoCaptureSection />

      {/* Seção Outbound Webhooks (Exclusiva para MANAGER) */}
      {isManager && (
        <div className="space-y-8 border-t border-slate-200/80 pt-8">
          {loadError && (
            <div
              role="alert"
              className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {loadError}
            </div>
          )}

          {/* Catálogo de Conectores Rápidos (Templates) */}
      <section aria-label="Conectores rápidos">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Conectores Rápidos
          </h2>
          <span className="text-xs text-slate-500">
            Pré-configurados para uso imediato
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {QUICK_CONNECTORS.map((connector) => {
            const Icon = connector.icon;
            return (
              <div
                key={connector.id}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all hover:border-slate-300 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl border ${connector.iconBoxClass}`}
                    >
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${connector.badgeClass}`}
                    >
                      {connector.badge}
                    </span>
                  </div>
                  <h3 className="mt-3.5 text-sm font-semibold tracking-tight text-slate-950">
                    {connector.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {connector.subtitle}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openCreateModal(connector)}
                  className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800 transition hover:border-slate-950 hover:bg-slate-950 hover:text-white"
                >
                  Conectar
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Lista de Webhooks Configurados */}
      <main aria-label="Lista de webhooks configurados" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Endpoints Configurados
          </h2>
          {!isLoading && (
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {webhooks.length}{' '}
              {webhooks.length === 1 ? 'endpoint' : 'endpoints'}
            </span>
          )}
        </div>

        {isLoading ? (
          <div role="status" aria-live="polite" className="space-y-4">
            <span className="sr-only">Carregando integrações...</span>
            <div className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
        ) : webhooks.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center shadow-xs">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
              <Webhook className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-slate-900">
              Nenhum endpoint ativo ainda
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
              Escolha um dos conectores rápidos acima ou clique em &ldquo;Novo
              Webhook&rdquo; para começar a receber eventos em tempo real.
            </p>
          </section>
        ) : (
          <div className="space-y-4">
            {webhooks.map((webhook) => {
              const isToggling = Boolean(togglingIds[webhook.id]);
              const isTesting = Boolean(testingIds[webhook.id]);
              const feedback = testFeedback[webhook.id];
              const deliveries = webhook.deliveries ?? [];
              const isExpanded = Boolean(expandedDeliveries[webhook.id]);

              return (
                <article
                  key={webhook.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:border-slate-300/90"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-base font-semibold tracking-tight text-slate-950">
                          {webhook.name}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                            webhook.isActive
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                              : 'bg-slate-100 text-slate-600 ring-slate-500/20'
                          }`}
                        >
                          {webhook.isActive ? 'Ativo' : 'Inativo'}
                        </span>
                      </div>

                      <p className="mt-1.5 break-all font-mono text-xs text-slate-600">
                        {webhook.url}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-700">
                          <KeyRound className="h-3 w-3" aria-hidden="true" />
                          {webhook.secretPreview}
                        </span>

                        {webhook.events.map((ev) => (
                          <span
                            key={ev}
                            className="inline-flex items-center rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/15"
                          >
                            {formatEventLabel(ev)}
                          </span>
                        ))}

                        {webhook.events.includes('LOW_COMPLIANCE_ALERT') && (
                          <span className="inline-flex items-center rounded-lg bg-amber-50 px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-amber-800 ring-1 ring-inset ring-amber-600/20">
                            Limite: &lt; {webhook.complianceThreshold}%
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Ações do card */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={webhook.isActive}
                        aria-label={
                          webhook.isActive
                            ? `Desativar ${webhook.name}`
                            : `Ativar ${webhook.name}`
                        }
                        disabled={isToggling}
                        onClick={() => void handleQuickToggle(webhook)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition disabled:opacity-50 ${
                          webhook.isActive ? 'bg-slate-950' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition ${
                            webhook.isActive ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        disabled={isTesting}
                        onClick={() => void handleTestConnection(webhook)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        {isTesting ? 'Testando...' : 'Testar conexão'}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(webhook)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Editar
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeletingTarget(webhook)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Excluir
                      </button>
                    </div>
                  </div>

                  {/* Feedback instantâneo do Teste de Conexão */}
                  {feedback && (
                    <div
                      role="status"
                      className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                        feedback.result?.success
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-rose-200 bg-rose-50 text-rose-800'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-medium">
                        {feedback.result?.success ? (
                          <CheckCircle2
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <XCircle
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        {feedback.error ? (
                          <span>{feedback.error}</span>
                        ) : feedback.result?.success ? (
                          <span>
                            Conexão validada com sucesso (HTTP{' '}
                            <span className="font-mono">
                              {feedback.result.statusCode}
                            </span>
                            )
                          </span>
                        ) : (
                          <span>
                            Falha no teste
                            {feedback.result?.statusCode
                              ? ` (HTTP ${feedback.result.statusCode})`
                              : ''}
                            {feedback.result?.errorMessage
                              ? `: ${feedback.result.errorMessage}`
                              : ''}
                          </span>
                        )}
                      </div>
                      {feedback.result && (
                        <span className="font-mono text-[11px] tabular-nums opacity-80">
                          {feedback.result.durationMs} ms
                        </span>
                      )}
                    </div>
                  )}

                  {/* Últimas 5 entregas (expansível) */}
                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedDeliveries((prev) => ({
                          ...prev,
                          [webhook.id]: !prev[webhook.id],
                        }))
                      }
                      className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-slate-950"
                    >
                      <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                      Últimas entregas ({deliveries.length})
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="mt-3">
                        {deliveries.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            Nenhuma entrega registrada ainda. Clique em
                            &ldquo;Testar conexão&rdquo; para validar seu
                            endpoint.
                          </p>
                        ) : (
                          <div className="overflow-x-auto rounded-xl border border-slate-200/80">
                            <table className="min-w-full divide-y divide-slate-200/80 text-left text-xs">
                              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                <tr>
                                  <th className="px-3.5 py-2">Evento</th>
                                  <th className="px-3.5 py-2">Status</th>
                                  <th className="px-3.5 py-2">HTTP</th>
                                  <th className="px-3.5 py-2">Latência</th>
                                  <th className="px-3.5 py-2">Data</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 bg-white">
                                {deliveries.map((del) => (
                                  <tr key={del.id}>
                                    <td className="px-3.5 py-2 font-medium text-slate-800">
                                      {formatEventLabel(del.event)}
                                    </td>
                                    <td className="px-3.5 py-2">
                                      <span
                                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                          del.success
                                            ? 'bg-emerald-50 text-emerald-700'
                                            : 'bg-rose-50 text-rose-700'
                                        }`}
                                      >
                                        {del.success ? 'Sucesso' : 'Falha'}
                                      </span>
                                    </td>
                                    <td className="px-3.5 py-2 font-mono tabular-nums text-slate-600">
                                      {del.statusCode ?? 'Erro rede'}
                                    </td>
                                    <td className="px-3.5 py-2 font-mono tabular-nums text-slate-600">
                                      {del.durationMs} ms
                                    </td>
                                    <td className="px-3.5 py-2 font-mono text-[11px] tabular-nums text-slate-500">
                                      {formatPtBrDateTime(del.createdAt)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Histórico de Entregas (Outbox) — exclusivo para MANAGER */}
      <WebhookOutboxHistory webhooks={webhooks} />

      {/* Bloco de Referência Técnica (Payload + Assinatura HMAC) */}
      <section
        aria-label="Referência técnica de webhooks"
        className="overflow-hidden rounded-2xl border border-slate-800 bg-[#09090b] text-zinc-100 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <button
            type="button"
            onClick={() => setIsReferenceOpen((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] text-indigo-300 ring-1 ring-white/10">
              <Terminal className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-white">
                Referência Técnica — Payload &amp; Assinatura HMAC-SHA256
              </h2>
              <p className="text-xs text-zinc-400">
                Headers assinados com{' '}
                <code className="font-mono text-[11px] text-indigo-300">
                  {'${timestamp}.${rawBody}'}
                </code>{' '}
                para validação no seu servidor.
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyReference()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
            >
              {referenceCopied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copiar exemplo
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsReferenceOpen((prev) => !prev)}
              aria-expanded={isReferenceOpen}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/10"
            >
              {isReferenceOpen ? (
                <>
                  Ocultar
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              ) : (
                <>
                  Ver payload
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>

        {isReferenceOpen && (
          <div className="border-t border-white/[0.08] bg-black/40 px-5 py-4">
            <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-zinc-300">
              <code>{REFERENCE_PAYLOAD_SAMPLE}</code>
            </pre>
          </div>
        )}
      </section>

      {/* Modal Criar / Editar Webhook */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="webhook-form-title"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2
                id="webhook-form-title"
                className="text-lg font-semibold tracking-tight text-slate-950"
              >
                {editingWebhook ? 'Editar Webhook' : 'Novo Webhook'}
              </h2>
              <button
                type="button"
                disabled={isSaving}
                onClick={closeFormModal}
                aria-label="Fechar modal"
                className="cursor-pointer rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleSaveWebhook}
              noValidate
              className="space-y-4"
            >
              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                >
                  {formError}
                </div>
              )}

              <div>
                <label
                  htmlFor="webhook-name"
                  className="block text-sm font-medium text-slate-700"
                >
                  Nome da Integração
                </label>
                <input
                  id="webhook-name"
                  type="text"
                  required
                  maxLength={100}
                  disabled={isSaving}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Zapier CRM, Alerta Slack Vendas"
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="webhook-url"
                  className="block text-sm font-medium text-slate-700"
                >
                  URL de Destino (HTTPS obrigatório)
                </label>
                <input
                  id="webhook-url"
                  type="url"
                  required
                  maxLength={2048}
                  disabled={isSaving}
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    if (urlError) setUrlError(null);
                  }}
                  aria-invalid={Boolean(urlError)}
                  placeholder={urlPlaceholder}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 px-3.5 font-mono text-xs text-slate-950 placeholder:font-sans placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
                {urlError && (
                  <p className="mt-1.5 text-xs font-medium text-rose-700">
                    {urlError}
                  </p>
                )}
              </div>

              <fieldset>
                <legend className="block text-sm font-medium text-slate-700">
                  Eventos assinados
                </legend>
                <div className="mt-2 space-y-2.5">
                  {EVENT_OPTIONS.map((option) => {
                    const checked = events.includes(option.value);
                    return (
                      <label
                        key={option.value}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                          checked
                            ? 'border-indigo-300 bg-indigo-50/50'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isSaving}
                          onChange={() => toggleEvent(option.value)}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-xs">
                          <span className="block font-semibold text-slate-900">
                            {option.label}
                          </span>
                          <span className="mt-0.5 block text-slate-600">
                            {option.description}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="webhook-threshold"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Limite de conformidade (%)
                  </label>
                  <input
                    id="webhook-threshold"
                    type="number"
                    min={0}
                    max={100}
                    disabled={isSaving}
                    value={complianceThreshold}
                    onChange={(e) =>
                      setComplianceThreshold(Number(e.target.value))
                    }
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 px-3.5 font-mono text-sm tabular-nums text-slate-950 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Usado no alerta de baixa conformidade (padrão: 70%).
                  </p>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3">
                  <div>
                    <span className="block text-sm font-medium text-slate-800">
                      Status
                    </span>
                    <span className="text-xs text-slate-500">
                      {isActive ? 'Ativo para disparos' : 'Pausado'}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isActive}
                    onClick={() => setIsActive((prev) => !prev)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition ${
                      isActive ? 'bg-slate-950' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition ${
                        isActive ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={closeFormModal}
                  className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSaving
                    ? 'Salvando...'
                    : editingWebhook
                      ? 'Salvar alterações'
                      : 'Criar Webhook'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de exibição única do Secret HMAC */}
      {createdSecretModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="secret-modal-title"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="secret-modal-title"
                  className="text-lg font-semibold text-slate-950"
                >
                  Webhook criado com sucesso
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Copie a chave secreta HMAC-SHA256 de{' '}
                  <strong className="font-semibold text-slate-900">
                    {createdSecretModal.name}
                  </strong>{' '}
                  para validar a assinatura{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
                    X-SalesIntel-Signature
                  </code>{' '}
                  no seu CRM ou automação.
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                Guarde este segredo agora
              </div>
              <p className="mt-1 leading-relaxed">
                Por segurança, este secret é exibido{' '}
                <strong>apenas uma vez</strong> e não poderá ser recuperado
                posteriormente.
              </p>
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <code className="flex-1 break-all font-mono text-xs text-slate-900">
                {createdSecretModal.secret}
              </code>
              <button
                type="button"
                onClick={() => void handleCopySecret()}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                {secretCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copiar
                  </>
                )}
              </button>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setCreatedSecretModal(null)}
                className="cursor-pointer rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Já copiei, fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmação de exclusão */}
      {deletingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h2
              id="delete-modal-title"
              className="text-base font-semibold text-slate-950"
            >
              Excluir webhook &ldquo;{deletingTarget.name}&rdquo;?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Esta ação remove o endpoint e todo o histórico de entregas
              associado. Novos eventos não serão mais enviados para esta URL.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingTarget(null)}
                className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="cursor-pointer rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {isDeleting ? 'Excluindo...' : 'Confirmar exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}
        </div>
      )}
    </div>
  );
}
