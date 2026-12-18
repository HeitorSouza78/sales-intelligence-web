import { type FormEvent, useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Sparkles,
  User,
} from 'lucide-react';
import { AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../hooks/useAuth';
import {
  type InvitePreviewResponse,
  previewOrganizationInvite,
} from '../services/api';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_POLICY_REGEX = /^(?=.*[A-Za-z])(?=.*\d).+$/;

export function RegisterPage() {
  const { isAuthenticated, register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get('invite')?.trim() || '';

  const [invitePreview, setInvitePreview] =
    useState<InvitePreviewResponse | null>(null);
  const [inviteLoadError, setInviteLoadError] = useState<string | null>(null);
  const [isLoadingInvite, setIsLoadingInvite] = useState(Boolean(inviteToken));

  const [name, setName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [errorAttempt, setErrorAttempt] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!inviteToken) return;
    let active = true;

    previewOrganizationInvite(inviteToken)
      .then((preview) => {
        if (!active) return;
        setInvitePreview(preview);
        setEmail(preview.email);
        setInviteLoadError(null);
      })
      .catch((err: Error) => {
        if (active) setInviteLoadError(err.message);
      })
      .finally(() => {
        if (active) setIsLoadingInvite(false);
      });

    return () => {
      active = false;
    };
  }, [inviteToken]);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const validate = (): boolean => {
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    let valid = true;

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setNameError('Informe seu nome (entre 2 e 100 caracteres).');
      valid = false;
    } else {
      setNameError(null);
    }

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

    if (
      password.length < 8 ||
      password.length > 128 ||
      !PASSWORD_POLICY_REGEX.test(password)
    ) {
      setPasswordError(
        'A senha deve ter entre 8 e 128 caracteres, com pelo menos 1 letra e 1 número.',
      );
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
      await register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        ...(inviteToken
          ? { inviteToken }
          : organizationName.trim()
            ? { organizationName: organizationName.trim() }
            : {}),
      });
      navigate('/', { replace: true });
    } catch (err) {
      setErrorAttempt((prev) => prev + 1);
      setFormError(
        err instanceof Error
          ? err.message
          : 'Não foi possível criar sua conta no momento.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const passwordDescribedBy = passwordError
    ? 'register-password-hint register-password-error'
    : 'register-password-hint';

  const isEmailLocked = Boolean(invitePreview);

  return (
    <AuthLayout
      mode="register"
      title={invitePreview ? 'Aceitar convite do escritório' : 'Criar conta na Oitiva'}
      subtitle={
        invitePreview
          ? 'Defina seu nome e senha para entrar no espaço do escritório.'
          : 'Comece com 7 dias grátis, 2h de audiência real e um Processo Trabalhista Demo pronto para explorar.'
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {isLoadingInvite && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
            Validando link de convite...
          </div>
        )}

        {invitePreview && (
          <div className="rounded-xl border border-[#DFC99B] bg-[#FBF6EB] px-3.5 py-3 text-xs text-[#1F191C]">
            <div className="flex items-center gap-2 font-semibold text-[#6B1D33]">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#B5893D]" aria-hidden="true" />
              Convite do escritório verificado
            </div>
            <p className="mt-1 leading-relaxed text-[#521426]">
              Você foi convidado para entrar em{' '}
              <strong className="font-semibold">
                {invitePreview.organizationName}
              </strong>{' '}
              como{' '}
              <strong className="font-semibold">
                {invitePreview.role === 'MANAGER'
                  ? 'Sócio / Admin'
                  : 'Advogado / Estagiário'}
              </strong>
              .
            </p>
          </div>
        )}

        {inviteLoadError && (
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900"
          >
            {inviteLoadError}
          </div>
        )}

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
            htmlFor="register-name"
            className="block text-sm font-medium text-slate-700"
          >
            Nome completo
          </label>
          <div className="relative mt-1.5">
            <User
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="register-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              disabled={isSubmitting}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? 'register-name-error' : undefined}
              placeholder="Seu nome"
              className="h-11 w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 text-sm text-slate-950 placeholder:text-slate-400 transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
          {nameError && (
            <p
              id="register-name-error"
              className="mt-1.5 text-xs font-medium text-rose-700"
            >
              {nameError}
            </p>
          )}
        </div>

        {!inviteToken && (
          <div>
            <label
              htmlFor="register-org"
              className="block text-sm font-medium text-slate-700"
            >
              Nome do escritório{' '}
              <span className="font-normal text-[#8D8186]">(opcional)</span>
            </label>
            <div className="relative mt-1.5">
              <Building2
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="register-org"
                name="organizationName"
                type="text"
                maxLength={100}
                disabled={isSubmitting}
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="Ex: Silva & Associados Advocacia"
                className="oitiva-focus h-11 w-full rounded-xl border border-[#DDD5C7] bg-white pr-3.5 pl-10 text-sm text-[#1F191C] placeholder:text-[#998E92] transition"
              />
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="register-email"
            className="block text-sm font-medium text-slate-700"
          >
            E-mail corporativo
          </label>
          <div className="relative mt-1.5">
            <Mail
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              readOnly={isEmailLocked}
              disabled={isSubmitting || isEmailLocked}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? 'register-email-error' : undefined}
              placeholder="advogado@escritorio.adv.br"
              className="oitiva-focus h-11 w-full rounded-xl border border-[#DDD5C7] bg-white pr-3.5 pl-10 text-sm text-[#1F191C] placeholder:text-[#998E92] transition disabled:bg-[#F3EFE6] disabled:text-[#5A4D52]"
            />
          </div>
          {emailError && (
            <p
              id="register-email-error"
              className="mt-1.5 text-xs font-medium text-rose-700"
            >
              {emailError}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="register-password"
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
              id="register-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              disabled={isSubmitting}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(passwordError)}
              aria-describedby={passwordDescribedBy}
              placeholder="Mínimo de 8 caracteres"
              className="h-11 w-full rounded-xl border border-slate-300 bg-white pr-11 pl-10 text-sm text-slate-950 placeholder:text-slate-400 transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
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
          <p
            id="register-password-hint"
            className="mt-1.5 text-xs text-slate-500"
          >
            Use de 8 a 128 caracteres, combinando ao menos 1 letra e 1 número.
          </p>
          {passwordError && (
            <p
              id="register-password-error"
              className="mt-1 text-xs font-medium text-rose-700"
            >
              {passwordError}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting || Boolean(inviteLoadError)}
          className="oitiva-focus oitiva-press group inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#6B1D33] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[#521426] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span>
            {isSubmitting
              ? 'Criando conta...'
              : invitePreview
                ? 'Entrar na equipe'
                : 'Criar Conta'}
          </span>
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
