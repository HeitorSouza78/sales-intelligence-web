import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  ShieldCheck,
  Sparkles,
  Tag,
  Video,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  type AnalyzedActionItem,
  type MeetingAnalysisType,
  type MeetingAnalyzedEvent,
  type MeetingStatus,
  useMeetingSocket,
} from '../hooks/useMeetingSocket';
import { extractTypeFromNotes, fetchMeetingById } from '../services/api';
import {
  ACTION_ITEM_TYPE_LABELS,
  formatPtBrDateTime,
  getMeetingStatusPresentation,
  MEETING_TYPE_LABELS,
  MEETING_TYPE_STYLES,
} from '../utils/meetingLabels';

interface MeetingDetailProps {
  meetingId: string;
}

function parseNotes(rawNotes: string | null): {
  summary: string | null;
  keywords: string[];
} {
  if (!rawNotes) {
    return { summary: null, keywords: [] };
  }

  const summaryMatch = rawNotes.match(
    /Resumo:\s*([\s\S]*?)(?:\n\s*\nPalavras-chave:|$)/i,
  );
  const keywordsMatch = rawNotes.match(/Palavras-chave:\s*([^\n]+)/i);

  const summary = summaryMatch ? summaryMatch[1].trim() : rawNotes.trim();
  const keywords = keywordsMatch
    ? keywordsMatch[1]
        .split(',')
        .map((kw) => kw.trim())
        .filter(Boolean)
    : [];

  return { summary, keywords };
}

export function MeetingDetail({ meetingId }: MeetingDetailProps) {
  const [title, setTitle] = useState('Carregando reunião...');
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [status, setStatus] = useState<MeetingStatus>('PENDING');
  const [complianceScore, setComplianceScore] = useState<number | null>(null);
  const [meetingType, setMeetingType] = useState<MeetingAnalysisType | null>(
    null,
  );
  const [notes, setNotes] = useState<string | null>(null);
  const [actionItems, setActionItems] = useState<AnalyzedActionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  useEffect(() => {
    let active = true;
    fetchMeetingById(meetingId)
      .then((data) => {
        if (!active) return;
        setTitle(data.title);
        setCreatedAt(data.createdAt);
        setVideoUrl(data.videoUrl);
        setStatus(data.status);
        setComplianceScore(data.complianceScore?.score ?? null);
        setNotes(data.complianceScore?.notes ?? null);
        setMeetingType(extractTypeFromNotes(data.complianceScore?.notes));
        setActionItems(
          data.actionItems.map((item) => ({
            type: item.type,
            description: item.description,
          })),
        );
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
  }, [meetingId]);

  const { isConnected, connectionError } = useMeetingSocket({
    meetingId,
    onMeetingAnalyzed: (data: MeetingAnalyzedEvent) => {
      setStatus(data.status);
      setComplianceScore(data.complianceScore);
      setMeetingType(data.type);
      setNotes(data.notes ?? null);
      setActionItems(data.actionItems);
      setLiveAnnouncement(
        `Análise da reunião concluída em tempo real. Pontuação de conformidade: ${data.complianceScore} de 100, com ${data.actionItems.length} item(ns) de ação identificados.`,
      );
    },
  });

  const isCompleted = status === 'COMPLETED';
  const statusInfo = getMeetingStatusPresentation(status);
  const { summary, keywords } = parseNotes(notes);

  const scoreColor =
    complianceScore !== null && complianceScore >= 80
      ? 'text-emerald-700'
      : complianceScore !== null && complianceScore >= 60
        ? 'text-amber-700'
        : 'text-rose-700';

  const scoreBarColor =
    complianceScore !== null && complianceScore >= 80
      ? 'bg-emerald-500'
      : complianceScore !== null && complianceScore >= 60
        ? 'bg-amber-500'
        : 'bg-rose-500';

  return (
    <div className="space-y-6">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Breadcrumbs */}
      <nav
        aria-label="Navegação estrutural"
        className="flex items-center gap-1.5 text-sm text-slate-500"
      >
        <Link
          to="/"
          className="font-medium text-slate-600 transition hover:text-indigo-600"
        >
          Reuniões
        </Link>
        <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <span className="truncate font-medium text-slate-900">
          {isLoading ? 'Carregando...' : title}
        </span>
      </nav>

      {/* Cabeçalho */}
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          {isLoading ? (
            <div className="space-y-2">
              <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-200" />
              <div className="h-4 w-44 animate-pulse rounded bg-slate-200" />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                  {title}
                </h1>
                {meetingType && (
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${MEETING_TYPE_STYLES[meetingType]}`}
                  >
                    {MEETING_TYPE_LABELS[meetingType]}
                  </span>
                )}
              </div>
              {createdAt && (
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  Enviada em {formatPtBrDateTime(createdAt)}
                </p>
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 ring-inset ${
              isConnected
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                : 'bg-amber-50 text-amber-800 ring-amber-600/20'
            }`}
          >
            {isConnected ? (
              <>
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                Tempo real conectado
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                Reconectando...
              </>
            )}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${statusInfo.badgeClass}`}
          >
            {status === 'COMPLETED' ? (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : status === 'FAILED' ? (
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Clock className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            )}
            {statusInfo.label}
          </span>
        </div>
      </header>

      <main aria-label="Detalhes e análise da reunião" className="space-y-6">
        {loadError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {loadError}
          </div>
        )}

        {connectionError && (
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            {connectionError}
          </div>
        )}

        {isLoading ? (
          <div role="status" aria-live="polite" className="space-y-6">
            <span className="sr-only">Carregando detalhes da reunião...</span>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="aspect-video animate-pulse rounded-2xl border border-slate-200 bg-slate-200 lg:col-span-2" />
              <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
            </div>
            <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
            <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Player de Vídeo */}
              <section
                aria-label="Reprodutor de vídeo da reunião"
                className="lg:col-span-2"
              >
                <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <Video
                        className="h-4 w-4 text-indigo-600"
                        aria-hidden="true"
                      />
                      <h2 className="text-sm font-semibold text-slate-800">
                        Gravação da Reunião
                      </h2>
                    </div>
                    <span className="text-xs text-slate-500">
                      Streaming seguro (Amazon S3)
                    </span>
                  </div>
                  <div className="bg-slate-950">
                    {videoUrl ? (
                      <video
                        controls
                        preload="metadata"
                        src={videoUrl}
                        className="aspect-video w-full"
                      >
                        Seu navegador não suporta a reprodução de vídeo.
                      </video>
                    ) : (
                      <div className="flex aspect-video w-full items-center justify-center text-sm text-slate-300">
                        Vídeo indisponível para esta reunião.
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Card de Compliance Score */}
              <aside
                aria-label="Pontuação de conformidade"
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-800">
                      Índice de Conformidade
                    </span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    </div>
                  </div>

                  {isCompleted && complianceScore !== null ? (
                    <div className="mt-6">
                      <div className="flex items-baseline gap-2">
                        <span
                          className={`text-5xl font-bold tracking-tight ${scoreColor}`}
                        >
                          {complianceScore}
                        </span>
                        <span className="text-base font-medium text-slate-500">
                          / 100
                        </span>
                      </div>

                      <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${scoreBarColor}`}
                          style={{
                            width: `${Math.min(100, Math.max(0, complianceScore))}%`,
                          }}
                        />
                      </div>

                      <p className="mt-4 text-xs leading-relaxed text-slate-600">
                        Nota calculada automaticamente pelo Amazon Bedrock com
                        base em clareza, aderência ao script e condução
                        comercial.
                      </p>
                    </div>
                  ) : (
                    <div
                      role="status"
                      className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center"
                    >
                      <Sparkles
                        className="h-8 w-8 animate-pulse text-indigo-600"
                        aria-hidden="true"
                      />
                      <p className="mt-3 text-sm font-semibold text-slate-800">
                        IA analisando a reunião...
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        O resultado aparecerá automaticamente assim que o
                        processamento concluir.
                      </p>
                    </div>
                  )}
                </div>

                {meetingType && (
                  <div className="mt-6 border-t border-slate-100 pt-4">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Tipo Identificado
                    </span>
                    <div className="mt-2">
                      <span
                        className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${MEETING_TYPE_STYLES[meetingType]}`}
                      >
                        {MEETING_TYPE_LABELS[meetingType]}
                      </span>
                    </div>
                  </div>
                )}
              </aside>
            </div>

            {/* Resumo Executivo */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <div className="mb-4 flex items-center gap-2">
                <FileText
                  className="h-5 w-5 text-indigo-600"
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold text-slate-900">
                  Resumo Executivo &amp; Palavras-chave
                </h2>
              </div>

              {!isCompleted ? (
                <p className="text-sm text-slate-600">
                  Aguardando geração do resumo executivo e palavras-chave pelo
                  Amazon Bedrock...
                </p>
              ) : summary ? (
                <div className="space-y-4">
                  <p className="rounded-xl border border-slate-100 bg-slate-50/80 p-4 text-sm leading-relaxed text-slate-700">
                    {summary}
                  </p>

                  {keywords.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                        <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                        Palavras-chave:
                      </span>
                      {keywords.map((keyword, index) => (
                        <span
                          key={`${keyword}-${index}`}
                          className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-600/20"
                        >
                          {keyword}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-600">
                  Nenhum resumo disponível para esta reunião.
                </p>
              )}
            </section>

            {/* Checklist de Itens de Ação */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  Checklist de Itens de Ação, Orçamentos e Prazos
                </h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  {actionItems.length} item(ns)
                </span>
              </div>

              {!isCompleted ? (
                <p className="text-sm text-slate-600">
                  Aguardando extração dos itens de ação pelo Amazon Bedrock...
                </p>
              ) : actionItems.length === 0 ? (
                <p className="text-sm text-slate-600">
                  Nenhum item de ação explícito foi identificado nesta reunião.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {actionItems.map((item, index) => {
                    const typeMeta = ACTION_ITEM_TYPE_LABELS[item.type] ?? {
                      label: item.type,
                      badgeClass:
                        'bg-slate-100 text-slate-700 ring-slate-600/15',
                    };
                    return (
                      <li
                        key={`${item.type}-${index}`}
                        className="flex items-start gap-3 py-3.5 first:pt-0 last:pb-0"
                      >
                        <CheckCircle2
                          className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                          aria-hidden="true"
                        />
                        <div className="flex-1">
                          <span
                            className={`mr-2 inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${typeMeta.badgeClass}`}
                          >
                            {typeMeta.label}
                          </span>
                          <span className="text-sm text-slate-800">
                            {item.description}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
