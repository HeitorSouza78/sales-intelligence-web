import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { AlertCircle } from 'lucide-react';

const CONTROL_BASE =
  'oitiva-focus w-full rounded-xl border bg-white text-sm text-[#1F191C] placeholder:text-[#968A8E] transition-colors disabled:cursor-not-allowed disabled:bg-[#F7F4EE] disabled:opacity-70';

const CONTROL_NORMAL =
  'border-[#DDD5C7] hover:border-[#C99D4E] focus:border-[#B5893D]';
const CONTROL_ERROR =
  'border-[#9F1239] bg-[#FFF1F2]/40 focus:border-[#9F1239]';

export function FieldLabel({
  htmlFor,
  required,
  children,
  className = '',
}: {
  htmlFor?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={`mb-1.5 block text-xs font-semibold text-[#1F191C] ${className}`}
    >
      {children}
      {required && (
        <span className="ml-0.5 text-[#9F1239]" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}

export function FieldHint({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p className={`mt-1 text-[11px] leading-relaxed text-[#5A4D52] ${className}`}>
      {children}
    </p>
  );
}

export function FieldError({
  message,
  id,
}: {
  message?: string | null;
  id?: string;
}) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[#9F1239]"
    >
      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { hasError = false, className = '', ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      aria-invalid={hasError || undefined}
      className={`${CONTROL_BASE} h-10 px-3.5 ${hasError ? CONTROL_ERROR : CONTROL_NORMAL} ${className}`}
      {...rest}
    />
  );
});

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ hasError = false, className = '', ...rest }, ref) {
    return (
      <textarea
        ref={ref}
        aria-invalid={hasError || undefined}
        className={`${CONTROL_BASE} px-3.5 py-2.5 leading-relaxed ${hasError ? CONTROL_ERROR : CONTROL_NORMAL} ${className}`}
        {...rest}
      />
    );
  },
);

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select({ hasError = false, className = '', children, ...rest }, ref) {
    return (
      <select
        ref={ref}
        aria-invalid={hasError || undefined}
        className={`${CONTROL_BASE} h-10 px-3 ${hasError ? CONTROL_ERROR : CONTROL_NORMAL} ${className}`}
        {...rest}
      >
        {children}
      </select>
    );
  },
);

export interface CheckboxFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  description?: ReactNode;
}

export const CheckboxField = forwardRef<HTMLInputElement, CheckboxFieldProps>(
  function CheckboxField(
    { label, description, className = '', ...rest },
    ref,
  ) {
    return (
      <label
        className={`flex cursor-pointer items-start gap-2.5 text-xs text-[#1F191C] ${className}`}
      >
        <input
          ref={ref}
          type="checkbox"
          className="oitiva-focus mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-[#DDD5C7] accent-[#6B1D33]"
          {...rest}
        />
        <span className="min-w-0 flex-1">
          <span className="font-medium leading-snug">{label}</span>
          {description && (
            <span className="mt-0.5 block text-[11px] leading-relaxed text-[#5A4D52]">
              {description}
            </span>
          )}
        </span>
      </label>
    );
  },
);

export interface RadioFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  description?: ReactNode;
}

export const RadioField = forwardRef<HTMLInputElement, RadioFieldProps>(
  function RadioField({ label, description, className = '', ...rest }, ref) {
    return (
      <label
        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#E5DDD0] bg-white px-3.5 py-2.5 text-xs text-[#1F191C] transition-colors hover:border-[#C99D4E] has-[:checked]:border-[#6B1D33] has-[:checked]:bg-[#FFFDFA] has-[:checked]:ring-1 has-[:checked]:ring-[#6B1D33]/20 ${className}`}
      >
        <input
          ref={ref}
          type="radio"
          className="oitiva-focus mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#6B1D33]"
          {...rest}
        />
        <span className="min-w-0 flex-1">
          <span className="font-semibold leading-snug">{label}</span>
          {description && (
            <span className="mt-0.5 block text-[11px] leading-relaxed text-[#5A4D52]">
              {description}
            </span>
          )}
        </span>
      </label>
    );
  },
);
