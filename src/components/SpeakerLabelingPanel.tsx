import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Save,
  Users,
  Volume2,
} from 'lucide-react';
import {
  type LegalArea,
  type SpeakerLabelsMap,
  type SpeakerLegalRole,
  type SpeakerSample,
  updateMeetingSpeakers,
} from '../services/api';
import {
  EVIDENTIARY_WEIGHT_META,
  getEvidentiaryWeightForRole,
  SPEAKER_ROLE_OPTIONS,
} from '../utils/speakerRoles';
import { StatusBadge } from './ui';

interface SpeakerDraft {
  role: SpeakerLegalRole | '';
  name: string;
  notes: string;
}

interface SpeakerLabelingPanelProps {
  meetingId: string;
  speakerSamples: SpeakerSample[];
  caseArea?: LegalArea | string | null;
  mediaPurgedAt?: string | null;
  hasMediaUrl: boolean;
  activeSampleSpeakerKey: string | null;
  onPlaySample: (
    speakerKey: string,
    startSeconds: number,
    endSeconds: number,
  ) => void;
  onStopSample: () => void;
  onSaved: (result: {
    speakerLabels: SpeakerLabelsMap | null;
    speakerSamples: SpeakerSample[];
  }) => void;
}

function formatDurationMmSs(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function buildInitialDrafts(
  samples: SpeakerSample[],
): Record<string, SpeakerDraft> {
  const map: Record<string, SpeakerDraft> = {};
  for (const sample of samples) {
    map[sample.speakerKey] = {
      role: sample.label?.role ?? '',
      name: sample.label?.name ?? '',
      notes: sample.label?.notes ?? '',
    };
  }
  return map;
}

export function SpeakerLabelingPanel({
  meetingId,
  speakerSamples,
  caseArea,
  mediaPurgedAt,
  hasMediaUrl,
  activeSampleSpeakerKey,
  onPlaySample,
  onStopSample,
  onSaved,
}: SpeakerLabelingPanelProps) {
  const [drafts, setDrafts] = useState<Record<string, SpeakerDraft>>(() =>
    buildInitialDrafts(speakerSamples),
  );
  const [useFallbackMap, setUseFallbackMap] = useState<Record<string, boolean>>(
    {},
  );
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const totalSpeakers = speakerSamples.length;
  const initiallyAllLabeled =
    totalSpeakers > 0 &&
    speakerSamples.every((s) => Boolean(s.label?.role));
  const [isCollapsed, setIsCollapsed] = useState(initiallyAllLabeled);

  if (speakerSamples.length === 0) {
    return null;
  }

  const identifiedCount = speakerSamples.filter((s) =>
    Boolean(drafts[s.speakerKey]?.role),
  ).length;
  const audioDisabled = Boolean(mediaPurgedAt) || !hasMediaUrl;
  const audioDisabledReason = mediaPurgedAt
    ? 'Mídia removida pela política de retenção efêmera do processo; rotule pelo texto da amostra.'
    : !hasMediaUrl
      ? 'Mídia indisponível para reprodução.'
      : undefined;

  const handleDraftChange = (
    speakerKey: string,
    patch: Partial<SpeakerDraft>,
  ) => {
    setFeedback(null);
    setError(null);
    setDrafts((prev) => ({
      ...prev,
      [speakerKey]: {
        role: prev[speakerKey]?.role ?? '',
        name: prev[speakerKey]?.name ?? '',
        notes: prev[speakerKey]?.notes ?? '',
        ...patch,
      },
    }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const payload: Record<
        string,
        { name?: string; role: SpeakerLegalRole; notes?: string }
      > = {};
      for (const sample of speakerSamples) {
        const draft = drafts[sample.speakerKey];
        if (!draft?.role) continue;
        payload[sample.speakerKey] = {
          role: draft.role,
          ...(draft.name.trim() ? { name: draft.name.trim() } : {}),
          ...(draft.notes.trim() ? { notes: draft.notes.trim() } : {}),
        };
      }

      const res = await updateMeetingSpeakers(meetingId, payload);
      setDrafts(buildInitialDrafts(res.speakerSamples));
      onSaved({
        speakerLabels: res.speakerLabels,
        speakerSamples: res.speakerSamples,
      });
      setFeedback(
        `Depoentes salvos (${res.speakerProgress.labeledSpeakers}/${res.speakerProgress.totalSpeakers} identificados) e aplicados à transcrição.`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao salvar identificação de depoentes.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section
      aria-label="Identificação Rápida de Depoentes"
      className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-xs"
    >
      <div className="flex flex-col gap-3 border-b border-[#EFEAE0] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Users className="h-5 w-5 text-[#6B1D33]" aria-hidden="true" />
            <h2 className="font-editorial text-lg font-semibold text-[#1F191C]">
              Identificação de Depoentes
            </h2>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ring-1 ring-inset ${
                identifiedCount === totalSpeakers
                  ? 'bg-[#ECFDF5] text-[#0F6B4A] ring-[#0F6B4A]/25'
                  : 'bg-[#FFFBEB] text-[#92400E] ring-[#B5893D]/40'
              }`}
            >
              {identifiedCount}/{totalSpeakers} identificados
            </span>
          </div>
          {!isCollapsed && (
            <p className="mt-1 text-xs text-[#5A4D52]">
              Ouça uma amostra de ~5s por voz e defina o papel jurídico. O peso
              probatório é calculado automaticamente no servidor.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsCollapsed((v) => !v)}
            aria-expanded={!isCollapsed}
            className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] px-3 py-2 text-xs font-semibold text-[#5A4D52] transition hover:border-[#B5893D] hover:text-[#1F191C]"
          >
            {isCollapsed ? (
              <>
                Expandir
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            ) : (
              <>
                Recolher
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            )}
          </button>

          {!isCollapsed && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleSave()}
              className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#6B1D33] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#521426] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {isSaving ? 'Salvando...' : 'Salvar Depoentes'}
            </button>
          )}
        </div>
      </div>

      {!isCollapsed && (
        <>

      {feedback && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          {feedback}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
        >
          {error}
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-3.5">
        {speakerSamples.map((sample) => {
          const draft = drafts[sample.speakerKey] ?? {
            role: '',
            name: '',
            notes: '',
          };
          const usingFallback =
            Boolean(useFallbackMap[sample.speakerKey]) &&
            Boolean(sample.fallbackSample);
          const snippetStart = usingFallback
            ? sample.fallbackSample!.startSeconds
            : sample.sampleStartSeconds;
          const snippetEnd = usingFallback
            ? sample.fallbackSample!.endSeconds
            : sample.sampleEndSeconds;
          const snippetText = usingFallback
            ? sample.fallbackSample!.text
            : sample.sampleText;
          const isPlaying = activeSampleSpeakerKey === sample.speakerKey;
          const weight = draft.role
            ? getEvidentiaryWeightForRole(draft.role)
            : null;
          const weightMeta = weight ? EVIDENTIARY_WEIGHT_META[weight] : null;

          return (
            <div
              key={sample.speakerKey}
              className={`rounded-xl border p-4 transition ${
                isPlaying
                  ? 'border-[#B5893D] bg-[#FBF5E6]/70 ring-1 ring-[#B5893D]/40'
                  : 'border-[#E5DEC9] bg-[#FAF8F4]/70'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-[#2B0F18] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#EAD09B]">
                    {sample.speakerKey}
                  </span>
                  <span className="font-mono text-[11px] text-[#786B70]">
                    {sample.segmentCount} falas ·{' '}
                    {formatDurationMmSs(sample.totalDurationSeconds)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={audioDisabled}
                    title={
                      audioDisabledReason ??
                      `Reproduzir amostra de ${formatDurationMmSs(snippetStart)} a ${formatDurationMmSs(snippetEnd)}`
                    }
                    onClick={() => {
                      if (isPlaying) {
                        onStopSample();
                      } else {
                        onPlaySample(
                          sample.speakerKey,
                          snippetStart,
                          snippetEnd,
                        );
                      }
                    }}
                    className={`oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      isPlaying
                        ? 'bg-[#6B1D33] text-white'
                        : 'bg-[#FBF6EB] text-[#6B1D33] ring-1 ring-inset ring-[#DFC99B] hover:bg-[#F4EAD2]'
                    }`}
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="h-3 w-3" aria-hidden="true" />
                        Tocando amostra...
                      </>
                    ) : (
                      <>
                        <Play
                          className="h-2.5 w-2.5 fill-current"
                          aria-hidden="true"
                        />
                        Ouvir 5s
                      </>
                    )}
                  </button>

                  {sample.fallbackSample && (
                    <button
                      type="button"
                      onClick={() =>
                        setUseFallbackMap((prev) => ({
                          ...prev,
                          [sample.speakerKey]: !prev[sample.speakerKey],
                        }))
                      }
                      title="Alternar para outro trecho deste falante"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-medium text-slate-600 transition hover:bg-slate-100"
                    >
                      <RefreshCw className="h-2.5 w-2.5" aria-hidden="true" />
                      Outro trecho
                    </button>
                  )}
                </div>
              </div>

              <p className="mt-2.5 line-clamp-2 rounded-lg border border-[#E5DEC9] bg-white px-3 py-2 text-xs italic leading-relaxed text-[#3F3539]">
                <Volume2
                  className="mr-1.5 inline h-3.5 w-3.5 text-[#8B7E83]"
                  aria-hidden="true"
                />
                &ldquo;{snippetText}&rdquo;
              </p>

              <div className="mt-3 grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                <div>
                  <label
                    htmlFor={`role-${sample.speakerKey}`}
                    className="mb-1 block text-[11px] font-semibold text-[#5A4D52]"
                  >
                    Papel Jurídico
                  </label>
                  <select
                    id={`role-${sample.speakerKey}`}
                    value={draft.role}
                    onChange={(e) =>
                      handleDraftChange(sample.speakerKey, {
                        role: e.target.value as SpeakerLegalRole | '',
                      })
                    }
                    className="oitiva-focus w-full rounded-xl border border-[#DDD5C7] bg-white px-2.5 py-2 text-xs font-medium text-[#1F191C]"
                  >
                    <option value="">Selecionar papel...</option>
                    {SPEAKER_ROLE_OPTIONS.map((opt) => (
                      <option key={opt.role} value={opt.role}>
                        {caseArea === 'CIVEL'
                          ? opt.labelCivel
                          : opt.labelTrabalhista}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`name-${sample.speakerKey}`}
                    className="mb-1 block text-[11px] font-semibold text-[#5A4D52]"
                  >
                    Nome do depoente (opcional)
                  </label>
                  <input
                    id={`name-${sample.speakerKey}`}
                    type="text"
                    placeholder="Ex: Dr. Carlos / João Silva"
                    value={draft.name}
                    onChange={(e) =>
                      handleDraftChange(sample.speakerKey, {
                        name: e.target.value,
                      })
                    }
                    className="oitiva-focus w-full rounded-xl border border-[#DDD5C7] bg-white px-2.5 py-2 text-xs text-[#1F191C] placeholder:text-[#8B7E83]"
                  />
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {sample.label?.role ? (
                    <StatusBadge
                      status="human_verified"
                      label="Rotulado por humano"
                    />
                  ) : (
                    <StatusBadge
                      status="awaiting_review"
                      label="Diarização automática — identificar"
                    />
                  )}
                  {weightMeta && (
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${weightMeta.badgeClass}`}
                    >
                      {weightMeta.label}
                    </span>
                  )}
                </div>
                <span className="font-mono text-[10.5px] text-[#786B70]">
                  Trecho {formatDurationMmSs(snippetStart)}–
                  {formatDurationMmSs(snippetEnd)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
        </>
      )}
    </section>
  );
}
