import { type FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Plus,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  createPlaybook,
  deletePlaybook,
  fetchPlaybooks,
  type PlaybookCriterion,
  type PlaybookItem,
  type PlaybookMethodology,
  updatePlaybook,
} from '../services/api';

interface PlaybookTemplate {
  methodology: PlaybookMethodology;
  name: string;
  badge: string;
  summary: string;
  criteria: PlaybookCriterion[];
}

const METHODOLOGY_BADGE_STYLES: Record<PlaybookMethodology, string> = {
  SPIN: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  BANT: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  MEDDIC: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  GPCT: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  CUSTOM: 'bg-slate-100 text-slate-700 ring-slate-600/20',
};

const PLAYBOOK_TEMPLATES: PlaybookTemplate[] = [
  {
    methodology: 'SPIN',
    name: 'SPIN Selling — Discovery B2B',
    badge: 'SPIN',
    summary:
      'Mapeia Situação, Problema, Implicação e Necessidade de Solução em reuniões consultivas.',
    criteria: [
      {
        id: 'spin-situation',
        title: 'Situação Atual',
        question:
          'O vendedor investigou o cenário atual, ferramentas e processo comercial do prospect?',
        weight: 3,
      },
      {
        id: 'spin-problem',
        title: 'Problema Explícito',
        question:
          'O vendedor identificou dores concretas, gargalos ou ineficiências na operação do cliente?',
        weight: 4,
      },
      {
        id: 'spin-implication',
        title: 'Implicação de Negócio',
        question:
          'O vendedor quantificou o impacto financeiro ou operacional de não resolver o problema?',
        weight: 5,
      },
      {
        id: 'spin-need-payoff',
        title: 'Necessidade de Solução',
        question:
          'O vendedor levou o cliente a verbalizar o valor e os ganhos esperados com a solução?',
        weight: 4,
      },
    ],
  },
  {
    methodology: 'BANT',
    name: 'BANT — Qualificação Rápida',
    badge: 'BANT',
    summary:
      'Valida Orçamento, Autoridade, Necessidade e Prazo para qualificar oportunidades com agilidade.',
    criteria: [
      {
        id: 'bant-budget',
        title: 'Budget (Orçamento)',
        question:
          'O vendedor validou disponibilidade de verba, faixa de investimento ou centro de custo?',
        weight: 5,
      },
      {
        id: 'bant-authority',
        title: 'Authority (Decisor)',
        question:
          'O vendedor identificou quem decide e quem participa da aprovação final da compra?',
        weight: 4,
      },
      {
        id: 'bant-need',
        title: 'Need (Necessidade)',
        question:
          'Ficou clara a dor prioritária que motiva o cliente a buscar uma solução agora?',
        weight: 4,
      },
      {
        id: 'bant-timeline',
        title: 'Timeline (Prazo)',
        question:
          'O vendedor acordou uma data-alvo de implantação ou próximo passo com data definida?',
        weight: 4,
      },
    ],
  },
  {
    methodology: 'MEDDIC',
    name: 'MEDDIC — Vendas Enterprise',
    badge: 'MEDDIC',
    summary:
      'Auditoria completa para contas complexas: Métricas, Decisor Econômico, Critérios e Champion.',
    criteria: [
      {
        id: 'meddic-metrics',
        title: 'Metrics (Métricas de ROI)',
        question:
          'O vendedor levantou KPIs mensuráveis que justificam o retorno sobre investimento?',
        weight: 5,
      },
      {
        id: 'meddic-economic-buyer',
        title: 'Economic Buyer',
        question:
          'O vendedor mapeou ou envolveu o executivo com poder real de assinar o contrato?',
        weight: 5,
      },
      {
        id: 'meddic-decision-criteria',
        title: 'Decision Criteria & Process',
        question:
          'Foram alinhados critérios técnicos/comerciais e as etapas de aprovação até o fechamento?',
        weight: 4,
      },
      {
        id: 'meddic-pain-champion',
        title: 'Identify Pain & Champion',
        question:
          'O vendedor conectou uma dor crítica a um patrocinador interno engajado na solução?',
        weight: 4,
      },
    ],
  },
  {
    methodology: 'GPCT',
    name: 'GPCT — Metas & Planos',
    badge: 'GPCT',
    summary:
      'Alinha Metas, Planos atuais, Desafios e Cronograma para vendas inbound e consultivas.',
    criteria: [
      {
        id: 'gpct-goals',
        title: 'Goals (Metas)',
        question:
          'O vendedor descobriu as metas numéricas e prioridades estratégicas do cliente no trimestre?',
        weight: 4,
      },
      {
        id: 'gpct-plans',
        title: 'Plans (Planos Atuais)',
        question:
          'O vendedor entendeu o que o cliente já está tentando fazer para atingir essas metas?',
        weight: 3,
      },
      {
        id: 'gpct-challenges',
        title: 'Challenges (Desafios)',
        question:
          'Foram explorados os obstáculos que impedem o plano atual de funcionar plenamente?',
        weight: 5,
      },
      {
        id: 'gpct-timeline',
        title: 'Timeline (Cronograma)',
        question:
          'O vendedor confirmou urgência, janelas de decisão e próximos marcos no calendário?',
        weight: 4,
      },
    ],
  },
];

function createEmptyCriterion(index: number): PlaybookCriterion {
  return {
    id: `crit-${Date.now()}-${index}`,
    title: '',
    question: '',
    weight: 3,
  };
}

export function PlaybooksPage() {
  const [playbooks, setPlaybooks] = useState<PlaybookItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Modal de criação / edição
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [methodology, setMethodology] = useState<PlaybookMethodology>('SPIN');
  const [description, setDescription] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [criteria, setCriteria] = useState<PlaybookCriterion[]>([
    createEmptyCriterion(1),
  ]);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Exclusão / Definir como padrão
  const [deletingTarget, setDeletingTarget] = useState<PlaybookItem | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [settingDefaultId, setSettingDefaultId] = useState<string | null>(null);

  const reloadPlaybooks = useCallback(async () => {
    try {
      const list = await fetchPlaybooks();
      setPlaybooks(list);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os playbooks.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchPlaybooks()
      .then((list) => {
        if (active) {
          setPlaybooks(list);
          setLoadError(null);
        }
      })
      .catch((err: Error) => {
        if (active) setLoadError(err.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openNewModal = () => {
    setEditingId(null);
    setName('');
    setMethodology('CUSTOM');
    setDescription('');
    setIsDefault(playbooks.length === 0);
    setCriteria([createEmptyCriterion(1)]);
    setFormError(null);
    setIsEditorOpen(true);
  };

  const openFromTemplate = (template: PlaybookTemplate) => {
    setEditingId(null);
    setName(template.name);
    setMethodology(template.methodology);
    setDescription(template.summary);
    setIsDefault(playbooks.length === 0);
    setCriteria(template.criteria.map((c) => ({ ...c })));
    setFormError(null);
    setIsEditorOpen(true);
  };

  const openEditModal = (playbook: PlaybookItem) => {
    setEditingId(playbook.id);
    setName(playbook.name);
    setMethodology(playbook.methodology);
    setDescription(playbook.description ?? '');
    setIsDefault(playbook.isDefault);
    setCriteria(
      playbook.criteria.length > 0
        ? playbook.criteria.map((c) => ({ ...c }))
        : [createEmptyCriterion(1)],
    );
    setFormError(null);
    setIsEditorOpen(true);
  };

  const closeEditor = () => {
    if (isSaving) return;
    setIsEditorOpen(false);
    setFormError(null);
  };

  const handleCriterionChange = (
    index: number,
    field: keyof PlaybookCriterion,
    value: string | number,
  ) => {
    setCriteria((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    );
  };

  const handleAddCriterion = () => {
    if (criteria.length >= 20) return;
    setCriteria((prev) => [...prev, createEmptyCriterion(prev.length + 1)]);
  };

  const handleRemoveCriterion = (index: number) => {
    if (criteria.length <= 1) return;
    setCriteria((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Informe o nome do playbook.');
      return;
    }

    const sanitizedCriteria = criteria.map((c, idx) => ({
      id: c.id.trim() || `crit-${idx + 1}`,
      title: c.title.trim(),
      question: c.question.trim(),
      weight: Math.min(5, Math.max(1, Math.round(Number(c.weight) || 3))),
    }));

    const hasInvalidCriterion = sanitizedCriteria.some(
      (c) => !c.title || !c.question,
    );
    if (sanitizedCriteria.length === 0 || hasInvalidCriterion) {
      setFormError(
        'Preencha o título e a pergunta de auditoria de todos os critérios.',
      );
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        name: trimmedName,
        methodology,
        description: description.trim() || undefined,
        criteria: sanitizedCriteria,
        isDefault,
      };

      if (editingId) {
        await updatePlaybook(editingId, payload);
        setNotice(`Playbook "${trimmedName}" atualizado com sucesso.`);
      } else {
        await createPlaybook(payload);
        setNotice(`Playbook "${trimmedName}" criado com sucesso.`);
      }

      setIsEditorOpen(false);
      await reloadPlaybooks();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar o playbook.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSetDefault = async (playbook: PlaybookItem) => {
    setSettingDefaultId(playbook.id);
    setLoadError(null);
    try {
      await updatePlaybook(playbook.id, { isDefault: true });
      setNotice(`"${playbook.name}" definido como playbook padrão da equipe.`);
      await reloadPlaybooks();
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Não foi possível definir o playbook padrão.',
      );
    } finally {
      setSettingDefaultId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;
    setIsDeleting(true);
    setLoadError(null);
    try {
      await deletePlaybook(deletingTarget.id);
      setNotice(`Playbook "${deletingTarget.name}" removido.`);
      setDeletingTarget(null);
      await reloadPlaybooks();
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Não foi possível excluir o playbook.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Cabeçalho */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
            Playbooks Comerciais
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Defina critérios customizados (SPIN, BANT, MEDDIC, GPCT) para o
            Amazon Bedrock auditar cada reunião com scorecard automático.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_rgba(15,23,42,0.16)] transition hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Novo Playbook
        </button>
      </header>

      {loadError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {loadError}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Fechar aviso"
            className="cursor-pointer rounded p-1 hover:bg-emerald-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Templates Prontos */}
      <section aria-label="Templates de metodologia comercial" className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Templates Prontos de Mercado
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Personalizáveis antes de salvar
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {PLAYBOOK_TEMPLATES.map((template) => (
            <div
              key={template.methodology}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300/90 hover:shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ring-1 ring-inset ${METHODOLOGY_BADGE_STYLES[template.methodology]}`}
                  >
                    {template.badge}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {template.criteria.length} critérios
                  </span>
                </div>
                <h3 className="mt-3 text-sm font-semibold text-slate-950">
                  {template.name}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {template.summary}
                </p>
              </div>

              <button
                type="button"
                onClick={() => openFromTemplate(template)}
                className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 transition hover:border-slate-300 hover:bg-slate-100"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Usar template
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Playbooks da Organização */}
      <section aria-label="Playbooks da organização" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Playbooks da Organização
          </h2>
          <span className="font-mono text-xs text-slate-500">
            {playbooks.length} ativo(s)
          </span>
        </div>

        {isLoading ? (
          <div
            role="status"
            className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs"
          >
            <div className="h-20 w-full animate-pulse rounded-xl bg-slate-100" />
            <div className="h-20 w-full animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : playbooks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <ClipboardCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900">
              Nenhum playbook configurado ainda
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
              Escolha um dos templates acima (SPIN, BANT, MEDDIC ou GPCT) ou
              crie um playbook do zero para auditar suas chamadas comerciais.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {playbooks.map((playbook) => {
              const badgeStyle =
                METHODOLOGY_BADGE_STYLES[playbook.methodology] ??
                METHODOLOGY_BADGE_STYLES.CUSTOM;

              return (
                <article
                  key={playbook.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300/90"
                >
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ring-1 ring-inset ${badgeStyle}`}
                        >
                          {playbook.methodology}
                        </span>
                        {playbook.isDefault && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20">
                            <Star
                              className="h-3 w-3 fill-amber-500 text-amber-500"
                              aria-hidden="true"
                            />
                            Padrão
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs text-slate-500">
                        {playbook.criteria.length} critério(s)
                      </span>
                    </div>

                    <h3 className="mt-3 text-base font-semibold text-slate-950">
                      {playbook.name}
                    </h3>
                    {playbook.description && (
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {playbook.description}
                      </p>
                    )}

                    <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-3">
                      {playbook.criteria.slice(0, 4).map((criterion) => (
                        <li
                          key={criterion.id}
                          className="flex items-center justify-between gap-2 text-xs text-slate-700"
                        >
                          <span className="truncate font-medium">
                            {criterion.title}
                          </span>
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-slate-600">
                            Peso {criterion.weight}
                          </span>
                        </li>
                      ))}
                      {playbook.criteria.length > 4 && (
                        <li className="text-[11px] text-slate-500">
                          +{playbook.criteria.length - 4} critério(s) adicional(is)
                        </li>
                      )}
                    </ul>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
                    {!playbook.isDefault && (
                      <button
                        type="button"
                        disabled={settingDefaultId === playbook.id}
                        onClick={() => void handleSetDefault(playbook)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Star className="h-3.5 w-3.5" aria-hidden="true" />
                        {settingDefaultId === playbook.id
                          ? 'Definindo...'
                          : 'Definir como padrão'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditModal(playbook)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingTarget(playbook)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Excluir
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal Editor de Playbook */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="playbook-editor-title"
            className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h2
                id="playbook-editor-title"
                className="text-lg font-semibold tracking-tight text-slate-950"
              >
                {editingId ? 'Editar Playbook' : 'Criar Playbook de Auditoria'}
              </h2>
              <button
                type="button"
                disabled={isSaving}
                onClick={closeEditor}
                aria-label="Fechar editor"
                className="cursor-pointer rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="playbook-name"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                    >
                      Nome do Playbook
                    </label>
                    <input
                      id="playbook-name"
                      type="text"
                      required
                      maxLength={120}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex: SPIN Selling — Discovery Enterprise"
                      className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="playbook-methodology"
                      className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                    >
                      Metodologia
                    </label>
                    <select
                      id="playbook-methodology"
                      value={methodology}
                      onChange={(e) =>
                        setMethodology(e.target.value as PlaybookMethodology)
                      }
                      className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                    >
                      <option value="SPIN">SPIN</option>
                      <option value="BANT">BANT</option>
                      <option value="MEDDIC">MEDDIC</option>
                      <option value="GPCT">GPCT</option>
                      <option value="CUSTOM">CUSTOM</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="playbook-description"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Descrição (opcional)
                  </label>
                  <input
                    id="playbook-description"
                    type="text"
                    maxLength={500}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Quando sua equipe deve aplicar este playbook..."
                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-950 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800">
                  <input
                    type="checkbox"
                    checked={isDefault}
                    onChange={(e) => setIsDefault(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>
                    Definir como <strong>playbook padrão</strong> pré-selecionado
                    no envio de novos vídeos
                  </span>
                </label>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Critérios de Auditoria ({criteria.length}/20)
                    </span>
                    <button
                      type="button"
                      disabled={criteria.length >= 20}
                      onClick={handleAddCriterion}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Adicionar critério
                    </button>
                  </div>

                  <div className="space-y-3">
                    {criteria.map((criterion, idx) => (
                      <div
                        key={criterion.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-mono text-[11px] font-semibold text-slate-500">
                            Critério #{idx + 1}
                          </span>
                          <div className="flex items-center gap-2">
                            <label className="flex items-center gap-1.5 text-xs text-slate-600">
                              Peso:
                              <select
                                aria-label={`Peso do critério ${idx + 1}`}
                                value={criterion.weight}
                                onChange={(e) =>
                                  handleCriterionChange(
                                    idx,
                                    'weight',
                                    Number(e.target.value),
                                  )
                                }
                                className="rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono text-xs font-semibold text-slate-800"
                              >
                                {[1, 2, 3, 4, 5].map((w) => (
                                  <option key={w} value={w}>
                                    {w}
                                  </option>
                                ))}
                              </select>
                            </label>
                            {criteria.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveCriterion(idx)}
                                aria-label={`Remover critério ${idx + 1}`}
                                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="mt-2.5 space-y-2">
                          <input
                            type="text"
                            required
                            maxLength={120}
                            value={criterion.title}
                            onChange={(e) =>
                              handleCriterionChange(idx, 'title', e.target.value)
                            }
                            placeholder="Título do critério (ex: Orçamento validado)"
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                          />
                          <input
                            type="text"
                            required
                            maxLength={400}
                            value={criterion.question}
                            onChange={(e) =>
                              handleCriterionChange(
                                idx,
                                'question',
                                e.target.value,
                              )
                            }
                            placeholder="Pergunta de auditoria para a IA (ex: O vendedor confirmou a faixa de investimento?)"
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                  >
                    {formError}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={closeEditor}
                  className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {isSaving
                    ? 'Salvando...'
                    : editingId
                      ? 'Salvar alterações'
                      : 'Criar Playbook'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de confirmação de exclusão */}
      {deletingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-playbook-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h2
              id="delete-playbook-title"
              className="text-base font-semibold text-slate-950"
            >
              Excluir playbook &ldquo;{deletingTarget.name}&rdquo;?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Reuniões já analisadas mantêm seu scorecard histórico, mas este
              playbook não aparecerá mais para novos envios.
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
  );
}
