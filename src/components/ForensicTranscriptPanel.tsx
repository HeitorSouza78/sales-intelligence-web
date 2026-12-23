import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  History,
  Loader2,
  MessageSquareText,
  Play,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import type { TranscriptSegment } from '../hooks/useMeetingSocket';
import {
  type LegalArea,
  type SpeakerLabelsMap,
  updateTranscriptSegment,
} from '../services/api';
import {
  EVIDENTIARY_WEIGHT_META,
  formatSpeakerDisplay,
  getSpeakerRoleMeta,
} from '../utils/speakerRoles';
import { StatusBadge, useToast } from './ui';

interface ForensicTranscriptPanelProps {
  meetingId: string;
  segments: TranscriptSegment[];
  speakerLabels: SpeakerLabelsMap | null;
  caseArea?: LegalArea | string | null;
  currentTime: number;
  highlightedSegmentId?: string | null;
  transcriptEditsCount: number;
  humanReviewedSegmentsCount: number;
  onSeek: (seconds: number) => void;
  onSegmentUpdated: (payload: {
    segment: TranscriptSegment;
    transcriptEditsCount: number;
    humanReviewedSegmentsCount: number;
  }) => void;
}

type SegmentFilterMode = 'ALL' | 'REVIEWED' | 'EDITED';

function formatMmSs(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function renderHighlightedText(text: string, query: string) {
  const trimmed = query.trim();
  if (!trimmed) return text;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, idx) =>
    part.toLowerCase() === trimmed.toLowerCase() ? (
      <mark
        key={idx}
        className="rounded bg-amber-200/80 px-0.5 font-medium text-slate-950"
      >
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export function ForensicTranscriptPanel({
  meetingId,
  segments,
  speakerLabels,
  caseArea,
  currentTime,
  highlightedSegmentId,
  transcriptEditsCount,
  humanReviewedSegmentsCount,
  onSeek,
  onSegmentUpdated,
}: ForensicTranscriptPanelProps) {
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpeaker, setSelectedSpeaker] = useState<string>('ALL');
  const [filterMode, setFilterMode] = useState<SegmentFilterMode>('ALL');

  const [editingSegmentId, setEditingSegmentId] = useState<string | null>(null);
  const [editDraftText, setEditDraftText] = useState('');
  const [busySegmentId, setBusySegmentId] = useState<string | null>(null);
  const [openOriginalId, setOpenOriginalId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const segmentRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (!editingSegmentId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setEditingSegmentId(null);
        setEditDraftText('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingSegmentId]);

  useEffect(() => {
    if (!highlightedSegmentId) return;
    const node = segmentRefs.current[highlightedSegmentId];
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedSegmentId, segments.length]);

  const uniqueSpeakers = useMemo(() => {
    const keys: string[] = [];
    for (const seg of segments) {
      const k = seg.speaker?.trim() || 'Speaker 0';
      if (!keys.includes(k)) keys.push(k);
    }
    return keys;
  }, [segments]);

  const filteredSegments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return segments.filter((seg) => {
      const speakerKey = seg.speaker?.trim() || 'Speaker 0';
      if (selectedSpeaker !== 'ALL' && speakerKey !== selectedSpeaker) {
        return false;
      }
      if (filterMode === 'REVIEWED' && !seg.humanReviewed) {
        return false;
      }
      if (
        filterMode === 'EDITED' &&
        !(seg.originalText && seg.originalText !== seg.text)
      ) {
        return false;
      }
      if (!q) return true;
      const displaySpeaker = formatSpeakerDisplay(
        speakerKey,
        speakerLabels?.[speakerKey],
        caseArea,
      ).toLowerCase();
      return (
        seg.text.toLowerCase().includes(q) ||
        speakerKey.toLowerCase().includes(q) ||
        displaySpeaker.includes(q)
      );
    });
  }, [
    segments,
    searchQuery,
    selectedSpeaker,
    filterMode,
    speakerLabels,
    caseArea,
  ]);

  const startEdit = (seg: TranscriptSegment, segId: string) => {
    setActionError(null);
    setEditingSegmentId(segId);
    setEditDraftText(seg.text);
  };

  const handleSaveEdit = async (segId: string, markReviewed: boolean) => {
    if (!editDraftText.trim()) return;
    setBusySegmentId(segId);
    setActionError(null);
    try {
      const res = await updateTranscriptSegment(meetingId, segId, {
        text: editDraftText.trim(),
        markReviewed,
      });
      showToast(
        markReviewed
          ? 'Edição salva e segmento marcado como Conferido.'
          : 'Edição salva (texto original preservado).',
        'success',
      );
      onSegmentUpdated({
        segment: res.segment,
        transcriptEditsCount: res.transcriptEditsCount,
        humanReviewedSegmentsCount: res.humanReviewedSegmentsCount,
      });
      setEditingSegmentId(null);
      setEditDraftText('');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Erro ao salvar edição.',
      );
    } finally {
      setBusySegmentId(null);
    }
  };

  const handleRestoreOriginal = async (segId: string) => {
    setBusySegmentId(segId);
    setActionError(null);
    try {
      const res = await updateTranscriptSegment(meetingId, segId, {
        restoreOriginal: true,
      });
      onSegmentUpdated({
        segment: res.segment,
        transcriptEditsCount: res.transcriptEditsCount,
        humanReviewedSegmentsCount: res.humanReviewedSegmentsCount,
      });
      setOpenOriginalId(null);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Erro ao restaurar transcrição original.',
      );
    } finally {
      setBusySegmentId(null);
    }
  };

  const handleToggleReviewed = async (
    segId: string,
    nextReviewed: boolean,
  ) => {
    setBusySegmentId(segId);
    setActionError(null);
    try {
      const res = await updateTranscriptSegment(meetingId, segId, {
        markReviewed: nextReviewed,
      });
      onSegmentUpdated({
        segment: res.segment,
        transcriptEditsCount: res.transcriptEditsCount,
        humanReviewedSegmentsCount: res.humanReviewedSegmentsCount,
      });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Erro ao registrar conferência.',
      );
    } finally {
      setBusySegmentId(null);
    }
  };

  return (
    <section
      aria-label="Transcrição Interativa Jurídica"
      className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-xs"
    >
      <div className="flex flex-col gap-3 border-b border-[#EFEAE0] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <MessageSquareText
              className="h-5 w-5 text-[#6B1D33]"
              aria-hidden="true"
            />
            <h2 className="font-editorial text-lg font-semibold text-[#1F191C]">
              Transcrição Sincronizada &amp; Conferência Humana
            </h2>
          </div>
          <p className="mt-1 font-mono text-[11.5px] text-[#786B70]">
            {humanReviewedSegmentsCount} trecho(s) conferido(s) ·{' '}
            {transcriptEditsCount} editado(s) manualmente · {segments.length}{' '}
            segmentos
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8B7E83]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Buscar na transcrição"
            placeholder="Buscar palavra-chave na transcrição..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="oitiva-focus w-full rounded-xl border border-[#DDD5C7] bg-[#FAF8F4] py-2 pr-3 pl-8 text-xs text-[#1F191C] placeholder:text-[#8B7E83] focus:bg-white"
          />
        </div>
      </div>

      {/* Chips de filtro por depoente e estado de revisão */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setSelectedSpeaker('ALL')}
          className={`oitiva-focus cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
            selectedSpeaker === 'ALL'
              ? 'bg-[#2B0F18] text-[#EAD09B]'
              : 'border border-[#E5DEC9] bg-white text-[#5A4D52] hover:bg-[#FAF8F4]'
          }`}
        >
          Todos ({segments.length})
        </button>

        {uniqueSpeakers.map((spk) => {
          const display = formatSpeakerDisplay(
            spk,
            speakerLabels?.[spk],
            caseArea,
          );
          const active = selectedSpeaker === spk;
          return (
            <button
              key={spk}
              type="button"
              onClick={() => setSelectedSpeaker(spk)}
              className={`oitiva-focus cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                active
                  ? 'bg-[#6B1D33] text-white'
                  : 'border border-[#E5DEC9] bg-white text-[#3F3539] hover:bg-[#FAF8F4]'
              }`}
            >
              {display}
            </button>
          );
        })}

        <span className="mx-1 h-4 w-px bg-[#E5DEC9]" aria-hidden="true" />

        {(
          [
            { key: 'ALL', label: 'Todos os status' },
            { key: 'REVIEWED', label: 'Somente Conferidas' },
            { key: 'EDITED', label: 'Somente Editadas' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilterMode(item.key)}
            className={`oitiva-focus cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              filterMode === item.key
                ? 'bg-[#0F6B4A] text-white'
                : 'border border-[#E5DEC9] bg-[#FAF8F4] text-[#5A4D52] hover:bg-[#F3EFE6]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {actionError && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800"
        >
          {actionError}
        </div>
      )}

      {filteredSegments.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-[#D9CFC0] bg-[#FAF8F4] py-8 text-center text-xs text-[#5A4D52]">
          Nenhum trecho encontrado com os filtros aplicados.
        </p>
      ) : (
        <div className="mt-4 max-h-[560px] space-y-2.5 overflow-y-auto pr-1">
          {filteredSegments.map((seg, idx) => {
            const segId =
              seg.id || seg.segmentId || `S${String(idx + 1).padStart(3, '0')}`;
            const speakerKey = seg.speaker?.trim() || 'Speaker 0';
            const label = speakerLabels?.[speakerKey];
            const roleMeta = getSpeakerRoleMeta(label?.role);
            const displaySpeaker = formatSpeakerDisplay(
              speakerKey,
              label,
              caseArea,
            );
            const isEdited = Boolean(
              seg.originalText && seg.originalText !== seg.text,
            );
            const isActive =
              currentTime >= seg.startSeconds &&
              currentTime <= seg.endSeconds + 0.5;
            const isEditing = editingSegmentId === segId;
            const isBusy = busySegmentId === segId;
            const showWeightBadge =
              label?.evidentiaryWeight === 'CONFESSION_CAPABLE' ||
              label?.evidentiaryWeight === 'REDUCED';

            const isHighlighted =
              Boolean(highlightedSegmentId) && highlightedSegmentId === segId;

            return (
              <div
                key={segId}
                ref={(el) => {
                  segmentRefs.current[segId] = el;
                }}
                data-segment-id={segId}
                className={`relative rounded-xl border p-4 transition-all duration-200 ${
                  isHighlighted
                    ? 'border-[#B5893D] border-l-4 border-l-[#6B1D33] bg-[#FBF5E6]/85 ring-2 ring-[#B5893D]/40'
                    : isActive
                      ? 'border-[#B5893D]/80 border-l-4 border-l-[#B5893D] bg-[#FBF5E6]/60 ring-1 ring-[#B5893D]/30'
                      : seg.humanReviewed
                        ? 'border-[#0F6B4A]/30 border-l-4 border-l-[#0F6B4A] bg-[#ECFDF5]/35'
                        : 'border-[#E5DEC9] bg-white hover:border-[#D4C8B6]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSeek(seg.startSeconds)}
                      title={`Saltar para ${formatMmSs(seg.startSeconds)} (inicia 2s antes)`}
                      className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#FBF6EB] px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#6B1D33] ring-1 ring-inset ring-[#DFC99B] transition hover:bg-[#F4EAD2]"
                    >
                      <Play
                        className="h-2.5 w-2.5 fill-current"
                        aria-hidden="true"
                      />
                      {formatMmSs(seg.startSeconds)}
                    </button>

                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                        roleMeta?.chipClass ??
                        'bg-[#F7F4EE] text-[#3F3539] ring-[#E5DEC9]'
                      }`}
                    >
                      {displaySpeaker}
                    </span>

                    {showWeightBadge && label && (
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset ${
                          EVIDENTIARY_WEIGHT_META[label.evidentiaryWeight]
                            .badgeClass
                        }`}
                      >
                        {EVIDENTIARY_WEIGHT_META[label.evidentiaryWeight].label}
                      </span>
                    )}

                    {isEdited && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] px-2 py-0.5 text-[10.5px] font-semibold text-[#92400E] ring-1 ring-inset ring-[#B5893D]/40">
                        Editado
                      </span>
                    )}

                    {!seg.humanReviewed && (
                      <StatusBadge
                        status="awaiting_review"
                        label="Ancorada no áudio — conferir"
                      />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isEdited && (
                      <button
                        type="button"
                        onClick={() =>
                          setOpenOriginalId((prev) =>
                            prev === segId ? null : segId,
                          )
                        }
                        className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E5DEC9] bg-white px-2 py-1 text-[11px] font-medium text-[#5A4D52] hover:bg-[#FAF8F4]"
                      >
                        <History className="h-3 w-3" aria-hidden="true" />
                        Ver original
                      </button>
                    )}

                    {!isEditing && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => startEdit(seg, segId)}
                        className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E5DEC9] bg-white px-2 py-1 text-[11px] font-medium text-[#3F3539] hover:bg-[#FAF8F4] disabled:opacity-50"
                      >
                        <Edit3 className="h-3 w-3" aria-hidden="true" />
                        Editar
                      </button>
                    )}

                    {seg.humanReviewed ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleReviewed(segId, false)}
                        title="Clique para desfazer conferência"
                        className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-semibold text-[#0F6B4A] ring-1 ring-inset ring-[#0F6B4A]/30 transition hover:bg-[#D1FAE5] disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Conferida · {seg.reviewedByName || 'Usuário'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleReviewed(segId, true)}
                        className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E5DEC9] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3F3539] transition hover:border-[#0F6B4A]/40 hover:bg-[#ECFDF5] hover:text-[#0F6B4A] disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2
                            className="h-3 w-3 animate-spin motion-reduce:animate-none"
                            aria-hidden="true"
                          />
                        ) : (
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        )}
                        Marcar como conferida
                      </button>
                    )}
                  </div>
                </div>

                {isEditing ? (
                  <div className="mt-2.5 space-y-2">
                    <textarea
                      rows={3}
                      aria-label={`Editar fala ${segId}`}
                      value={editDraftText}
                      onChange={(e) => setEditDraftText(e.target.value)}
                      className="oitiva-focus w-full rounded-xl border border-[#B5893D] bg-white p-3 text-sm leading-relaxed text-[#1F191C]"
                    />
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setEditingSegmentId(null);
                          setEditDraftText('');
                        }}
                        className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E5DEC9] bg-white px-3 py-1.5 text-xs font-semibold text-[#5A4D52] hover:bg-[#FAF8F4]"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || !editDraftText.trim()}
                        onClick={() => void handleSaveEdit(segId, false)}
                        className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#6B1D33] bg-white px-3 py-1.5 text-xs font-semibold text-[#6B1D33] hover:bg-[#FBF6EB] disabled:opacity-50"
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || !editDraftText.trim()}
                        onClick={() => void handleSaveEdit(segId, true)}
                        className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0F6B4A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B5339] disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Salvar e marcar conferida
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2.5 text-[14.5px] leading-relaxed text-[#1F191C]">
                    {renderHighlightedText(seg.text, searchQuery)}
                  </p>
                )}

                {openOriginalId === segId && seg.originalText && (
                  <div className="mt-2.5 rounded-lg border border-[#DFC99B] bg-[#FFFBEB]/80 p-3 text-xs text-[#7C5818]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">
                        Transcrição bruta original da IA (preservada para
                        auditoria):
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRestoreOriginal(segId)}
                        className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#DFC99B] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6B1D33] hover:bg-[#FBF6EB] disabled:opacity-50"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        Restaurar original
                      </button>
                    </div>
                    <p className="mt-1.5 italic leading-relaxed text-[#3F3539]">
                      &ldquo;{seg.originalText}&rdquo;
                    </p>
                    {seg.editedByName && (
                      <p className="mt-1 font-mono text-[10.5px] text-[#92400E]">
                        Editado por {seg.editedByName}
                        {seg.editedAt
                          ? ` em ${new Date(seg.editedAt).toLocaleString('pt-BR')}`
                          : ''}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
