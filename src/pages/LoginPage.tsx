import { type FormEvent, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../hooks/useAuth';

interface LocationState {
  from?: { pathname?: string };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from =
    (location.state as LocationState | null)?.from?.pathname || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [errorAttempt, setErrorAttempt] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  const validate = (): boolean => {
    const trimmedEmail = email.trim().toLowerCase();
    let valid = true;

    if (
      !trimmedEmail ||
      trimmedEmail.length > 254 ||
      !EMAIL_REGEX.test(trimmedEmail)
    ) {
      setEmailError('Informe um e-mail válido.');
      valid = false;
    } else {
      setEmailError(null);
    }

    if (!password || password.length > 128) {
      setPasswordError('Informe sua senha (máximo de 128 caracteres).');
      valid = false;
    } else {
      setPasswordError(null);
    }

    return valid;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await login({ email: email.trim().toLowerCase(), password });
      navigate(from, { replace: true });
    } catch (err) {
      setErrorAttempt((prev) => prev + 1);
      setFormError(
        err instanceof Error
          ? err.message
          : 'Não foi possível entrar no momento.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      mode="login"
      title="Entrar na Oitiva"
      subtitle="Acesse seus dossiês de processos, transcrições forenses e cadernos de prova."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && (
          <div
            key={errorAttempt}
            role="alert"
            className="auth-error-shake rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            {formError}
          </div>
        )}

        <div>
          <label
            htmlFor="login-email"
            className="block text-sm font-medium text-slate-700"
          >
            E-mail
          </label>
          <div className="relative mt-1.5">
            <Mail
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              disabled={isSubmitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? 'login-email-error' : undefined}
              placeholder="advogado@escritorio.adv.br"
              className="oitiva-focus h-11 w-full rounded-xl border border-[#DDD5C7] bg-white pr-3.5 pl-10 text-sm text-[#1F191C] placeholder:text-[#998E92] transition"
            />
          </div>
          {emailError && (
            <p
              id="login-email-error"
              className="mt-1.5 text-xs font-medium text-rose-700"
            >
              {emailError}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="block text-sm font-medium text-slate-700"
          >
            Senha
          </label>
          <div className="relative mt-1.5">
            <Lock
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              disabled={isSubmitting}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(passwordError)}
              aria-describedby={
                passwordError ? 'login-password-error' : undefined
              }
              placeholder="Sua senha"
              className="oitiva-focus h-11 w-full rounded-xl border border-[#DDD5C7] bg-white pr-11 pl-10 text-sm text-[#1F191C] placeholder:text-[#998E92] transition"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              aria-pressed={showPassword}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {passwordError && (
            <p
              id="login-password-error"
              className="mt-1.5 text-xs font-medium text-rose-700"
            >
              {passwordError}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="oitiva-focus oitiva-press group inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#6B1D33] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[#521426] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span>{isSubmitting ? 'Entrando...' : 'Entrar'}</span>
          {!isSubmitting && (
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
