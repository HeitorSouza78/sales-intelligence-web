import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useState,
} from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'gold' | 'error';

interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => undefined,
});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'gold') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      setTimeout(() => {
        dismiss(id);
      }, 3300);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed right-4 bottom-4 left-4 z-[60] flex max-w-[calc(100vw-2rem)] flex-col gap-2 sm:left-auto sm:w-full sm:max-w-sm"
      >
        {toasts.map((toast) => {
          const isSuccess = toast.tone === 'success';
          const isError = toast.tone === 'error';
          return (
            <div
              key={toast.id}
              role="status"
              className="oitiva-fade-up pointer-events-auto relative overflow-hidden rounded-xl border border-[#E5DDD0] bg-[#FFFDFA] p-3.5 shadow-[0_12px_28px_-10px_rgba(43,15,24,0.28)]"
            >
              <div className="flex items-start gap-2.5">
                {isSuccess ? (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#0F6B4A]"
                    aria-hidden="true"
                  />
                ) : isError ? (
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#9F1239]"
                    aria-hidden="true"
                  />
                ) : (
                  <Info
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#B5893D]"
                    aria-hidden="true"
                  />
                )}
                <p className="flex-1 text-xs font-medium leading-relaxed text-[#1F191C]">
                  {toast.message}
                </p>
                <button
                  type="button"
                  aria-label="Fechar notificação"
                  onClick={() => dismiss(toast.id)}
                  className="oitiva-focus cursor-pointer rounded p-0.5 text-[#6B5D61] hover:text-[#1F191C]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div
                aria-hidden="true"
                className={`oitiva-toast-progress absolute right-0 bottom-0 left-0 h-[2.5px] ${
                  isSuccess
                    ? 'bg-[#0F6B4A]'
                    : isError
                      ? 'bg-[#9F1239]'
                      : 'bg-[#B5893D]'
                }`}
              />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}
