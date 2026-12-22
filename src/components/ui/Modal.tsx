import { type ReactNode, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { fadeInVariants, scaleSoftVariants } from './motion';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-xl',
  xl: 'max-w-2xl',
};

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  size?: ModalSize;
  preventClose?: boolean;
  footer?: ReactNode;
  children: ReactNode;
  titleId?: string;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  size = 'md',
  preventClose = false,
  footer,
  children,
  titleId = 'oitiva-modal-title',
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !preventClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, preventClose, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="oitiva-modal-backdrop"
          variants={fadeInVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={() => {
            if (!preventClose) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#1B090F]/65 p-4 backdrop-blur-xs"
        >
          <motion.div
            key="oitiva-modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            variants={scaleSoftVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${SIZE_CLASSES[size]} rounded-2xl border border-[#E5DDD0] bg-white p-6 shadow-[var(--shadow-oitiva-modal)]`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                {icon && <div className="shrink-0">{icon}</div>}
                <div className="min-w-0">
                  <h2
                    id={titleId}
                    className="font-editorial truncate text-lg font-semibold text-[#1F191C]"
                  >
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="mt-0.5 truncate text-xs text-[#5A4D52]">
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>
              {!preventClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar modal"
                  className="oitiva-focus cursor-pointer rounded-lg p-1.5 text-[#786A6F] transition-colors hover:bg-[#F7F4EE] hover:text-[#1F191C]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="mt-4">{children}</div>

            {footer && (
              <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-[#EFEAE0] pt-4">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
