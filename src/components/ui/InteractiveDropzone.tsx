import {
  type DragEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  FileAudio,
  FileText,
  FileVideo,
  RefreshCw,
  UploadCloud,
  X,
} from 'lucide-react';

interface InteractiveDropzoneProps {
  file: File | null;
  onFileSelect: (file: File | null) => void;
  accept: string;
  label?: string;
  helperText?: string;
  enableAudioPreview?: boolean;
  disabled?: boolean;
  inputId?: string;
}

export function InteractiveDropzone({
  file,
  onFileSelect,
  accept,
  label = 'Arraste e solte o arquivo aqui ou clique para selecionar',
  helperText = 'Formatos aceitos: .mp3, .m4a, .ogg, .opus, .wav, .mp4',
  enableAudioPreview = true,
  disabled = false,
  inputId = 'oitiva-dropzone-input',
}: InteractiveDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const isAudioFile = useMemo(() => {
    if (!file) return false;
    if (file.type.startsWith('audio/')) return true;
    return /\.(mp3|m4a|ogg|opus|wav|aac)$/i.test(file.name);
  }, [file]);

  const previewUrl = useMemo(() => {
    if (!file || !enableAudioPreview || !isAudioFile) return null;
    return URL.createObjectURL(file);
  }, [enableAudioPreview, file, isAudioFile]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const dropped = event.dataTransfer.files?.[0] ?? null;
    if (dropped) {
      onFileSelect(dropped);
    }
  };

  const openPicker = () => {
    if (!disabled) inputRef.current?.click();
  };

  return (
    <div>
      <input
        ref={inputRef}
        id={inputId}
        name={inputId}
        type="file"
        accept={accept}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          const picked = e.target.files?.[0] ?? null;
          onFileSelect(picked);
          e.target.value = '';
        }}
      />

      {file ? (
        <div className="rounded-2xl border border-[#DFC99B] bg-[#FBF6EB]/70 p-4 transition">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#6B1D33] text-[#F5E7C8]">
                {file.type === 'application/pdf' ||
                /\.pdf$/i.test(file.name) ? (
                  <FileText className="h-5 w-5" aria-hidden="true" />
                ) : isAudioFile ? (
                  <FileAudio className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <FileVideo className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#1F191C]">
                  {file.name}
                </p>
                <p className="font-mono text-[11px] text-[#5A4D52]">
                  {(file.size / (1024 * 1024)).toFixed(2)} MB ·{' '}
                  {file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
                    ? 'Documento PDF'
                    : file.type || (isAudioFile ? 'Áudio' : 'Vídeo')}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                disabled={disabled}
                onClick={openPicker}
                className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#DDD5C7] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#521426] transition hover:border-[#6B1D33]"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Trocar
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onFileSelect(null)}
                aria-label="Remover arquivo selecionado"
                className="oitiva-focus cursor-pointer rounded-lg p-1.5 text-[#8D8186] transition hover:bg-white hover:text-[#6B1D33]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {previewUrl && (
            <div className="mt-3 rounded-xl border border-[#E5DEC9] bg-white p-2.5">
              <p className="mb-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#8D8186]">
                Pré-escuta antes de enviar
              </p>
              <audio controls src={previewUrl} className="h-8 w-full" />
            </div>
          )}
        </div>
      ) : (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          onClick={openPicker}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openPicker();
            }
          }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`oitiva-focus flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-all duration-200 ${
            isDragging
              ? 'scale-[1.01] border-[#B5893D] bg-[#FBF6EB] ring-4 ring-[#B5893D]/20'
              : 'border-[#D9CEBC] bg-[#FAF8F4] hover:border-[#B5893D] hover:bg-[#FBF6EB]/55'
          } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
        >
          <span
            className={`flex h-12 w-12 items-center justify-center rounded-2xl transition ${
              isDragging
                ? 'bg-[#6B1D33] text-[#F5E7C8]'
                : 'bg-[#2B0F18]/10 text-[#6B1D33]'
            }`}
          >
            <UploadCloud className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-semibold text-[#1F191C]">{label}</p>
          <p className="mt-1 text-xs text-[#5A4D52]">{helperText}</p>
        </div>
      )}
    </div>
  );
}
