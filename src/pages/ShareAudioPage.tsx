import { type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  FileAudio,
  Loader2,
  Mic,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import { PlanLimitBanner } from '../components/PlanLimitBanner';
import {
  confirmAudioUpload,
  PlanLimitError,
  requestAudioUploadUrl,
  uploadVideoToS3,
} from '../services/api';

const SHARED_AUDIO_CACHE = 'sales-intel-shared-audio-v1';
const SHARED_AUDIO_KEY = '/__shared-audio__/latest';
const MAX_AUDIO_SIZE_BYTES = 200 * 1024 * 1024;
const VERBAL_CONSENT_SCRIPT =
  'Esta audiência ou entrevista está sendo registrada em áudio exclusivamente para fins de revisão processual e produção de prova sob sigilo profissional.';

function inferAudioMimeType(file: File): string {
  const raw = (file.type || '').split(';')[0].trim().toLowerCase();
  if (raw && raw.startsWith('audio/')) return raw;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  if (lower.endsWith('.opus')) return 'audio/opus';
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.webm')) return 'audio/webm';
  return 'audio/mpeg';
}

export function ShareAudioPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fromShare = searchParams.get('shared') === '1';

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [source, setSource] = useState<
    'WHATSAPP_AUDIO' | 'PHONE_CALL_AUDIO' | 'AUDIO_UPLOAD'
  >('WHATSAPP_AUDIO');
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [scriptCopied, setScriptCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stepLabel, setStepLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planLimitError, setPlanLimitError] = useState<PlanLimitError | null>(
    null,
  );
  const [sharedLoadedNotice, setSharedLoadedNotice] = useState(false);

  useEffect(() => {
    if (!fromShare || !('caches' in window)) return;
    let active = true;
    caches
      .open(SHARED_AUDIO_CACHE)
      .then(async (cache) => {
        const cached = await cache.match(SHARED_AUDIO_KEY);
        if (!cached || !active) return;
        const blob = await cached.blob();
        const encodedName = cached.headers.get('X-File-Name') || 'audio-whatsapp.ogg';
        const encodedTitle = cached.headers.get('X-Shared-Title') || '';
        const decodedName = decodeURIComponent(encodedName);
        const decodedTitle = decodeURIComponent(encodedTitle);
        const sharedFile = new File([blob], decodedName, {
          type: cached.headers.get('Content-Type') || 'audio/ogg',
        });
        await cache.delete(SHARED_AUDIO_KEY);
        if (!active) return;
        setFile(sharedFile);
        setSharedLoadedNotice(true);
        if (decodedTitle) {
          setTitle(decodedTitle);
        } else {
          setTitle(decodedName.replace(/\.[^.]+$/, ''));
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [fromShare]);

  const handleCopyScript = () => {
    if (navigator.clipboard && window.isSecureContext) {
      void navigator.clipboard
        .writeText(VERBAL_CONSENT_SCRIPT)
        .then(() => {
          setScriptCopied(true);
          window.setTimeout(() => setScriptCopied(false), 2000);
        })
        .catch(() => undefined);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setPlanLimitError(null);

    if (!file) {
      setError('Selecione ou compartilhe um arquivo de áudio (.mp3, .m4a, .ogg, .opus, .wav).');
      return;
    }
    if (file.size > MAX_AUDIO_SIZE_BYTES) {
      setError('O arquivo de áudio excede o limite de 200 MB.');
      return;
    }
    if (!consentConfirmed) {
      setError(
        'Confirme o aviso de gravação (LGPD) antes de enviar o áudio para análise.',
      );
      return;
    }

    const resolvedTitle =
      title.trim() ||
      file.name.replace(/\.[^.]+$/, '') ||
      'Áudio de Audiência';

    setIsSubmitting(true);
    try {
      setStepLabel('Preparando envio seguro...');
      const mimeType = inferAudioMimeType(file);
      const uploadData = await requestAudioUploadUrl({
        title: resolvedTitle,
        fileSize: file.size,
        contentType: mimeType,
        source,
        recordingConsentConfirmed: true,
      });

      setStepLabel('Enviando áudio para nuvem...');
      await uploadVideoToS3(
        uploadData.uploadUrl,
        file,
        uploadData.contentType,
        uploadData.requiredHeaders,
      );

      setStepLabel('Iniciando transcrição com diarização...');
      await confirmAudioUpload(uploadData.meetingId);

      navigate(`/meetings/${uploadData.meetingId}`);
    } catch (err) {
      if (err instanceof PlanLimitError) {
        setPlanLimitError(err);
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Não foi possível enviar o áudio no momento.',
        );
      }
    } finally {
      setIsSubmitting(false);
      setStepLabel(null);
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-5 py-2">
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-950"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Voltar para Processos
        </Link>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#F7F4EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#6B1D33] ring-1 ring-inset ring-[#B5893D]/40">
          <Mic className="h-3 w-3" aria-hidden="true" />
          Upload Rápido de Áudio
        </span>
      </div>

      <div className="rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-xs">
        <h1 className="font-editorial text-2xl font-semibold tracking-tight text-[#1F191C]">
          Enviar Áudio em 1 Toque
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[#5A4D52]">
          Ideal para gravações de audiências em áudio (MP3, M4A, OGG, WAV),
          entrevistas com clientes ou depoimentos gravados pelo celular.
        </p>

        {sharedLoadedNotice && file && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Áudio compartilhado recebido: <strong>{file.name}</strong> (
              {(file.size / (1024 * 1024)).toFixed(2)} MB)
            </span>
          </div>
        )}

        {planLimitError && (
          <div className="mt-4">
            <PlanLimitBanner error={planLimitError} />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          {/* Arquivo */}
          <div>
            <label className="block text-xs font-semibold text-slate-800">
              Arquivo de áudio (.mp3, .m4a, .ogg, .opus, .wav)
            </label>
            <label className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center transition hover:border-indigo-400 hover:bg-indigo-50/30">
              {file ? (
                <>
                  <FileAudio className="h-7 w-7 text-indigo-600" aria-hidden="true" />
                  <p className="mt-2 text-xs font-semibold text-slate-900">
                    {file.name}
                  </p>
                  <p className="font-mono text-[11px] text-slate-500">
                    {(file.size / (1024 * 1024)).toFixed(2)} MB · Toque para trocar
                  </p>
                </>
              ) : (
                <>
                  <UploadCloud className="h-7 w-7 text-slate-400" aria-hidden="true" />
                  <p className="mt-2 text-xs font-semibold text-slate-800">
                    Toque para selecionar o áudio
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Até 200 MB · WhatsApp, Gravador de Voz ou Ligação
                  </p>
                </>
              )}
              <input
                type="file"
                accept="audio/*,.mp3,.m4a,.ogg,.opus,.wav,.webm"
                className="sr-only"
                onChange={(e) => {
                  const picked = e.target.files?.[0] ?? null;
                  setFile(picked);
                  if (picked && !title.trim()) {
                    setTitle(picked.name.replace(/\.[^.]+$/, ''));
                  }
                }}
              />
            </label>
          </div>

          {/* Origem */}
          <div>
            <span className="block text-xs font-semibold text-slate-800">
              Origem da conversa
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {[
                { value: 'WHATSAPP_AUDIO' as const, label: 'WhatsApp' },
                { value: 'PHONE_CALL_AUDIO' as const, label: 'Entrevista' },
                { value: 'AUDIO_UPLOAD' as const, label: 'Audiência' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSource(opt.value)}
                  className={`oitiva-focus oitiva-press cursor-pointer rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                    source === opt.value
                      ? 'border-[#6B1D33] bg-[#6B1D33] text-white'
                      : 'border-[#E5DEC9] bg-white text-[#5A4D52] hover:bg-[#F7F4EE]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Título opcional */}
          <div>
            <label
              htmlFor="share-audio-title"
              className="block text-xs font-semibold text-slate-800"
            >
              Título (opcional)
            </label>
            <input
              id="share-audio-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Depoimento da Testemunha — Processo TRT-15"
              className="oitiva-focus mt-1 w-full rounded-xl border border-[#DDD5C7] bg-white px-3.5 py-2.5 text-sm text-[#1F191C] placeholder:text-[#998E92]"
            />
          </div>

          {/* Aviso de Consentimento Sem Bot */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Aviso de Consentimento (LGPD)
              </span>
              <button
                type="button"
                onClick={handleCopyScript}
                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:underline"
              >
                {scriptCopied ? (
                  <Check className="h-3 w-3 text-emerald-600" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {scriptCopied ? 'Script copiado' : 'Copiar script'}
              </button>
            </div>
            <p className="mt-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[11px] italic text-slate-600 ring-1 ring-slate-200/80">
              “{VERBAL_CONSENT_SCRIPT}”
            </p>
            <label className="mt-2.5 flex cursor-pointer items-start gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={consentConfirmed}
                onChange={(e) => setConsentConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-950"
              />
              <span>
                Confirmo que os participantes foram avisados sobre a gravação
                desta conversa.
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="oitiva-focus oitiva-press inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#6B1D33] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#521426] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {stepLabel || 'Enviando...'}
              </>
            ) : (
              <>
                <Mic className="h-4 w-4" aria-hidden="true" />
                Analisar áudio
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
