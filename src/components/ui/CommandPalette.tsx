import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CreditCard,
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
import { fetchCases, type LegalCaseListItem } from '../../services/api';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  isManager: boolean;
}

interface CommandItem {
  id: string;
  section: 'Processos' | 'Ações Rápidas';
  title: string;
  subtitle?: string;
  badge?: string;
  icon: typeof Scale;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
  isManager,
}: CommandPaletteProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [cases, setCases] = useState<LegalCaseListItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);

    fetchCases()
      .then((list) => {
        if (active) setCases(list);
      })
      .catch(() => undefined);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();

    const quickActions: CommandItem[] = [
      {
        id: 'action-new-case',
        section: 'Ações Rápidas',
        title: 'Novo Processo',
        subtitle: 'Abrir dossiê em Processos & Dossiês',
        icon: Plus,
        onSelect: () => {
          onClose();
          navigate('/cases?new=1');
        },
      },
      {
        id: 'action-share-audio',
        section: 'Ações Rápidas',
        title: 'Enviar Áudio Rápido',
        subtitle: 'Upload ágil de gravação em áudio (.mp3, .m4a, .ogg, .wav)',
        icon: Mic,
        onSelect: () => {
          onClose();
          navigate('/share-audio');
        },
      },
      {
        id: 'action-meetings',
        section: 'Ações Rápidas',
        title: 'Todas as Audiências',
        subtitle: 'Central de gravações, transcrições e vínculo a processos',
        icon: Video,
        onSelect: () => {
          onClose();
          navigate('/meetings');
        },
      },
      ...(isManager
        ? [
            {
              id: 'action-team',
              section: 'Ações Rápidas' as const,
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
              section: 'Ações Rápidas' as const,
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
        section: 'Ações Rápidas',
        title: 'Política de Segurança & Sigilo',
        subtitle: 'Art. 189 CPC, LGPD, OAB e Retenção Efêmera',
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
      .slice(0, 6)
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

    const matchingActions = quickActions.filter((action) => {
      if (!q) return true;
      return (
        action.title.toLowerCase().includes(q) ||
        (action.subtitle ?? '').toLowerCase().includes(q)
      );
    });

    return [...matchingCases, ...matchingActions];
  }, [cases, isManager, navigate, onClose, query]);

  const safeActiveIndex =
    items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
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
    setActiveIndex(0);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Paleta de Comandos da Oitiva"
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={handleClose}
            className="fixed inset-0 bg-[#1B090F]/55 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-[#E5DEC9] bg-white shadow-2xl"
          >
            {/* Input de Busca */}
            <div className="flex items-center gap-3 border-b border-[#E5DEC9] px-4 py-3.5">
              <Search
                className="h-4 w-4 shrink-0 text-[#6B1D33]"
                aria-hidden="true"
              />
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
                placeholder="Buscar processo (CNJ, título, parte) ou ação rápida..."
                className="w-full bg-transparent text-sm text-[#1F191C] placeholder:text-[#8D8186] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleClose}
                aria-label="Fechar busca rápida"
                className="oitiva-focus cursor-pointer rounded-lg p-1 text-[#8D8186] transition hover:bg-[#F7F4EE] hover:text-[#1F191C]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Lista de Resultados */}
            <div className="max-h-[55vh] overflow-y-auto p-2">
              {items.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-[#5A4D52]">
                  Nenhum processo ou ação encontrada para &ldquo;{query}&rdquo;.
                </div>
              ) : (
                (['Processos', 'Ações Rápidas'] as const).map((section) => {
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
                                type="button"
                                onMouseEnter={() => setActiveIndex(idx)}
                                onClick={item.onSelect}
                                className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                                  isActive
                                    ? 'bg-[#F7F4EE] text-[#6B1D33] ring-1 ring-inset ring-[#B5893D]/40'
                                    : 'text-[#1F191C] hover:bg-[#FAF8F4]'
                                }`}
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <span
                                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                                      isActive
                                        ? 'bg-[#6B1D33] text-[#F5E7C8]'
                                        : 'bg-[#F7F4EE] text-[#6B1D33]'
                                    }`}
                                  >
                                    <Icon className="h-4 w-4" aria-hidden="true" />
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
            <div className="flex items-center justify-between border-t border-[#E5DEC9] bg-[#FAF8F4] px-4 py-2 text-[11px] text-[#5A4D52]">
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
