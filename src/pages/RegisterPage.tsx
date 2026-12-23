import { type FormEvent, useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  User,
} from 'lucide-react';
import { AuthLayout } from '../components/AuthLayout';
import {
  Button,
  Card,
  FieldError,
  FieldHint,
  FieldLabel,
  Input,
} from '../components/ui';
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
      title={
        invitePreview
          ? 'Aceitar convite do escritório'
          : 'Criar conta na Oitiva'
      }
      subtitle={
        invitePreview
          ? 'Defina seu nome e senha para entrar no espaço do escritório.'
          : 'Comece com 7 dias grátis, 2h de audiência real e um Processo Trabalhista Demo pronto para explorar.'
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {isLoadingInvite && (
          <Card
            variant="info"
            padding="sm"
            role="status"
            className="flex items-center gap-2 text-xs text-[#5A4D52]"
          >
            <Loader2
              className="h-3.5 w-3.5 animate-spin text-[#6B1D33]"
              aria-hidden="true"
            />
            Validando link de convite...
          </Card>
        )}

        {invitePreview && (
          <Card variant="highlight" padding="sm" className="text-xs">
            <div className="flex items-center gap-2 font-semibold text-[#6B1D33]">
              <Sparkles
                className="h-3.5 w-3.5 shrink-0 text-[#B5893D]"
                aria-hidden="true"
              />
              Convite do escritório verificado
            </div>
            <p className="mt-1 leading-relaxed text-[#531426]">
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
          </Card>
        )}

        {inviteLoadError && (
          <Card
            variant="alert"
            tone="warning"
            padding="sm"
            role="alert"
            className="text-xs font-medium"
          >
            {inviteLoadError}
          </Card>
        )}

        {formError && (
          <Card
            key={errorAttempt}
            variant="alert"
            tone="danger"
            padding="sm"
            role="alert"
            className="auth-error-shake text-xs font-medium"
          >
            {formError}
          </Card>
        )}

        <div>
          <FieldLabel htmlFor="register-name" required>
            Nome completo
          </FieldLabel>
          <div className="relative">
            <User
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8D8186]"
              aria-hidden="true"
            />
            <Input
              id="register-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              disabled={isSubmitting}
              value={name}
              onChange={(e) => setName(e.target.value)}
              hasError={Boolean(nameError)}
              aria-describedby={nameError ? 'register-name-error' : undefined}
              placeholder="Seu nome completo"
              className="h-11 pr-3.5 pl-10"
            />
          </div>
          <FieldError id="register-name-error" message={nameError} />
        </div>

        {!inviteToken && (
          <div>
            <FieldLabel htmlFor="register-org">
              Nome do escritório{' '}
              <span className="font-normal text-[#8D8186]">(opcional)</span>
            </FieldLabel>
            <div className="relative">
              <Building2
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8D8186]"
                aria-hidden="true"
              />
              <Input
                id="register-org"
                name="organizationName"
                type="text"
                maxLength={100}
                disabled={isSubmitting}
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="Ex: Silva & Associados Advocacia"
                className="h-11 pr-3.5 pl-10"
              />
            </div>
          </div>
        )}

        <div>
          <FieldLabel htmlFor="register-email" required>
            E-mail corporativo
          </FieldLabel>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8D8186]"
              aria-hidden="true"
            />
            <Input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              readOnly={isEmailLocked}
              disabled={isSubmitting || isEmailLocked}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              hasError={Boolean(emailError)}
              aria-describedby={emailError ? 'register-email-error' : undefined}
              placeholder="advogado@escritorio.adv.br"
              className="h-11 pr-3.5 pl-10"
            />
          </div>
          <FieldError id="register-email-error" message={emailError} />
        </div>

        <div>
          <FieldLabel htmlFor="register-password" required>
            Senha
          </FieldLabel>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8D8186]"
              aria-hidden="true"
            />
            <Input
              id="register-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              disabled={isSubmitting}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hasError={Boolean(passwordError)}
              aria-describedby={passwordDescribedBy}
              placeholder="Mínimo de 8 caracteres"
              className="h-11 pr-11 pl-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              aria-pressed={showPassword}
              className="oitiva-focus absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-[#786A6F] transition hover:bg-[#F7F4EE] hover:text-[#1F191C]"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          <FieldHint>
            <span id="register-password-hint">
              Use de 8 a 128 caracteres, combinando ao menos 1 letra e 1 número.
            </span>
          </FieldHint>
          <div
            aria-label="Requisitos da senha"
            className="mt-2 flex flex-wrap gap-1.5"
          >
            {[
              { ok: password.length >= 8, label: '8+ caracteres' },
              { ok: /[A-Za-z]/.test(password), label: '1 letra' },
              { ok: /\d/.test(password), label: '1 número' },
            ].map((req) => (
              <span
                key={req.label}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${
                  req.ok
                    ? 'bg-[#ECFDF5] text-[#0F6B4A] ring-1 ring-inset ring-[#0F6B4A]/25'
                    : 'bg-[#F7F4EE] text-[#786B70] ring-1 ring-inset ring-[#E5DEC9]'
                }`}
              >
                {req.ok ? (
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <Circle className="h-3 w-3 opacity-60" aria-hidden="true" />
                )}
                {req.label}
              </span>
            ))}
          </div>
          <FieldError id="register-password-error" message={passwordError} />
        </div>

        <Button
          type="submit"
          size="lg"
          fullWidth
          disabled={Boolean(inviteLoadError)}
          loading={isSubmitting}
          loadingLabel="Criando conta..."
          rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
        >
          {invitePreview ? 'Entrar na equipe' : 'Criar Conta'}
        </Button>
      </form>
    </AuthLayout>
  );
}
