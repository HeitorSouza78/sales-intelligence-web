import { type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileAudio,
  Loader2,
  Mic,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { PlanLimitBanner } from '../components/PlanLimitBanner';
import { AnimatedTabs } from '../components/ui/AnimatedTabs';
import { InteractiveDropzone } from '../components/ui/InteractiveDropzone';
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { useToast } from '../components/ui/ToastProvider';
import {
  confirmAudioUpload,
  fetchCases,
  type LegalCaseListItem,
  PlanLimitError,
  requestAudioUploadUrl,
  uploadVideoToS3,
} from '../services/api';

const SHARED_AUDIO_CACHE = 'sales-intel-shared-audio-v1';
const SHARED_AUDIO_KEY = '/__shared-audio__/latest';
const MAX_AUDIO_SIZE_BYTES = 200 * 1024 * 1024;
const VERBAL_CONSENT_SCRIPT =
  'Esta audiência ou entrevista está sendo registrada em áudio exclusivamente para fins de revisão processual e produção de prova sob sigilo profissional.';

type AudioSourceOption = 'AUDIO_UPLOAD' | 'PHONE_CALL_AUDIO' | 'WHATSAPP_AUDIO';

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
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const fromShare = searchParams.get('shared') === '1';

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [caseId, setCaseId] = useState('');
  const [cases, setCases] = useState<LegalCaseListItem[]>([]);
  const [source, setSource] = useState<AudioSourceOption>('AUDIO_UPLOAD');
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
    let active = true;
    fetchCases()
      .then((list) => {
        if (active) setCases(list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!fromShare || !('caches' in window)) return;
    let active = true;
    caches
      .open(SHARED_AUDIO_CACHE)
      .then(async (cache) => {
        const cached = await cache.match(SHARED_AUDIO_KEY);
        if (!cached || !active) return;
        const blob = await cached.blob();
        const encodedName =
          cached.headers.get('X-File-Name') || 'audio-audiencia.ogg';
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
          showToast('Aviso verbal copiado para a área de transferência.', 'success');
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
      setError(
        'Selecione ou arraste um arquivo de áudio (.mp3, .m4a, .ogg, .opus, .wav).',
      );
      return;
    }
    if (file.size > MAX_AUDIO_SIZE_BYTES) {
      setError('O arquivo de áudio excede o limite de 200 MB.');
      return;
    }
    if (!consentConfirmed) {
      setError(
        'Confirme o aviso de gravação e base legal (LGPD) antes de enviar o áudio.',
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
        caseId: caseId || undefined,
      });

      setStepLabel('Enviando áudio para nuvem criptografada...');
      await uploadVideoToS3(
        uploadData.uploadUrl,
        file,
        uploadData.contentType,
        uploadData.requiredHeaders,
      );

      setStepLabel('Iniciando transcrição com diarização jurídica...');
      await confirmAudioUpload(uploadData.meetingId);

      showToast('Áudio enviado e em transcrição.', 'success');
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/cases"
            className="oitiva-focus inline-flex items-center gap-1.5 rounded text-xs font-semibold text-[#5A4D52] transition hover:text-[#6B1D33]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Voltar para Processos
          </Link>
          <h1 className="font-editorial mt-2 text-3xl font-semibold tracking-tight text-[#1F191C]">
            Upload Rápido de Áudio (PJe Mídias, Teams ou Entrevista com Cliente)
          </h1>
          <p className="mt-1 text-sm text-[#5A4D52]">
            Envie arquivos oficiais de áudio baixados do PJe Mídias, e-SAJ ou
            Microsoft Teams, ou entrevistas com clientes, com transcrição direta
            (bypass de vídeo).
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FBF6EB] px-3 py-1 text-xs font-semibold text-[#6B1D33] ring-1 ring-inset ring-[#DFC99B]">
          <Mic className="h-3.5 w-3.5 text-[#B5893D]" aria-hidden="true" />
          Pipeline Áudio-First Direto
        </span>
      </div>

      {/* Layout 2 Colunas no Desktop */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Coluna Esquerda: Formulário */}
        <SpotlightCard interactive={false} className="p-6 lg:col-span-8">
          {sharedLoadedNotice && file && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Áudio compartilhado recebido: <strong>{file.name}</strong> (
                {(file.size / (1024 * 1024)).toFixed(2)} MB)
              </span>
            </div>
          )}

          {planLimitError && (
            <div className="mb-4">
              <PlanLimitBanner error={planLimitError} />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
            {/* InteractiveDropzone com pré-escuta */}
            <div>
              <span className="mb-2 block text-xs font-semibold text-[#1F191C]">
                Arquivo de áudio (.mp3, .m4a, .ogg, .opus, .wav)
              </span>
              <InteractiveDropzone
                inputId="share-audio-file"
                file={file}
                disabled={isSubmitting}
                accept="audio/*,.mp3,.m4a,.ogg,.opus,.wav,.webm"
                label="Arraste o áudio aqui ou clique para selecionar"
                helperText="Até 200 MB · Pré-escuta instantânea antes do envio"
                enableAudioPreview
                onFileSelect={(picked) => {
                  setFile(picked);
                  if (picked && !title.trim()) {
                    setTitle(picked.name.replace(/\.[^.]+$/, ''));
                  }
                }}
              />
            </div>

            {/* Origem do áudio com AnimatedTabs */}
            <div>
              <span className="mb-2 block text-xs font-semibold text-[#1F191C]">
                Origem do áudio
              </span>
              <div className="-mx-1 overflow-x-auto px-1 pb-0.5">
                <AnimatedTabs<AudioSourceOption>
                  ariaLabel="Origem do áudio"
                  size="sm"
                  layoutId="share-audio-source"
                  value={source}
                  onChange={setSource}
                  items={[
                    { id: 'AUDIO_UPLOAD', label: 'Áudio Oficial (PJe / Teams)' },
                    { id: 'PHONE_CALL_AUDIO', label: 'Entrevista com Cliente' },
                    {
                      id: 'WHATSAPP_AUDIO',
                      label: 'Áudio WhatsApp / Nota de Voz',
                    },
                  ]}
                />
              </div>
            </div>

            {/* Título + Vínculo opcional a Processo */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="share-audio-title"
                  className="block text-xs font-semibold text-[#1F191C]"
                >
                  Título da gravação
                </label>
                <input
                  id="share-audio-title"
                  name="audioTitle"
                  type="text"
                  disabled={isSubmitting}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: Depoimento da Testemunha — TRT-15"
                  className="oitiva-focus mt-1.5 h-10 w-full rounded-xl border border-[#DDD5C7] bg-white px-3.5 text-sm text-[#1F191C] placeholder:text-[#998E92]"
                />
              </div>

              <div>
                <label
                  htmlFor="share-audio-case"
                  className="block text-xs font-semibold text-[#1F191C]"
                >
                  Vincular a um Processo (opcional)
                </label>
                <select
                  id="share-audio-case"
                  name="caseId"
                  disabled={isSubmitting}
                  value={caseId}
                  onChange={(e) => setCaseId(e.target.value)}
                  className="oitiva-focus mt-1.5 h-10 w-full rounded-xl border border-[#DDD5C7] bg-white px-3 text-sm text-[#1F191C]"
                >
                  <option value="">Sem vínculo por enquanto</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.cnjNumber ? `${c.cnjNumber} — ${c.title}` : c.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Aviso de Consentimento LGPD */}
            <div className="rounded-2xl border border-[#E5DEC9] bg-[#FAF8F4] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F191C]">
                  <ShieldCheck className="h-4 w-4 text-[#1F6F50]" />
                  Aviso de Consentimento &amp; Sigilo (LGPD)
                </span>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="oitiva-focus inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold text-[#6B1D33] transition hover:bg-[#FBF6EB] hover:text-[#521426]"
                >
                  {scriptCopied ? (
                    <Check className="h-3 w-3 text-[#1F6F50]" />
                  ) : (
                    <Copy className="h-3 w-3 text-[#B5893D]" />
                  )}
                  {scriptCopied ? 'Aviso copiado' : 'Copiar aviso verbal'}
                </button>
              </div>
              <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11.5px] leading-relaxed text-amber-950">
                <strong>Orientação Jurídica:</strong> Para audiências judiciais,
                priorize o arquivo oficial baixado do PJe Mídias, e-SAJ ou Teams.
                Respeite eventuais restrições do juízo sobre gravação em sala,
                especialmente em processos sob Segredo de Justiça.
              </p>
              <p className="mt-2 rounded-xl border border-[#E5DEC9] bg-white px-3 py-2 text-[11.5px] italic text-[#5A4D52]">
                “{VERBAL_CONSENT_SCRIPT}”
              </p>
              <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs text-[#1F191C]">
                <input
                  id="share-audio-consent"
                  name="consentConfirmed"
                  type="checkbox"
                  checked={consentConfirmed}
                  onChange={(e) => setConsentConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#DDD5C7] accent-[#6B1D33]"
                />
                <span>
                  Confirmo o tratamento desta gravação para exercício regular de
                  direitos em processo judicial/entrevista sob sigilo (LGPD).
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
                  Enviar e Transcrever Áudio
                </>
              )}
            </button>
          </form>
        </SpotlightCard>

        {/* Coluna Direita: Guia Rápido & Dicas Forenses */}
        <aside className="space-y-4 lg:col-span-4">
          <SpotlightCard interactive={false} className="p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#6B1D33]">
              <FileAudio className="h-4 w-4 text-[#B5893D]" />
              Formatos &amp; Diarização Jurídica
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#5A4D52]">
              Áudios em <code>.mp3</code>, <code>.m4a</code>, <code>.ogg</code>,{' '}
              <code>.opus</code> e <code>.wav</code> vão direto para transcrição
              com vocabulário jurídico brasileiro (CLT/CPC) e separação de
              falantes, sem precisar converter vídeo.
            </p>
          </SpotlightCard>

          <SpotlightCard interactive={false} className="p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#6B1D33]">
              <Clock className="h-4 w-4 text-[#B5893D]" />
              Retenção Efêmera &amp; Zero Treino
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#5A4D52]">
              Ao vincular o áudio a um processo com retenção efêmera, a mídia
              original no S3 é apagada automaticamente no prazo definido,
              preservando o texto auditado.
            </p>
          </SpotlightCard>

          <SpotlightCard variant="wine" interactive={false} className="p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#EAD09B]">
              <Smartphone className="h-4 w-4 text-[#C99D4E]" />
              Atalho no Celular (PWA)
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#E3D8DC]">
              Instale a <strong className="text-white">Oitiva</strong> na tela
              inicial do Android/Chrome para enviar áudios do WhatsApp ou do
              gravador de voz diretamente pelo botão <em>Compartilhar</em> do
              celular.
            </p>
          </SpotlightCard>
        </aside>
      </div>
    </div>
  );
}
