import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CreditCard,
  FileAudio,
  Loader2,
  Lock,
  Mic,
  Plus,
  Scale,
  Search,
  ShieldCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  fetchCases,
  fetchMeetings,
  type LegalCaseListItem,
  type MeetingListItem,
} from '../../services/api';
import { fadeInVariants, scaleSoftVariants } from './motion';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  isManager: boolean;
}

type CommandSection = 'Processos' | 'Audiências' | 'Navegação & Ações Rápidas';

interface CommandItem {
  id: string;
  section: CommandSection;
  title: string;
  subtitle?: string;
  badge?: string;
  icon: typeof Scale;
  onSelect: () => void;
}

const SECTIONS_ORDER: CommandSection[] = [
  'Processos',
  'Audiências',
  'Navegação & Ações Rápidas',
];

export function CommandPalette({
  open,
  onClose,
  isManager,
}: CommandPaletteProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [cases, setCases] = useState<LegalCaseListItem[]>([]);
  const [meetings, setMeetings] = useState<MeetingListItem[]>([]);
  const [isFetchingData, setIsFetchingData] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  // Debounce de 200ms para filtragem fluida sem re-renders excessivos
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [query]);

  // Carrega dados reais autorizados pelo backend ao abrir (respeitando ACL de Segredo de Justiça)
  useEffect(() => {
    if (!open) return;
    let active = true;
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);

    Promise.resolve()
      .then(() => {
        if (active) setIsFetchingData(true);
        return Promise.all([
          fetchCases().catch(() => [] as LegalCaseListItem[]),
          fetchMeetings({ limit: 25 })
            .then((res) => res.items)
            .catch(() => [] as MeetingListItem[]),
        ]);
      })
      .then(([caseList, meetingList]) => {
        if (!active) return;
        setCases(caseList);
        setMeetings(meetingList);
      })
      .finally(() => {
        if (active) setIsFetchingData(false);
      });

    return () => {
      active = false;
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = debouncedQuery.trim().toLowerCase();

    const quickActions: CommandItem[] = [
      {
        id: 'action-cases',
        section: 'Navegação & Ações Rápidas',
        title: 'Processos & Dossiês',
        subtitle: 'Abrir visão geral dos processos do escritório',
        icon: Scale,
        onSelect: () => {
          onClose();
          navigate('/cases');
        },
      },
      {
        id: 'action-new-case',
        section: 'Navegação & Ações Rápidas',
        title: 'Novo Processo',
        subtitle: 'Cadastrar novo dossiê trabalhista ou cível',
        icon: Plus,
        onSelect: () => {
          onClose();
          navigate('/cases?new=1');
        },
      },
      {
        id: 'action-meetings',
        section: 'Navegação & Ações Rápidas',
        title: 'Todas as Audiências',
        subtitle: 'Central de gravações, transcrições e vínculo a processos',
        icon: Video,
        onSelect: () => {
          onClose();
          navigate('/meetings');
        },
      },
      {
        id: 'action-share-audio',
        section: 'Navegação & Ações Rápidas',
        title: 'Upload Rápido de Áudio',
        subtitle: 'Enviar áudio oficial (PJe Mídias, Teams ou entrevista)',
        icon: Mic,
        onSelect: () => {
          onClose();
          navigate('/share-audio');
        },
      },
      ...(isManager
        ? [
            {
              id: 'action-team',
              section: 'Navegação & Ações Rápidas' as const,
              title: 'Equipe do Escritório',
              subtitle: 'Gerenciar sócios, advogados, estagiários e convites',
              icon: Users,
              onSelect: () => {
                onClose();
                navigate('/team');
              },
            },
            {
              id: 'action-billing',
              section: 'Navegação & Ações Rápidas' as const,
              title: 'Plano & Créditos',
              subtitle: 'Franquia mensal, pacotes avulsos e governança LGPD',
              icon: CreditCard,
              onSelect: () => {
                onClose();
                navigate('/billing');
              },
            },
          ]
        : []),
      {
        id: 'action-security',
        section: 'Navegação & Ações Rápidas',
        title: 'Segurança & Sigilo',
        subtitle: 'Art. 189 CPC, LGPD, biometria de voz e retenção por camada',
        icon: ShieldCheck,
        onSelect: () => {
          onClose();
          navigate('/seguranca');
        },
      },
    ];

    const matchingCases: CommandItem[] = cases
      .filter((c) => {
        if (!q) return true;
        return (
          c.title.toLowerCase().includes(q) ||
          (c.cnjNumber ?? '').toLowerCase().includes(q) ||
          (c.clientPartyName ?? '').toLowerCase().includes(q) ||
          (c.opposingPartyName ?? '').toLowerCase().includes(q)
        );
      })
      .slice(0, 5)
      .map((c) => ({
        id: `case-${c.id}`,
        section: 'Processos',
        title: c.title,
        subtitle: c.cnjNumber
          ? `CNJ ${c.cnjNumber}`
          : `${c.area} · ${c.court}`,
        badge: c.isSecretJustice ? 'Segredo de Justiça' : undefined,
        icon: c.isSecretJustice ? Lock : Scale,
        onSelect: () => {
          onClose();
          navigate(`/cases/${c.id}`);
        },
      }));

    const matchingMeetings: CommandItem[] = meetings
      .filter((m) => {
        if (!q) return false; // Sem busca digitada, mostra processos + ações; ao digitar, inclui audiências
        return (
          m.title.toLowerCase().includes(q) ||
          (m.hearingLabel ?? '').toLowerCase().includes(q)
        );
      })
      .slice(0, 5)
      .map((m) => ({
        id: `meeting-${m.id}`,
        section: 'Audiências',
        title: m.hearingLabel?.trim() || m.title,
        subtitle: m.hearingLabel ? m.title : undefined,
        badge:
          m.status === 'COMPLETED'
            ? 'Transcrita'
            : m.status === 'FAILED'
              ? 'Falhou'
              : 'Em processamento',
        icon: m.mediaType === 'AUDIO' ? FileAudio : Video,
        onSelect: () => {
          onClose();
          navigate(`/meetings/${m.id}`);
        },
      }));

    // Mesmo sem busca, exibe até 3 audiências recentes para acesso rápido
    const recentMeetingsFallback: CommandItem[] =
      !q && meetings.length > 0
        ? meetings.slice(0, 3).map((m) => ({
            id: `meeting-${m.id}`,
            section: 'Audiências',
            title: m.hearingLabel?.trim() || m.title,
            subtitle: m.hearingLabel ? m.title : undefined,
            badge:
              m.status === 'COMPLETED'
                ? 'Transcrita'
                : m.status === 'FAILED'
                  ? 'Falhou'
                  : 'Em processamento',
            icon: m.mediaType === 'AUDIO' ? FileAudio : Video,
            onSelect: () => {
              onClose();
              navigate(`/meetings/${m.id}`);
            },
          }))
        : matchingMeetings;

    const matchingActions = quickActions.filter((action) => {
      if (!q) return true;
      return (
        action.title.toLowerCase().includes(q) ||
        (action.subtitle ?? '').toLowerCase().includes(q)
      );
    });

    return [...matchingCases, ...recentMeetingsFallback, ...matchingActions];
  }, [cases, debouncedQuery, isManager, meetings, navigate, onClose]);

  const safeActiveIndex =
    items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;

  useEffect(() => {
    const el = itemRefs.current[safeActiveIndex];
    el?.scrollIntoView({ block: 'nearest' });
  }, [safeActiveIndex]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setQuery('');
        setDebouncedQuery('');
        setActiveIndex(0);
        onClose();
        return;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveIndex((prev) =>
          items.length === 0 ? 0 : (prev + 1) % items.length,
        );
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveIndex((prev) =>
          items.length === 0 ? 0 : (prev - 1 + items.length) % items.length,
        );
        return;
      }
      if (event.key === 'Enter' && items[safeActiveIndex]) {
        event.preventDefault();
        items[safeActiveIndex].onSelect();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [items, onClose, open, safeActiveIndex]);

  const handleClose = () => {
    setQuery('');
    setDebouncedQuery('');
    setActiveIndex(0);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Central de Comandos da Oitiva"
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[10vh] sm:pt-[12vh]"
        >
          <motion.div
            variants={fadeInVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={handleClose}
            className="fixed inset-0 bg-[#1B090F]/60 backdrop-blur-sm"
          />

          <motion.div
            variants={scaleSoftVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-[#E5DDD0] bg-white shadow-[var(--shadow-oitiva-modal)]"
          >
            {/* Input de Busca */}
            <div className="flex items-center gap-3 border-b border-[#E5DDD0] px-4 py-3.5">
              {isFetchingData ? (
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin text-[#B5893D]"
                  aria-hidden="true"
                />
              ) : (
                <Search
                  className="h-4 w-4 shrink-0 text-[#6B1D33]"
                  aria-hidden="true"
                />
              )}
              <input
                ref={inputRef}
                id="oitiva-command-input"
                name="commandQuery"
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder="Buscar processo (CNJ, título), audiência ou página..."
                className="w-full bg-transparent text-sm text-[#1F191C] placeholder:text-[#8D8186] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleClose}
                aria-label="Fechar central de comandos"
                className="oitiva-focus cursor-pointer rounded-lg p-1 text-[#8D8186] transition hover:bg-[#F7F4EE] hover:text-[#1F191C]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Lista de Resultados Agrupados */}
            <div className="max-h-[58vh] overflow-y-auto p-2">
              {items.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-[#5A4D52]">
                  Nenhum processo, audiência ou página encontrada para &ldquo;
                  {query}&rdquo;.
                </div>
              ) : (
                SECTIONS_ORDER.map((section) => {
                  const sectionItems = items
                    .map((item, idx) => ({ item, idx }))
                    .filter(({ item }) => item.section === section);
                  if (sectionItems.length === 0) return null;

                  return (
                    <div key={section} className="mb-2 last:mb-0">
                      <p className="px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#8D8186]">
                        {section}
                      </p>
                      <ul className="space-y-0.5">
                        {sectionItems.map(({ item, idx }) => {
                          const Icon = item.icon;
                          const isActive = idx === safeActiveIndex;
                          return (
                            <li key={item.id}>
                              <button
                                ref={(el) => {
                                  itemRefs.current[idx] = el;
                                }}
                                type="button"
                                onMouseEnter={() => setActiveIndex(idx)}
                                onClick={item.onSelect}
                                className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                                  isActive
                                    ? 'bg-[#F7F4EE] text-[#6B1D33] ring-1 ring-inset ring-[#B5893D]/45'
                                    : 'text-[#1F191C] hover:bg-[#FAF8F4]'
                                }`}
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <span
                                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                                      isActive
                                        ? 'bg-[#6B1D33] text-[#F5E7C8]'
                                        : 'bg-[#F7F4EE] text-[#6B1D33]'
                                    }`}
                                  >
                                    <Icon
                                      className="h-4 w-4"
                                      aria-hidden="true"
                                    />
                                  </span>
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold">
                                      {item.title}
                                    </p>
                                    {item.subtitle && (
                                      <p className="truncate text-xs text-[#5A4D52]">
                                        {item.subtitle}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                {item.badge && (
                                  <span className="shrink-0 rounded-full bg-[#6B1D33]/10 px-2 py-0.5 text-[10.5px] font-semibold text-[#6B1D33]">
                                    {item.badge}
                                  </span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })
              )}
            </div>

            {/* Rodapé de Atalhos */}
            <div className="flex items-center justify-between border-t border-[#E5DDD0] bg-[#FAF8F4] px-4 py-2 text-[11px] text-[#5A4D52]">
              <div className="flex items-center gap-3">
                <span>
                  <kbd className="rounded border border-[#DDD5C7] bg-white px-1.5 py-0.5 font-mono text-[10px]">
                    ↑↓
                  </kbd>{' '}
                  navegar
                </span>
                <span>
                  <kbd className="rounded border border-[#DDD5C7] bg-white px-1.5 py-0.5 font-mono text-[10px]">
                    Enter
                  </kbd>{' '}
                  abrir
                </span>
              </div>
              <span>
                <kbd className="rounded border border-[#DDD5C7] bg-white px-1.5 py-0.5 font-mono text-[10px]">
                  Esc
                </kbd>{' '}
                fechar
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
