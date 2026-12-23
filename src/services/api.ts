import type {
  AnalyzedActionItem,
  CoachingRewriteItem,
  DealHealth,
  HandoffAudit,
  MeetingAnalysisType,
  MeetingStatus,
  ObjectionItem,
  ScorecardCriterionResult,
  TalkMetrics,
  TranscriptSegment,
  WhatsappKit,
} from '../hooks/useMeetingSocket';
import {
  clearAuthTokens,
  getAccessToken,
  setAccessToken,
} from './authStorage';

const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
const SESSION_EXPIRED_MESSAGE = 'Sua sessão expirou. Faça login novamente.';
export const NETWORK_ERROR_MESSAGE =
  'Não foi possível conectar ao servidor. Verifique sua conexão ou tente novamente em instantes.';

async function apiFetch(
  input: string,
  init?: RequestInit,
): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch {
    throw new Error(NETWORK_ERROR_MESSAGE);
  }
}

export type UserRole = 'SELLER' | 'MANAGER';
export type UserPlan =
  | 'TRIAL'
  | 'SOLO'
  | 'STARTER'
  | 'GROWTH'
  | 'SCALE'
  | 'BASIC'
  | 'ENTERPRISE';

export type PaidPlanCode = 'SOLO' | 'STARTER' | 'GROWTH' | 'SCALE';
export type SubscriptionStatus =
  | 'TRIALING'
  | 'ACTIVE'
  | 'PAST_DUE'
  | 'CANCELED'
  | 'EXPIRED';

export type PlanLimitErrorCode =
  | 'TRIAL_EXPIRED'
  | 'QUOTA_EXCEEDED'
  | 'FEATURE_NOT_IN_PLAN'
  | 'SEAT_LIMIT_REACHED'
  | 'COST_CAP_EXCEEDED'
  | 'ORG_PAUSED';

export class PlanLimitError extends Error {
  readonly statusCode = 402;
  readonly code: PlanLimitErrorCode;
  readonly currentPlan: string;
  readonly requiredPlan?: PaidPlanCode;
  readonly upgradeUrl: string;

  constructor(payload: {
    code: PlanLimitErrorCode;
    message: string;
    currentPlan: string;
    requiredPlan?: PaidPlanCode;
    upgradeUrl?: string;
  }) {
    super(payload.message);
    this.name = 'PlanLimitError';
    this.code = payload.code;
    this.currentPlan = payload.currentPlan;
    this.requiredPlan = payload.requiredPlan;
    this.upgradeUrl = payload.upgradeUrl ?? '/billing';
  }
}

async function throwIfPlanLimitError(res: Response): Promise<void> {
  if (res.status !== 402) return;
  try {
    const body = (await res.json()) as {
      code?: PlanLimitErrorCode;
      message?: string;
      currentPlan?: string;
      requiredPlan?: PaidPlanCode;
      upgradeUrl?: string;
    };
    throw new PlanLimitError({
      code: body.code ?? 'QUOTA_EXCEEDED',
      message:
        body.message ||
        'Você atingiu o limite do seu plano atual. Faça upgrade para continuar.',
      currentPlan: body.currentPlan ?? 'TRIAL',
      requiredPlan: body.requiredPlan,
      upgradeUrl: body.upgradeUrl ?? '/billing',
    });
  } catch (err) {
    if (err instanceof PlanLimitError) throw err;
    throw new PlanLimitError({
      code: 'QUOTA_EXCEEDED',
      message:
        'Você atingiu o limite do seu plano atual. Faça upgrade para continuar.',
      currentPlan: 'TRIAL',
    });
  }
}

export interface PublicOrganization {
  id: string;
  name: string;
  plan: UserPlan;
}

export interface PublicUser {
  id: string;
  organizationId?: string;
  name: string;
  email: string;
  role: UserRole;
  plan: UserPlan;
  createdAt: string;
  organization?: PublicOrganization;
}

export interface AuthTokens {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user?: PublicUser;
}

export interface AuthResponse extends AuthTokens {
  user: PublicUser;
}

export type MediaType = 'VIDEO' | 'AUDIO';

export type MeetingSource =
  | 'MANUAL_UPLOAD'
  | 'BOT_MEET'
  | 'BOT_ZOOM'
  | 'BOT_TEAMS'
  | 'EXTERNAL_URL'
  | 'AUDIO_UPLOAD'
  | 'WHATSAPP_AUDIO'
  | 'PHONE_CALL_AUDIO';

export type BotStatus =
  | 'SCHEDULED'
  | 'JOINING'
  | 'IN_CALL'
  | 'PROCESSING_RECORDING'
  | 'COMPLETED'
  | 'FAILED';

export type AutoJoinMode = 'ALL_WITH_LINK' | 'EXTERNAL_ONLY' | 'MANUAL';

export interface MeetingOwnerSummary {
  id: string;
  name: string;
  email: string;
}

export interface MeetingListItem {
  id: string;
  title: string;
  status: MeetingStatus;
  source?: MeetingSource;
  mediaType?: MediaType;
  isDemo?: boolean;
  prospectAccountId?: string | null;
  prospectAccount?: { id: string; name: string; domain: string | null } | null;
  botStatus?: BotStatus | null;
  scheduledAt?: string;
  createdAt: string;
  complianceScore?: number | { score: number } | null;
  meetingType?: MeetingAnalysisType | null;
  type?: MeetingAnalysisType | null;
  actionItemsCount?: number;
  owner?: MeetingOwnerSummary;
  caseId?: string | null;
  hearingLabel?: string | null;
  mediaPurgedAt?: string | null;
  legalCase?: {
    id: string;
    title: string;
    cnjNumber: string | null;
    isDemo?: boolean;
    isSecretJustice?: boolean;
  } | null;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  plan: UserPlan;
  createdAt: string;
  updatedAt: string;
  _count: {
    users: number;
  };
}

export interface OrganizationMemberItem {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
  meetingsCount: number;
}

export interface PendingInviteItem {
  id: string;
  email: string;
  role: UserRole;
  expiresAt: string;
  createdAt: string;
}

export interface OrganizationMembersResponse {
  members: OrganizationMemberItem[];
  pendingInvites: PendingInviteItem[];
}

export interface CreatedInviteResponse {
  id: string;
  email: string;
  role: UserRole;
  expiresAt: string;
  inviteToken: string;
  inviteUrl: string;
}

export interface InvitePreviewResponse {
  organizationName: string;
  email: string;
  role: UserRole;
  expiresAt: string;
}

export interface PaginatedMeetingsResponse {
  items: MeetingListItem[];
  nextCursor: string | null;
}

export interface ReprocessMeetingResponse {
  meetingId: string;
  status: MeetingStatus;
  mode: 'retriggered' | 'reupload';
  uploadUrl?: string;
  contentType?: string;
  expiresInSeconds?: number;
  requiredHeaders?: Record<string, string>;
}

export type WebhookSubscribableEvent =
  | 'MEETING_COMPLETED'
  | 'LOW_COMPLIANCE_ALERT';

export type WebhookEventType = WebhookSubscribableEvent | 'WEBHOOK_TEST';

export interface WebhookDeliverySummary {
  id: string;
  meetingId: string | null;
  event: WebhookEventType | string;
  statusCode: number | null;
  success: boolean;
  errorMessage: string | null;
  durationMs: number;
  createdAt: string;
}

export interface WebhookEndpointItem {
  id: string;
  name: string;
  url: string;
  secretPreview: string;
  events: WebhookSubscribableEvent[];
  complianceThreshold: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  deliveries?: WebhookDeliverySummary[];
}

export interface CreatedWebhookEndpoint extends WebhookEndpointItem {
  secret: string;
}

export interface CreateWebhookInput {
  name: string;
  url: string;
  events: WebhookSubscribableEvent[];
  complianceThreshold?: number;
  isActive?: boolean;
}

export interface UpdateWebhookInput {
  name?: string;
  url?: string;
  events?: WebhookSubscribableEvent[];
  complianceThreshold?: number;
  isActive?: boolean;
}

export interface WebhookTestResult {
  deliveryId: string | null;
  event: WebhookEventType;
  success: boolean;
  statusCode: number | null;
  errorMessage: string | null;
  durationMs: number;
}

export type WebhookDeliveryStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'DELIVERED'
  | 'RETRYING'
  | 'DEAD_LETTER';

export interface OutboxDeliveryListItem {
  id: string;
  eventType: string;
  status: WebhookDeliveryStatus;
  attemptCount: number;
  maxAttempts: number;
  lastHttpStatus: number | null;
  lastError: string | null;
  nextAttemptAt: string;
  deliveredAt: string | null;
  createdAt: string;
  endpoint: {
    id: string;
    name: string;
    url: string;
    description: string;
  };
  meeting: {
    id: string;
    title: string;
  } | null;
}

export interface OutboxDeliverySummary {
  deliveredLast24h: number;
  pendingOrRetrying: number;
  deadLetter: number;
}

export interface WebhookDeliveriesListResponse {
  items: OutboxDeliveryListItem[];
  summary: OutboxDeliverySummary;
}

export type PlaybookMethodology = 'SPIN' | 'BANT' | 'MEDDIC' | 'GPCT' | 'CUSTOM';

export interface PlaybookCriterion {
  id: string;
  title: string;
  question: string;
  weight: number;
}

export interface PlaybookItem {
  id: string;
  organizationId: string;
  name: string;
  methodology: PlaybookMethodology;
  description: string | null;
  criteria: PlaybookCriterion[];
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePlaybookInput {
  name: string;
  methodology: PlaybookMethodology;
  description?: string;
  criteria: PlaybookCriterion[];
  isDefault?: boolean;
}

export interface UpdatePlaybookInput {
  name?: string;
  methodology?: PlaybookMethodology;
  description?: string;
  criteria?: PlaybookCriterion[];
  isDefault?: boolean;
  isActive?: boolean;
}

export type FollowUpTone = 'CONSULTATIVE' | 'DIRECT' | 'EXECUTIVE';

export interface FollowUpEmailStored {
  tone: FollowUpTone;
  subject: string;
  body: string;
  generatedAt: string;
}

export interface FollowUpEmailResponse extends FollowUpEmailStored {
  cached: boolean;
}

export interface MeetingPlaybookSummary {
  id: string;
  name: string;
  methodology: PlaybookMethodology | string;
}

export interface MeetingDetailResponse {
  id: string;
  title: string;
  scheduledAt: string;
  videoUrl: string | null;
  mediaUrl?: string | null;
  mediaType?: MediaType;
  mediaMimeType?: string | null;
  audioUrl: string | null;
  mediaPurgedAt?: string | null;
  mediaPurgedReason?: string | null;
  caseId?: string | null;
  hearingLabel?: string | null;
  legalCase?: {
    id: string;
    title: string;
    cnjNumber: string | null;
    area: LegalArea;
    court: CourtCode;
    isSecretJustice: boolean;
    mediaRetentionPolicy: MediaRetentionPolicy;
  } | null;
  status: MeetingStatus;
  source?: MeetingSource;
  botStatus?: BotStatus | null;
  externalMeetingUrl?: string | null;
  userId: string;
  playbook?: MeetingPlaybookSummary | null;
  scorecardResults?: ScorecardCriterionResult[] | null;
  followUpEmail?: FollowUpEmailStored | null;
  transcriptSegments?: TranscriptSegment[] | null;
  speakerLabels?: SpeakerLabelsMap | null;
  speakerSamples?: SpeakerSample[];
  transcriptEditsCount?: number;
  humanReviewedSegmentsCount?: number;
  citationReviews?: CitationReviewsMap | null;
  caseSummary?: {
    id: string;
    cnjNumber: string | null;
    title: string;
    area: LegalArea;
    court: CourtCode;
    representingSide: CasePartySide;
    isSecretJustice: boolean;
  } | null;
  objections?: ObjectionItem[] | null;
  talkMetrics?: TalkMetrics | null;
  dealHealth?: DealHealth | null;
  coachingRewrites?: CoachingRewriteItem[] | null;
  handoffAudit?: HandoffAudit | null;
  whatsappKit?: WhatsappKit | null;
  aiTelemetry?: AiTelemetry | null;
  recordingConsentConfirmed?: boolean;
  recordingConsentConfirmedAt?: string | null;
  isDemo?: boolean;
  analyzedAt?: string | null;
  prospectAccountId?: string | null;
  prospectAccount?: { id: string; name: string; domain: string | null } | null;
  createdAt: string;
  updatedAt: string;
  complianceScore: {
    id: string;
    score: number;
    notes: string | null;
    createdAt: string;
    updatedAt: string;
  } | null;
  actionItems: Array<
    AnalyzedActionItem & {
      id: string;
      createdAt: string;
      updatedAt: string;
    }
  >;
}

export interface UploadUrlResponse {
  meetingId: string;
  uploadUrl: string;
  contentType: string;
  expiresInSeconds: number;
  requiredHeaders?: Record<string, string>;
  mediaType?: MediaType;
  mediaS3Key?: string;
  requiresConfirmDispatch?: boolean;
}

export interface ConfirmAudioUploadResponse {
  meetingId: string;
  dispatched: boolean;
  alreadyDispatched?: boolean;
  messageId?: string;
  reason?: string;
}

let refreshInFlight: Promise<string | null> | null = null;

/** Uso exclusivo de testes unitários para zerar o estado da trava entre casos. */
export function __resetRefreshLockForTests(): void {
  refreshInFlight = null;
}

/**
 * Renova o Access Token usando o cookie HttpOnly `refresh_token` com trava single-flight:
 * requisições 401 simultâneas aguardam a mesma Promise de refresh para não acionar
 * a detecção de reuso do back-end e revogar a sessão.
 */
export function refreshSessionToken(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async (): Promise<string | null> => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });

      if (!res.ok) {
        clearAuthTokens(true);
        return null;
      }

      const data = (await res.json()) as AuthTokens;
      setAccessToken(data.accessToken);
      return data.accessToken;
    } catch {
      clearAuthTokens(true);
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  let token = getAccessToken();
  if (!token) {
    token = await refreshSessionToken();
  }
  if (!token) {
    throw new Error(SESSION_EXPIRED_MESSAGE);
  }

  const buildHeaders = (bearer: string): Headers => {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${bearer}`);
    return headers;
  };

  let res = await apiFetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: buildHeaders(token),
  });

  if (res.status === 401) {
    const latestToken = getAccessToken();
    const refreshedToken =
      latestToken && latestToken !== token
        ? latestToken
        : await refreshSessionToken();
    if (!refreshedToken) {
      throw new Error(SESSION_EXPIRED_MESSAGE);
    }

    res = await apiFetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: 'include',
      headers: buildHeaders(refreshedToken),
    });

    if (res.status === 401) {
      clearAuthTokens(true);
      throw new Error(SESSION_EXPIRED_MESSAGE);
    }
  }

  return res;
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  organizationName?: string;
  inviteToken?: string;
}): Promise<AuthResponse> {
  const res = await apiFetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  if (res.status === 409) {
    throw new Error('Este e-mail já está cadastrado.');
  }
  if (res.status === 400) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Dados inválidos. Verifique nome, e-mail e requisitos da senha.',
      ),
    );
  }
  if (res.status === 429) {
    throw new Error('Muitas tentativas. Aguarde 1 minuto e tente novamente.');
  }
  if (!res.ok) {
    throw new Error('Não foi possível criar sua conta no momento.');
  }

  const data = (await res.json()) as AuthResponse;
  setAccessToken(data.accessToken);
  return data;
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await apiFetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  if (res.status === 401 || res.status === 400) {
    throw new Error('E-mail ou senha inválidos.');
  }
  if (res.status === 429) {
    throw new Error('Muitas tentativas. Aguarde 1 minuto e tente novamente.');
  }
  if (!res.ok) {
    throw new Error('Não foi possível entrar no momento. Tente novamente.');
  }

  const data = (await res.json()) as AuthResponse;
  setAccessToken(data.accessToken);
  return data;
}

export async function fetchCurrentUser(): Promise<PublicUser> {
  const res = await authFetch('/auth/me');
  if (!res.ok) {
    throw new Error('Não foi possível validar sua sessão.');
  }
  return res.json() as Promise<PublicUser>;
}

export async function logoutUser(): Promise<void> {
  const token = getAccessToken();
  try {
    if (token) {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  } catch {
    // Falhas de rede no logout não devem impedir a limpeza local da sessão.
  } finally {
    clearAuthTokens(true);
  }
}

export async function fetchMeetings(options?: {
  limit?: number;
  cursor?: string;
  userId?: string;
}): Promise<PaginatedMeetingsResponse> {
  const params = new URLSearchParams();
  if (options?.limit) params.set('limit', String(options.limit));
  if (options?.cursor) params.set('cursor', options.cursor);
  if (options?.userId) params.set('userId', options.userId);
  const query = params.toString();

  const res = await authFetch(`/meetings${query ? `?${query}` : ''}`);
  if (!res.ok) {
    throw new Error('Não foi possível carregar suas audiências.');
  }
  return res.json() as Promise<PaginatedMeetingsResponse>;
}

export async function deleteMeeting(id: string): Promise<void> {
  const res = await authFetch(`/meetings/${id}`, {
    method: 'DELETE',
  });
  if (res.status === 404) {
    throw new Error('Audiência não encontrada.');
  }
  if (!res.ok) {
    throw new Error('Não foi possível excluir a audiência.');
  }
}

export async function reprocessMeeting(
  id: string,
): Promise<ReprocessMeetingResponse> {
  const res = await authFetch(`/meetings/${id}/reprocess`, {
    method: 'POST',
  });
  if (res.status === 404) {
    throw new Error('Audiência não encontrada.');
  }
  if (res.status === 400) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Esta audiência não está elegível para reprocessamento.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível reprocessar a audiência.');
  }
  return res.json() as Promise<ReprocessMeetingResponse>;
}

export async function fetchMeetingById(
  id: string,
): Promise<MeetingDetailResponse> {
  const res = await authFetch(`/meetings/${id}`);
  if (res.status === 404 || res.status === 403 || res.status === 400) {
    throw new Error('Audiência não encontrada ou sem permissão de acesso.');
  }
  if (!res.ok) {
    throw new Error('Não foi possível carregar os detalhes da audiência.');
  }
  return res.json() as Promise<MeetingDetailResponse>;
}

export async function requestUploadUrl(
  title: string,
  fileSize: number,
  playbookId?: string,
  recordingConsentConfirmed = true,
  extra?: { caseId?: string; hearingLabel?: string; contentType?: string },
): Promise<UploadUrlResponse> {
  const res = await authFetch('/meetings/upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title,
      fileSize,
      recordingConsentConfirmed,
      ...(playbookId ? { playbookId } : {}),
      ...(extra?.caseId ? { caseId: extra.caseId } : {}),
      ...(extra?.hearingLabel ? { hearingLabel: extra.hearingLabel } : {}),
      ...(extra?.contentType ? { contentType: extra.contentType } : {}),
    }),
  });

  await throwIfPlanLimitError(res);

  if (res.status === 413) {
    throw new Error('O arquivo selecionado ultrapassa o limite de 2 GB.');
  }
  if (res.status === 429) {
    throw new Error(
      'Limite de uploads por minuto atingido. Aguarde um instante.',
    );
  }
  if (res.status === 400 || res.status === 404) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Título, formato ou tamanho do arquivo inválido.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível iniciar o envio do vídeo.');
  }

  return res.json() as Promise<UploadUrlResponse>;
}

export async function requestAudioUploadUrl(input: {
  title: string;
  fileSize: number;
  contentType: string;
  source: 'AUDIO_UPLOAD' | 'WHATSAPP_AUDIO' | 'PHONE_CALL_AUDIO';
  playbookId?: string;
  recordingConsentConfirmed: boolean;
  caseId?: string;
  hearingLabel?: string;
}): Promise<UploadUrlResponse> {
  const res = await authFetch('/meetings/upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: input.title,
      fileSize: input.fileSize,
      mediaType: 'AUDIO',
      contentType: input.contentType,
      source: input.source,
      recordingConsentConfirmed: input.recordingConsentConfirmed,
      ...(input.playbookId ? { playbookId: input.playbookId } : {}),
      ...(input.caseId ? { caseId: input.caseId } : {}),
      ...(input.hearingLabel ? { hearingLabel: input.hearingLabel } : {}),
    }),
  });

  await throwIfPlanLimitError(res);

  if (res.status === 413) {
    throw new Error('O arquivo de áudio ultrapassa o limite de 200 MB.');
  }
  if (res.status === 429) {
    throw new Error(
      'Limite de envios por minuto atingido. Aguarde um instante.',
    );
  }
  if (res.status === 400 || res.status === 404) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Formato de áudio, tamanho ou confirmação de consentimento inválido.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível iniciar o envio do áudio.');
  }

  return res.json() as Promise<UploadUrlResponse>;
}

export async function confirmAudioUpload(
  meetingId: string,
): Promise<ConfirmAudioUploadResponse> {
  const res = await authFetch(
    `/meetings/${encodeURIComponent(meetingId)}/confirm-audio-upload`,
    { method: 'POST' },
  );
  if (res.status === 400 || res.status === 403 || res.status === 404) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível confirmar o processamento deste áudio.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível iniciar a análise do áudio.');
  }
  return res.json() as Promise<ConfirmAudioUploadResponse>;
}

export async function uploadVideoToS3(
  uploadUrl: string,
  file: File,
  contentType = 'video/mp4',
  requiredHeaders?: Record<string, string>,
): Promise<void> {
  const res = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      ...requiredHeaders,
    },
    body: file,
  });
  if (!res.ok) {
    throw new Error('Falha ao enviar o vídeo para o armazenamento em nuvem.');
  }
}

export function extractTypeFromNotes(
  notes: string | null | undefined,
): MeetingAnalysisType | null {
  if (!notes) return null;
  const match = notes.match(
    /Categoria:\s*(DEMO|NEGOTIATION|FOLLOW_UP|CLOSING)/i,
  );
  return match ? (match[1].toUpperCase() as MeetingAnalysisType) : null;
}

async function readFriendlyErrorMessage(
  res: Response,
  fallback: string,
): Promise<string> {
  try {
    const body = (await res.json()) as { message?: string | string[] };
    if (typeof body.message === 'string' && body.message.trim()) {
      return body.message;
    }
    if (Array.isArray(body.message) && body.message.length > 0) {
      return body.message.join(' ');
    }
  } catch {
    // Ignora corpo não-JSON
  }
  return fallback;
}

export async function fetchWebhooks(): Promise<WebhookEndpointItem[]> {
  const res = await authFetch('/integrations/webhooks');
  await throwIfPlanLimitError(res);
  if (!res.ok) {
    throw new Error('Não foi possível carregar suas integrações.');
  }
  return res.json() as Promise<WebhookEndpointItem[]>;
}

export async function createWebhook(
  input: CreateWebhookInput,
): Promise<CreatedWebhookEndpoint> {
  const res = await authFetch('/integrations/webhooks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  await throwIfPlanLimitError(res);

  if (res.status === 400) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Dados inválidos. Verifique o nome, a URL HTTPS e os eventos selecionados.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível criar o webhook no momento.');
  }
  return res.json() as Promise<CreatedWebhookEndpoint>;
}

export async function updateWebhook(
  id: string,
  input: UpdateWebhookInput,
): Promise<WebhookEndpointItem> {
  const res = await authFetch(`/integrations/webhooks/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  if (res.status === 404) {
    throw new Error('Webhook não encontrado.');
  }
  if (res.status === 400) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Dados inválidos para atualização do webhook.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível atualizar o webhook no momento.');
  }
  return res.json() as Promise<WebhookEndpointItem>;
}

export async function deleteWebhook(id: string): Promise<void> {
  const res = await authFetch(`/integrations/webhooks/${id}`, {
    method: 'DELETE',
  });

  if (res.status === 404) {
    throw new Error('Webhook não encontrado.');
  }
  if (!res.ok) {
    throw new Error('Não foi possível remover o webhook.');
  }
}

export async function testWebhook(id: string): Promise<WebhookTestResult> {
  const res = await authFetch(`/integrations/webhooks/${id}/test`, {
    method: 'POST',
  });

  if (res.status === 404) {
    throw new Error('Webhook não encontrado.');
  }
  if (res.status === 429) {
    throw new Error(
      'Muitos testes disparados em sequência. Aguarde um instante.',
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível disparar o teste do webhook.');
  }
  return res.json() as Promise<WebhookTestResult>;
}

export async function fetchWebhookDeliveries(options?: {
  endpointId?: string;
  status?: WebhookDeliveryStatus;
  limit?: number;
}): Promise<WebhookDeliveriesListResponse> {
  const params = new URLSearchParams();
  if (options?.endpointId) params.set('endpointId', options.endpointId);
  if (options?.status) params.set('status', options.status);
  if (options?.limit) params.set('limit', String(options.limit));
  const query = params.toString();

  const res = await authFetch(
    `/integrations/webhooks/deliveries${query ? `?${query}` : ''}`,
  );
  await throwIfPlanLimitError(res);
  if (res.status === 403) {
    throw new Error(
      'Apenas gestores podem visualizar o histórico de entregas de webhooks.',
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível carregar o histórico de entregas.');
  }
  return res.json() as Promise<WebhookDeliveriesListResponse>;
}

export async function retryWebhookDelivery(
  deliveryId: string,
): Promise<OutboxDeliveryListItem> {
  const res = await authFetch(
    `/integrations/webhooks/deliveries/${deliveryId}/retry`,
    {
      method: 'POST',
    },
  );
  if (res.status === 400 || res.status === 404 || res.status === 403) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível reenviar esta entrega de webhook.',
      ),
    );
  }
  if (res.status === 429) {
    throw new Error(
      'Muitos reenvios em sequência. Aguarde um instante e tente novamente.',
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível reenviar a entrega no momento.');
  }
  return res.json() as Promise<OutboxDeliveryListItem>;
}

export async function fetchOrganization(): Promise<OrganizationSummary> {
  const res = await authFetch('/organization');
  if (!res.ok) {
    throw new Error('Não foi possível carregar os dados da organização.');
  }
  return res.json() as Promise<OrganizationSummary>;
}

export async function updateOrganization(
  name: string,
): Promise<OrganizationSummary> {
  const res = await authFetch('/organization', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  if (res.status === 403) {
    throw new Error('Apenas gestores podem alterar os dados da organização.');
  }
  if (res.status === 400) {
    throw new Error(
      await readFriendlyErrorMessage(res, 'Nome da organização inválido.'),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível atualizar a organização.');
  }
  return res.json() as Promise<OrganizationSummary>;
}

export async function fetchOrganizationMembers(): Promise<OrganizationMembersResponse> {
  const res = await authFetch('/organization/members');
  if (res.status === 403) {
    throw new Error('Apenas gestores podem gerenciar a equipe.');
  }
  if (!res.ok) {
    throw new Error('Não foi possível carregar os membros da equipe.');
  }
  return res.json() as Promise<OrganizationMembersResponse>;
}

export async function createOrganizationInvite(input: {
  email: string;
  role: UserRole;
}): Promise<CreatedInviteResponse> {
  const res = await authFetch('/organization/invites', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  await throwIfPlanLimitError(res);
  if (res.status === 409) {
    throw new Error('Este e-mail já pertence a um membro da organização.');
  }
  if (res.status === 400) {
    throw new Error(
      await readFriendlyErrorMessage(res, 'Dados do convite inválidos.'),
    );
  }
  if (res.status === 403) {
    throw new Error('Apenas gestores podem convidar membros.');
  }
  if (!res.ok) {
    throw new Error('Não foi possível criar o convite no momento.');
  }
  return res.json() as Promise<CreatedInviteResponse>;
}

export async function revokeOrganizationInvite(id: string): Promise<void> {
  const res = await authFetch(`/organization/invites/${id}`, {
    method: 'DELETE',
  });
  if (res.status === 404) {
    throw new Error('Convite não encontrado.');
  }
  if (!res.ok) {
    throw new Error('Não foi possível revogar o convite.');
  }
}

export async function updateMemberRole(
  memberId: string,
  role: UserRole,
): Promise<OrganizationMemberItem> {
  const res = await authFetch(`/organization/members/${memberId}/role`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role }),
  });
  if (res.status === 400 || res.status === 404 || res.status === 403) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível alterar o papel deste membro.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível alterar o papel do membro.');
  }
  return res.json() as Promise<OrganizationMemberItem>;
}

export async function removeOrganizationMember(
  memberId: string,
): Promise<void> {
  const res = await authFetch(`/organization/members/${memberId}`, {
    method: 'DELETE',
  });
  if (res.status === 400 || res.status === 404 || res.status === 403) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível remover este membro.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível remover o membro da organização.');
  }
}

export async function previewOrganizationInvite(
  token: string,
): Promise<InvitePreviewResponse> {
  const params = new URLSearchParams({ token });
  const res = await apiFetch(
    `${API_BASE_URL}/organization/invites/preview?${params.toString()}`,
  );
  if (res.status === 404 || res.status === 400) {
    throw new Error('Este link de convite é inválido, expirou ou já foi usado.');
  }
  if (!res.ok) {
    throw new Error('Não foi possível validar o convite no momento.');
  }
  return res.json() as Promise<InvitePreviewResponse>;
}

export async function fetchPlaybooks(): Promise<PlaybookItem[]> {
  const res = await authFetch('/playbooks');
  if (!res.ok) {
    throw new Error('Não foi possível carregar os playbooks da organização.');
  }
  return res.json() as Promise<PlaybookItem[]>;
}

export async function createPlaybook(
  input: CreatePlaybookInput,
): Promise<PlaybookItem> {
  const res = await authFetch('/playbooks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (res.status === 403) {
    throw new Error('Apenas gestores podem criar playbooks.');
  }
  if (res.status === 400) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Dados do playbook inválidos. Verifique nome e critérios.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível criar o playbook no momento.');
  }
  return res.json() as Promise<PlaybookItem>;
}

export async function updatePlaybook(
  id: string,
  input: UpdatePlaybookInput,
): Promise<PlaybookItem> {
  const res = await authFetch(`/playbooks/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (res.status === 403) {
    throw new Error('Apenas gestores podem editar playbooks.');
  }
  if (res.status === 404) {
    throw new Error('Playbook não encontrado.');
  }
  if (res.status === 400) {
    throw new Error(
      await readFriendlyErrorMessage(res, 'Dados inválidos ao atualizar playbook.'),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível atualizar o playbook no momento.');
  }
  return res.json() as Promise<PlaybookItem>;
}

export async function deletePlaybook(id: string): Promise<void> {
  const res = await authFetch(`/playbooks/${id}`, {
    method: 'DELETE',
  });
  if (res.status === 403) {
    throw new Error('Apenas gestores podem excluir playbooks.');
  }
  if (res.status === 404) {
    throw new Error('Playbook não encontrado.');
  }
  if (!res.ok) {
    throw new Error('Não foi possível excluir o playbook.');
  }
}

export async function generateFollowUpEmail(
  meetingId: string,
  options?: { tone?: FollowUpTone; regenerate?: boolean },
): Promise<FollowUpEmailResponse> {
  const res = await authFetch(`/meetings/${meetingId}/follow-up-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tone: options?.tone ?? 'CONSULTATIVE',
      ...(options?.regenerate ? { regenerate: true } : {}),
    }),
  });
  if (res.status === 400 || res.status === 403 || res.status === 404) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível gerar o e-mail de follow-up para esta reunião.',
      ),
    );
  }
  if (res.status === 429) {
    throw new Error(
      'Muitas gerações em sequência. Aguarde um instante e tente novamente.',
    );
  }
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível gerar o e-mail de follow-up no momento.',
      ),
    );
  }
  return res.json() as Promise<FollowUpEmailResponse>;
}

export type CoachingDaysWindow = 7 | 30 | 90;

export interface CoachingTopPerformer {
  userId: string;
  name: string;
  avgScore: number;
  meetingsCount: number;
}

export interface CoachingKpis {
  totalMeetings: number;
  avgComplianceScore: number | null;
  avgScoreDelta: number | null;
  totalObjections: number;
  topPerformer: CoachingTopPerformer | null;
}

export interface SellerRankingItem {
  userId: string;
  name: string;
  email: string;
  meetingsCount: number;
  avgScore: number | null;
  previousAvgScore: number | null;
  trendDelta: number | null;
  objectionsCount: number;
  weakestCriterion: string | null;
}

export interface WeeklyEvolutionPoint {
  weekStart: string;
  weekLabel: string;
  avgScore: number | null;
  meetingsCount: number;
}

export interface TopObjectionItem {
  category: string;
  count: number;
  percentage: number;
  sampleMeetingId: string;
  sampleMeetingTitle: string;
  sampleTimestampSeconds: number | null;
}

export interface ScorecardGapItem {
  criterionTitle: string;
  missRate: number;
  avgScore: number;
  evaluatedCount: number;
}

export interface CoachingOverviewResponse {
  days: CoachingDaysWindow;
  playbookId: string | null;
  kpis: CoachingKpis;
  sellerRanking: SellerRankingItem[];
  weeklyEvolution: WeeklyEvolutionPoint[];
  topObjections: TopObjectionItem[];
  scorecardGaps: ScorecardGapItem[];
}

export async function fetchCoachingOverview(options?: {
  days?: CoachingDaysWindow;
  playbookId?: string;
}): Promise<CoachingOverviewResponse> {
  const params = new URLSearchParams();
  if (options?.days) params.set('days', String(options.days));
  if (options?.playbookId) params.set('playbookId', options.playbookId);
  const query = params.toString();

  const res = await authFetch(
    `/coaching/overview${query ? `?${query}` : ''}`,
  );
  await throwIfPlanLimitError(res);
  if (res.status === 403) {
    throw new Error('Apenas gestores podem acessar o painel de Coaching.');
  }
  if (res.status === 400) {
    throw new Error(
      await readFriendlyErrorMessage(res, 'Filtros de coaching inválidos.'),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível carregar os indicadores de coaching.');
  }
  return res.json() as Promise<CoachingOverviewResponse>;
}

export interface DispatchedBotResponse {
  meetingId: string;
  title: string;
  source: MeetingSource;
  status: MeetingStatus;
  botStatus: BotStatus;
  externalBotId: string;
  externalMeetingUrl: string;
  playbookId: string | null;
  playbookName: string | null;
  scheduledAt: string;
}

export interface ImportedUrlResponse {
  meetingId: string;
  title: string;
  source: MeetingSource;
  status: MeetingStatus;
  externalMeetingUrl: string;
  playbookId: string | null;
}

export interface CalendarStatusResponse {
  googleConfigured: boolean;
  recallConfigured: boolean;
  connected: boolean;
  connection: {
    id: string;
    provider: string;
    email: string;
    autoJoinMode: AutoJoinMode;
    defaultPlaybookId: string | null;
    isActive: boolean;
    lastSyncedAt: string | null;
  } | null;
}

export interface CalendarEventPreview {
  externalEventId: string;
  title: string;
  meetingUrl: string;
  platform: MeetingSource;
  startTime: string;
  endTime: string | null;
  hasExternalAttendees: boolean;
  alreadyScheduled: boolean;
  meetingId: string | null;
}

export interface CalendarSyncResponse {
  syncedAt: string;
  autoScheduledCount: number;
  events: CalendarEventPreview[];
}

export async function dispatchMeetingBot(input: {
  meetingUrl: string;
  title?: string;
  playbookId?: string;
  joinAt?: string;
  recordingConsentConfirmed?: boolean;
}): Promise<DispatchedBotResponse> {
  const res = await authFetch('/capture/bot', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  await throwIfPlanLimitError(res);
  if (res.status === 400 || res.status === 404 || res.status === 503) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível despachar o bot para este link de reunião.',
      ),
    );
  }
  if (res.status === 429) {
    throw new Error(
      'Muitos envios de bot em sequência. Aguarde um instante e tente novamente.',
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível enviar o bot para a reunião no momento.');
  }
  return res.json() as Promise<DispatchedBotResponse>;
}

export async function importMeetingFromUrl(input: {
  recordingUrl: string;
  title: string;
  playbookId?: string;
  recordingConsentConfirmed?: boolean;
}): Promise<ImportedUrlResponse> {
  const res = await authFetch('/capture/import-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  await throwIfPlanLimitError(res);
  if (res.status === 400 || res.status === 404) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'URL de gravação inválida ou bloqueada por segurança.',
      ),
    );
  }
  if (res.status === 429) {
    throw new Error(
      'Muitas importações em sequência. Aguarde um instante e tente novamente.',
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível importar o link da gravação no momento.');
  }
  return res.json() as Promise<ImportedUrlResponse>;
}

export async function fetchCalendarStatus(): Promise<CalendarStatusResponse> {
  const res = await authFetch('/capture/calendar/status');
  if (!res.ok) {
    throw new Error('Não foi possível carregar o status do Google Calendar.');
  }
  return res.json() as Promise<CalendarStatusResponse>;
}

export async function fetchCalendarAuthUrl(): Promise<{ authUrl: string }> {
  const res = await authFetch('/capture/calendar/auth-url');
  if (res.status === 503 || res.status === 400) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Google Calendar OAuth não está configurado neste ambiente.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível iniciar a conexão com Google Calendar.');
  }
  return res.json() as Promise<{ authUrl: string }>;
}

export async function updateCalendarPreferences(input: {
  autoJoinMode?: AutoJoinMode;
  defaultPlaybookId?: string | null;
  isActive?: boolean;
}): Promise<CalendarStatusResponse> {
  const res = await authFetch('/capture/calendar/preferences', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (res.status === 400 || res.status === 404) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível atualizar as preferências da agenda.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível salvar as preferências da agenda.');
  }
  return res.json() as Promise<CalendarStatusResponse>;
}

export async function disconnectCalendar(): Promise<void> {
  const res = await authFetch('/capture/calendar', {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error('Não foi possível desconectar o Google Calendar.');
  }
}

export async function syncCalendar(): Promise<CalendarSyncResponse> {
  const res = await authFetch('/capture/calendar/sync', {
    method: 'POST',
  });
  await throwIfPlanLimitError(res);
  if (res.status === 404 || res.status === 400) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Conecte sua agenda antes de sincronizar.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível sincronizar o Google Calendar agora.');
  }
  return res.json() as Promise<CalendarSyncResponse>;
}

// ─── Roleplay IA (Fase 12) ─────────────────────────────────────────────────

export type RoleplayStatus = 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED';
export type RoleplayDifficulty = 'REALISTIC' | 'HARD';

export interface RoleplayScenarioCriterion {
  title: string;
  question: string;
  weight: number;
}

export interface RoleplayScenarioContext {
  prospectPersona: string;
  companyContext: string;
  targetObjection: string;
  objectionCategory?: string;
  originalSnippet?: string;
  playbookName?: string;
  criteria?: RoleplayScenarioCriterion[];
}

export interface RoleplayMessage {
  id: string;
  role: 'PROSPECT' | 'SELLER';
  content: string;
  createdAt: string;
  coachHint?: string;
}

export interface RoleplayPlaybookCriterionResult {
  criterionTitle: string;
  passed: boolean;
  feedback: string;
}

export interface RoleplayEvaluation {
  overallScore: number;
  objectionHandled: boolean;
  summary: string;
  strengths: string[];
  improvements: string[];
  playbookResults: RoleplayPlaybookCriterionResult[];
  idealResponseExample: string;
}

export interface RecommendedRoleplayScenario {
  id: string;
  sourceType: 'OBJECTION' | 'SCORECARD_GAP' | 'COACHING_REWRITE';
  meetingId: string;
  meetingTitle: string;
  meetingDate: string;
  objectionIndex?: number;
  category: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  targetObjection: string;
  playbookId: string | null;
  playbookName: string | null;
}

export interface RoleplayPlaybookOption {
  id: string;
  name: string;
  methodology: string;
}

export interface RoleplayScenariosResponse {
  recommended: RecommendedRoleplayScenario[];
  playbooks: RoleplayPlaybookOption[];
}

export interface RoleplaySessionOwner {
  id: string;
  name: string;
  email: string;
}

export interface RoleplaySessionDetail {
  id: string;
  organizationId: string;
  userId: string;
  owner: RoleplaySessionOwner;
  meetingId: string | null;
  meetingTitle: string | null;
  playbookId: string | null;
  title: string;
  difficulty: RoleplayDifficulty;
  scenarioContext: RoleplayScenarioContext;
  messages: RoleplayMessage[];
  status: RoleplayStatus;
  turnCount: number;
  maxTurns: number;
  finalScore: number | null;
  evaluation: RoleplayEvaluation | null;
  shouldSuggestFinish?: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RoleplaySessionSummaryItem {
  id: string;
  title: string;
  difficulty: RoleplayDifficulty;
  status: RoleplayStatus;
  turnCount: number;
  maxTurns: number;
  finalScore: number | null;
  objectionCategory: string | null;
  targetObjection: string;
  meetingId: string | null;
  owner: RoleplaySessionOwner;
  completedAt: string | null;
  createdAt: string;
}

export interface RoleplaySessionsListResponse {
  items: RoleplaySessionSummaryItem[];
  summary: {
    completedCount: number;
    avgScore: number | null;
    inProgressCount: number;
  };
}

export interface CreateRoleplaySessionInput {
  meetingId?: string;
  objectionIndex?: number;
  title?: string;
  playbookId?: string;
  targetObjection?: string;
  objectionCategory?: string;
  prospectPersona?: string;
  difficulty?: RoleplayDifficulty;
}

export async function fetchRoleplayScenarios(): Promise<RoleplayScenariosResponse> {
  const res = await authFetch('/roleplay/scenarios');
  if (!res.ok) {
    throw new Error('Não foi possível carregar os cenários de roleplay.');
  }
  return res.json() as Promise<RoleplayScenariosResponse>;
}

export async function createRoleplaySession(
  input: CreateRoleplaySessionInput,
): Promise<RoleplaySessionDetail> {
  const res = await authFetch('/roleplay/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  await throwIfPlanLimitError(res);
  if (res.status === 400 || res.status === 403 || res.status === 404) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível iniciar a simulação com os dados informados.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível iniciar a simulação de roleplay.');
  }
  return res.json() as Promise<RoleplaySessionDetail>;
}

export async function fetchRoleplaySessions(options?: {
  userId?: string;
  status?: RoleplayStatus;
  limit?: number;
}): Promise<RoleplaySessionsListResponse> {
  const params = new URLSearchParams();
  if (options?.userId) params.set('userId', options.userId);
  if (options?.status) params.set('status', options.status);
  if (options?.limit) params.set('limit', String(options.limit));
  const query = params.toString();

  const res = await authFetch(`/roleplay/sessions${query ? `?${query}` : ''}`);
  if (!res.ok) {
    throw new Error('Não foi possível carregar o histórico de simulações.');
  }
  return res.json() as Promise<RoleplaySessionsListResponse>;
}

export async function fetchRoleplaySessionById(
  id: string,
): Promise<RoleplaySessionDetail> {
  const res = await authFetch(`/roleplay/sessions/${id}`);
  if (res.status === 404 || res.status === 403) {
    throw new Error('Simulação não encontrada ou sem permissão de acesso.');
  }
  if (!res.ok) {
    throw new Error('Não foi possível carregar a simulação.');
  }
  return res.json() as Promise<RoleplaySessionDetail>;
}

export async function sendRoleplayMessage(
  id: string,
  content: string,
): Promise<RoleplaySessionDetail> {
  const res = await authFetch(`/roleplay/sessions/${id}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  if (res.status === 400 || res.status === 403 || res.status === 404) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível enviar sua resposta nesta simulação.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível obter resposta do prospect agora.');
  }
  return res.json() as Promise<RoleplaySessionDetail>;
}

export async function finishRoleplaySession(
  id: string,
): Promise<RoleplaySessionDetail> {
  const res = await authFetch(`/roleplay/sessions/${id}/finish`, {
    method: 'POST',
  });
  if (res.status === 400 || res.status === 403 || res.status === 404) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível avaliar esta simulação.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível concluir a avaliação da simulação.');
  }
  return res.json() as Promise<RoleplaySessionDetail>;
}

export async function deleteRoleplaySession(id: string): Promise<void> {
  const res = await authFetch(`/roleplay/sessions/${id}`, {
    method: 'DELETE',
  });
  if (res.status === 404 || res.status === 403) {
    throw new Error('Simulação não encontrada ou sem permissão.');
  }
  if (!res.ok) {
    throw new Error('Não foi possível excluir a simulação.');
  }
}

// ─── Billing & Quotas (Fase 13) ────────────────────────────────────────────

export interface BillingPlanFeatures {
  bot: boolean;
  calendar: boolean;
  team: boolean;
  customPlaybooks: boolean;
  coaching: boolean;
  webhooks: boolean;
  crmSync?: boolean;
  enterpriseModel: boolean;
}

export interface AiTelemetry {
  sttProvider?: string;
  modelId?: string;
  deepgramSeconds?: number;
  inputTokens?: number;
  outputTokens?: number;
  discardedUnverifiedPromisesCount?: number;
  stageTimingsMs?: Record<string, number>;
}

export interface BillingObservability {
  cycleCostBrlCents: number;
  costCapBrlCents: number;
  processingPaused: boolean;
  processingPausedReason: string | null;
  avgTotalProcessingMs: number | null;
  totalDiscardedUnverifiedPromises: number;
  retentionDays: number;
  recordingConsentPolicyAcceptedAt: string | null;
}

export interface BillingPlanCatalogItem {
  code: PaidPlanCode | 'TRIAL';
  name: string;
  priceMonthlyBrl: number;
  popular?: boolean;
  maxUsers: number;
  maxMeetingsTotal?: number;
  maxMeetingMinutes?: number;
  uploadMinutesPerCycle: number;
  botMinutesPerCycle: number;
  roleplaySessionsPerCycle: number;
  defaultMonthlyCostCapBrlCents?: number;
  extraBotHourPriceBrl?: number;
  features: BillingPlanFeatures;
  highlights: string[];
}

export type CreditPackKey = 'PACK_5H' | 'PACK_15H' | 'TOPUP_10H';

export interface CreditPackCatalogItem {
  key: CreditPackKey;
  name: string;
  tagline: string;
  minutes: number;
  hoursLabel: string;
  priceBrl: number;
  amountCentsBrl: number;
  validityMonths: number;
  maxUsers: number | null;
  subscribersOnly: boolean;
  popular?: boolean;
  highlights: string[];
  configured: boolean;
}

export interface CreditLedgerEntry {
  id: string;
  type: 'PACK_PURCHASE' | 'USAGE_DEBIT' | 'MANUAL_ADJUSTMENT' | 'EXPIRATION';
  packKey: string | null;
  minutesDelta: number;
  balanceAfter: number;
  amountCentsBrl: number | null;
  meetingId: string | null;
  description: string;
  expiresAt: string | null;
  createdAt: string;
}

export interface BillingStatusResponse {
  brandName?: string;
  plan: UserPlan;
  planName: string;
  subscriptionStatus: SubscriptionStatus;
  trialEndsAt: string | null;
  trialDaysRemaining: number | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  hasStripeCustomer: boolean;
  stripeConfigured: boolean;
  pixEnabled?: boolean;
  monthlyMinutesUsed?: number;
  monthlyMinutesLimit?: number;
  creditMinutesBalance?: number;
  creditMinutesExpiresAt?: string | null;
  usage: {
    uploadMinutes: number;
    botMinutes: number;
    meetingsCount: number;
    roleplaySessions: number;
    seats: number;
  };
  limits: {
    maxUsers: number;
    maxMeetingsTotal: number | null;
    maxMeetingMinutes: number | null;
    uploadMinutesPerCycle: number;
    botMinutesPerCycle: number;
    roleplaySessionsPerCycle: number;
  };
  features: BillingPlanFeatures;
  catalog: BillingPlanCatalogItem[];
  subscriptionPlans?: BillingPlanCatalogItem[];
  creditPacks?: CreditPackCatalogItem[];
  creditHistory?: CreditLedgerEntry[];
  observability?: BillingObservability | null;
}

export async function fetchBillingStatus(): Promise<BillingStatusResponse> {
  const res = await authFetch('/billing/status');
  if (!res.ok) {
    throw new Error('Não foi possível carregar o status do plano e consumo.');
  }
  return res.json() as Promise<BillingStatusResponse>;
}

export async function createCheckoutSession(
  plan: PaidPlanCode,
): Promise<{ url: string }> {
  const res = await authFetch('/billing/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ plan }),
  });
  if (res.status === 503 || res.status === 400 || res.status === 403) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'O checkout Stripe ainda não está disponível neste ambiente.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível iniciar o checkout do plano selecionado.');
  }
  return res.json() as Promise<{ url: string }>;
}

export async function createCreditPackCheckout(
  packKey: CreditPackKey,
): Promise<{ url: string }> {
  const res = await authFetch('/billing/checkout-pack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ packKey }),
  });
  if (res.status === 503 || res.status === 400 || res.status === 403) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'O checkout do pacote de horas ainda não está disponível neste ambiente.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível iniciar a compra do pacote de horas.');
  }
  return res.json() as Promise<{ url: string }>;
}

export async function createBillingPortalSession(): Promise<{ url: string }> {
  const res = await authFetch('/billing/portal', {
    method: 'POST',
  });
  if (res.status === 503 || res.status === 400 || res.status === 403) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível abrir o portal de assinatura no momento.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível abrir o portal de faturamento.');
  }
  return res.json() as Promise<{ url: string }>;
}

export async function updateOrganizationPrivacy(input: {
  retentionDays?: 30 | 60 | 90;
  acceptConsentPolicy?: boolean;
}): Promise<{
  id: string;
  retentionDays: number;
  recordingConsentPolicyAcceptedAt: string | null;
}> {
  const res = await authFetch('/organizations/privacy', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (res.status === 403 || res.status === 400) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível atualizar a política de privacidade e retenção.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível salvar as configurações de LGPD.');
  }
  return res.json() as Promise<{
    id: string;
    retentionDays: number;
    recordingConsentPolicyAcceptedAt: string | null;
  }>;
}

// ─── Fase 15: Conectores CRM & Camada de Ações Pós-Call ─────────────────────

export type CrmProvider = 'PIPEDRIVE' | 'RD_STATION' | 'MOCK';
export type CrmConnectionStatus = 'CONNECTED' | 'ERROR' | 'DISCONNECTED';

export interface CrmFieldMapping {
  hotStageId?: string | null;
  warmStageId?: string | null;
  atRiskStageId?: string | null;
  defaultActivityType?: string | null;
  autoSyncScorecard?: boolean;
}

export interface CrmConnectionSummary {
  id: string;
  provider: CrmProvider;
  status: CrmConnectionStatus;
  accountLabel: string | null;
  apiDomain: string | null;
  fieldMapping: CrmFieldMapping | null;
  dryRun: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CrmConnectionStatusResponse {
  connected: boolean;
  pipedriveConfigured: boolean;
  connection: CrmConnectionSummary | null;
  supportedProviders: Array<{
    provider: CrmProvider;
    name: string;
    available: boolean;
    comingSoon?: boolean;
    description: string;
  }>;
}

export interface CrmStageOption {
  id: string;
  name: string;
  pipelineName: string | null;
  orderNr: number;
}

export interface CrmDealSummary {
  id: string;
  title: string;
  organizationName: string | null;
  personName: string | null;
  personEmail: string | null;
  stageId: string | null;
  stageName: string | null;
  value: number | null;
  currency: string | null;
  status: string;
}

export type ProposedActionType =
  | 'CRM_CREATE_NOTE'
  | 'CRM_CREATE_TASK'
  | 'CRM_UPDATE_DEAL'
  | 'FOLLOWUP_EMAIL_DRAFT'
  | 'NEXT_MEETING_TASK';

export type ProposedActionStatus =
  | 'PROPOSED'
  | 'APPROVED'
  | 'EXECUTING'
  | 'EXECUTED'
  | 'FAILED'
  | 'REJECTED'
  | 'UNDONE';

export interface ProposedActionItem {
  id: string;
  organizationId: string;
  meetingId: string;
  userId: string;
  crmConnectionId: string | null;
  type: ProposedActionType;
  status: ProposedActionStatus;
  isReversible: boolean;
  title: string;
  rationale: string | null;
  targetDealId: string | null;
  targetDealTitle: string | null;
  payload: Record<string, unknown>;
  previousState: Record<string, unknown> | null;
  externalResourceId: string | null;
  executedInDryRun: boolean;
  idempotencyKey: string;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: string | null;
  lastError: string | null;
  approvedByUserId: string | null;
  approvedViaToken: boolean;
  approvedAt: string | null;
  executedAt: string | null;
  undoneAt: string | null;
  createdAt: string;
  updatedAt: string;
  meeting?: { id: string; title: string };
  crmConnection?: { id: string; provider: CrmProvider; dryRun: boolean } | null;
}

export interface ActionsListResponse {
  items: ProposedActionItem[];
  summary: {
    proposedCount: number;
    approvedCount: number;
    executedCount: number;
    failedCount: number;
    undoneCount: number;
  };
}

export interface ActionAuditLogEntry {
  id: string;
  actionId: string;
  fromStatus: ProposedActionStatus | null;
  toStatus: ProposedActionStatus;
  actorType: string;
  actorId: string | null;
  actorIp: string | null;
  actorUserAgent: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
}

export interface ApprovalLinkCreatedResponse {
  token: string;
  approvalUrl: string;
  expiresAt: string;
}

export interface PublicApprovalLinkContext {
  expiresAt: string;
  usedAt: string | null;
  meeting: {
    id: string;
    title: string;
    scheduledAt: string;
    complianceScore: number | null;
    summary: string | null;
    dealHealth: DealHealth | null;
  };
  crmConnected: boolean;
  crmProvider: CrmProvider | null;
  crmDryRun: boolean;
  actions: ProposedActionItem[];
}

export async function fetchCrmConnection(): Promise<CrmConnectionStatusResponse> {
  const res = await authFetch('/crm/connection');
  if (!res.ok) {
    throw new Error('Não foi possível carregar o status do conector CRM.');
  }
  return res.json() as Promise<CrmConnectionStatusResponse>;
}

export async function fetchPipedriveAuthUrl(): Promise<{ authUrl: string }> {
  const res = await authFetch('/crm/pipedrive/auth-url');
  await throwIfPlanLimitError(res);
  if (res.status === 503 || res.status === 400 || res.status === 403) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'OAuth do Pipedrive não configurado neste ambiente.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível iniciar a conexão com o Pipedrive.');
  }
  return res.json() as Promise<{ authUrl: string }>;
}

export async function connectMockCrm(input?: {
  dryRun?: boolean;
  accountLabel?: string;
}): Promise<CrmConnectionSummary> {
  const res = await authFetch('/crm/mock/connect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input ?? {}),
  });
  if (res.status === 403 || res.status === 400) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível ativar o CRM Demo / Sandbox.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível ativar o CRM Demo.');
  }
  return res.json() as Promise<CrmConnectionSummary>;
}

export async function updateCrmConnection(input: {
  dryRun?: boolean;
  fieldMapping?: CrmFieldMapping;
}): Promise<CrmConnectionSummary> {
  const res = await authFetch('/crm/connection', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (res.status === 400 || res.status === 403 || res.status === 404) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível atualizar a configuração do CRM.',
      ),
    );
  }
  if (!res.ok) {
    throw new Error('Não foi possível salvar a configuração do CRM.');
  }
  return res.json() as Promise<CrmConnectionSummary>;
}

export async function disconnectCrm(): Promise<{ disconnected: boolean }> {
  const res = await authFetch('/crm/connection', { method: 'DELETE' });
  if (!res.ok) {
    throw new Error('Não foi possível desconectar o CRM.');
  }
  return res.json() as Promise<{ disconnected: boolean }>;
}

export async function fetchCrmStages(): Promise<CrmStageOption[]> {
  const res = await authFetch('/crm/stages');
  if (!res.ok) {
    throw new Error('Não foi possível carregar as etapas do funil do CRM.');
  }
  return res.json() as Promise<CrmStageOption[]>;
}

export async function searchCrmDeals(params?: {
  q?: string;
  email?: string;
  limit?: number;
}): Promise<CrmDealSummary[]> {
  const qs = new URLSearchParams();
  if (params?.q) qs.set('q', params.q);
  if (params?.email) qs.set('email', params.email);
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();
  const res = await authFetch(`/crm/deals/search${query ? `?${query}` : ''}`);
  if (!res.ok) {
    throw new Error('Não foi possível buscar negócios no CRM.');
  }
  return res.json() as Promise<CrmDealSummary[]>;
}

export async function fetchActions(params?: {
  meetingId?: string;
  status?: ProposedActionStatus;
  limit?: number;
}): Promise<ActionsListResponse> {
  const qs = new URLSearchParams();
  if (params?.meetingId) qs.set('meetingId', params.meetingId);
  if (params?.status) qs.set('status', params.status);
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();
  const res = await authFetch(`/actions${query ? `?${query}` : ''}`);
  if (!res.ok) {
    throw new Error('Não foi possível carregar a fila de ações.');
  }
  return res.json() as Promise<ActionsListResponse>;
}

export async function generateMeetingActions(
  meetingId: string,
): Promise<{ created: number }> {
  const res = await authFetch(
    `/actions/meetings/${encodeURIComponent(meetingId)}/generate`,
    { method: 'POST' },
  );
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível gerar as ações sugeridas para esta reunião.',
      ),
    );
  }
  return res.json() as Promise<{ created: number }>;
}

export async function updateProposedAction(
  actionId: string,
  input: {
    title?: string;
    targetDealId?: string | null;
    targetDealTitle?: string | null;
    payload?: Record<string, unknown>;
  },
): Promise<ProposedActionItem> {
  const res = await authFetch(`/actions/${encodeURIComponent(actionId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(res, 'Não foi possível editar esta ação.'),
    );
  }
  return res.json() as Promise<ProposedActionItem>;
}

export async function approveProposedActions(input: {
  actionIds: string[];
  targetDealId?: string;
  targetDealTitle?: string;
}): Promise<{ approvedCount: number; items: ProposedActionItem[] }> {
  const res = await authFetch('/actions/approve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  await throwIfPlanLimitError(res);
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível aprovar as ações selecionadas.',
      ),
    );
  }
  return res.json() as Promise<{
    approvedCount: number;
    items: ProposedActionItem[];
  }>;
}

export async function rejectProposedAction(
  actionId: string,
  reason?: string,
): Promise<ProposedActionItem> {
  const res = await authFetch(
    `/actions/${encodeURIComponent(actionId)}/reject`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reason ? { reason } : {}),
    },
  );
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(res, 'Não foi possível rejeitar a ação.'),
    );
  }
  return res.json() as Promise<ProposedActionItem>;
}

export async function retryProposedAction(
  actionId: string,
): Promise<ProposedActionItem> {
  const res = await authFetch(
    `/actions/${encodeURIComponent(actionId)}/retry`,
    { method: 'POST' },
  );
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível reexecutar a ação.',
      ),
    );
  }
  return res.json() as Promise<ProposedActionItem>;
}

export async function undoProposedAction(
  actionId: string,
): Promise<ProposedActionItem> {
  const res = await authFetch(`/actions/${encodeURIComponent(actionId)}/undo`, {
    method: 'POST',
  });
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível desfazer esta ação no CRM.',
      ),
    );
  }
  return res.json() as Promise<ProposedActionItem>;
}

export async function fetchActionAuditLog(
  actionId: string,
): Promise<ActionAuditLogEntry[]> {
  const res = await authFetch(
    `/actions/${encodeURIComponent(actionId)}/audit`,
  );
  if (!res.ok) {
    throw new Error('Não foi possível carregar o histórico de auditoria.');
  }
  return res.json() as Promise<ActionAuditLogEntry[]>;
}

export async function createActionApprovalLink(
  meetingId: string,
): Promise<ApprovalLinkCreatedResponse> {
  const res = await authFetch('/actions/approval-link', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ meetingId }),
  });
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível gerar o link de aprovação 1-toque.',
      ),
    );
  }
  return res.json() as Promise<ApprovalLinkCreatedResponse>;
}

export async function fetchPublicApprovalLink(
  token: string,
): Promise<PublicApprovalLinkContext> {
  const res = await fetch(
    `${API_BASE_URL}/actions/approve-link/${encodeURIComponent(token)}`,
  );
  if (res.status === 404) {
    throw new Error('Link de aprovação inválido ou expirado.');
  }
  if (!res.ok) {
    throw new Error('Não foi possível carregar as ações deste link.');
  }
  return res.json() as Promise<PublicApprovalLinkContext>;
}

export async function searchDealsByApprovalToken(
  token: string,
  q?: string,
): Promise<CrmDealSummary[]> {
  const qs = q ? `?q=${encodeURIComponent(q)}` : '';
  const res = await fetch(
    `${API_BASE_URL}/actions/approve-link/${encodeURIComponent(token)}/deals${qs}`,
  );
  if (!res.ok) {
    throw new Error('Não foi possível buscar negócios no CRM.');
  }
  return res.json() as Promise<CrmDealSummary[]>;
}

export async function submitPublicApprovalLink(
  token: string,
  input: {
    approveActionIds?: string[];
    rejectActionIds?: string[];
    targetDealId?: string;
    targetDealTitle?: string;
  },
): Promise<{
  approvedCount: number;
  rejectedCount: number;
  remainingPending: number;
}> {
  const res = await fetch(
    `${API_BASE_URL}/actions/approve-link/${encodeURIComponent(token)}/submit`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
  );
  await throwIfPlanLimitError(res);
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível processar sua aprovação.',
      ),
    );
  }
  return res.json() as Promise<{
    approvedCount: number;
    rejectedCount: number;
    remainingPending: number;
  }>;
}

// ─── Fase 17: Contas (ProspectAccount), Briefings Pré-Call & SLA ────────────

export interface ProspectAccountItem {
  id: string;
  name: string;
  domain: string | null;
  primaryContactEmail: string | null;
  crmDealId: string | null;
  crmDealTitle: string | null;
  lastMeetingAt: string | null;
  meetingsCount: number;
  verifiedPromisesCount: number;
  briefingsCount: number;
  lastDealStatus: 'HOT' | 'WARM' | 'AT_RISK' | null;
  createdAt: string;
  updatedAt: string;
}

export interface PreCallBriefingSummary {
  headline: string;
  accountContext: string;
  verifiedPromises: Array<{
    text: string;
    verbatimQuote?: string;
    meetingId: string;
    meetingDate: string;
    timestampSeconds?: number;
  }>;
  openObjections: Array<{
    text: string;
    severity?: string;
    meetingId: string;
  }>;
  pendingActions: Array<{
    id: string;
    title: string;
    status: string;
  }>;
  semanticHighlights: Array<{
    content: string;
    meetingId: string;
    startSeconds: number;
  }>;
  suggestedQuestions: string[];
  watchOuts: string[];
}

export interface PreCallBriefingItem {
  id: string;
  organizationId: string;
  prospectAccountId: string;
  userId: string;
  calendarEventId: string | null;
  scheduledFor: string | null;
  summary: PreCallBriefingSummary;
  dispatchedAt: string | null;
  createdAt: string;
  prospectAccount?: { id: string; name: string; domain: string | null };
}

export interface ProspectAccountDossier {
  account: {
    id: string;
    name: string;
    domain: string | null;
    primaryContactEmail: string | null;
    crmDealId: string | null;
    crmDealTitle: string | null;
    lastMeetingAt: string | null;
  };
  meetings: Array<{
    id: string;
    title: string;
    status: MeetingStatus;
    isDemo: boolean;
    scheduledAt: string;
    complianceScore: number | null;
    dealHealth: DealHealth | null;
  }>;
  verifiedPromises: Array<{
    text: string;
    verbatimQuote?: string;
    category?: string;
    riskLevel?: string;
    meetingId: string;
    meetingTitle: string;
    meetingDate: string;
    timestampSeconds?: number;
  }>;
  openObjections: Array<{
    text: string;
    category?: string;
    severity?: string;
    meetingId: string;
    meetingTitle: string;
    timestampSeconds?: number;
  }>;
  pendingActions: Array<{
    id: string;
    title: string;
    status: string;
    type: string;
    meetingId: string;
  }>;
  briefings: PreCallBriefingItem[];
}

export interface SlaPendingAlert {
  meetingId: string;
  title: string;
  sellerName: string;
  prospectAccountName: string | null;
  analyzedAt: string;
  minutesSinceAnalysis: number;
  slaStatus: 'AT_RISK' | 'BREACHED';
  missingNextStep: boolean;
  missingApproval: boolean;
  pendingActionsCount: number;
}

export interface SlaOverviewResponse {
  northStarPct: number;
  totalEvaluated: number;
  metCount: number;
  atRiskCount: number;
  breachedCount: number;
  pendingAlerts: SlaPendingAlert[];
  bySeller?: Array<{
    userId: string;
    sellerName: string;
    total: number;
    met: number;
    breached: number;
    northStarPct: number;
  }>;
}

export async function fetchAccounts(q?: string): Promise<ProspectAccountItem[]> {
  const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
  const res = await authFetch(`/accounts${qs}`);
  if (!res.ok) {
    throw new Error('Não foi possível carregar as contas comerciais.');
  }
  return res.json() as Promise<ProspectAccountItem[]>;
}

export async function createAccount(input: {
  name: string;
  domain?: string;
  primaryContactEmail?: string;
  crmDealTitle?: string;
}): Promise<ProspectAccountItem> {
  const res = await authFetch('/accounts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(res, 'Não foi possível criar a conta.'),
    );
  }
  return res.json() as Promise<ProspectAccountItem>;
}

export async function fetchAccountDossier(
  accountId: string,
): Promise<ProspectAccountDossier> {
  const res = await authFetch(`/accounts/${encodeURIComponent(accountId)}`);
  if (!res.ok) {
    throw new Error('Não foi possível carregar o dossiê da conta.');
  }
  return res.json() as Promise<ProspectAccountDossier>;
}

export async function linkMeetingAccount(
  meetingId: string,
  prospectAccountId: string | null,
): Promise<{ meetingId: string; prospectAccountId: string | null }> {
  const res = await authFetch(
    `/meetings/${encodeURIComponent(meetingId)}/account`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prospectAccountId }),
    },
  );
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível vincular a conta à reunião.',
      ),
    );
  }
  return res.json() as Promise<{
    meetingId: string;
    prospectAccountId: string | null;
  }>;
}

export async function generatePreCallBriefing(input: {
  prospectAccountId: string;
  focusTopic?: string;
  scheduledFor?: string;
}): Promise<PreCallBriefingItem> {
  const res = await authFetch('/briefings/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível gerar o Briefing Pré-Call.',
      ),
    );
  }
  return res.json() as Promise<PreCallBriefingItem>;
}

export async function fetchSlaOverview(): Promise<SlaOverviewResponse> {
  const res = await authFetch('/meetings/sla-overview');
  if (!res.ok) {
    throw new Error('Não foi possível carregar os indicadores de SLA.');
  }
  return res.json() as Promise<SlaOverviewResponse>;
}

export async function seedDemoMeeting(): Promise<{
  alreadyExisted: boolean;
  meetingId: string;
  prospectAccountId: string | null;
}> {
  const res = await authFetch('/meetings/seed-demo', { method: 'POST' });
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível gerar a conta e reunião de demonstração.',
      ),
    );
  }
  return res.json() as Promise<{
    alreadyExisted: boolean;
    meetingId: string;
    prospectAccountId: string | null;
  }>;
}

// ─── Pivô Jurídico (Fase 1): Processos (LegalCase), PDFs, Sigilo & Auditoria ──

export type LegalArea = 'TRABALHISTA' | 'CIVEL' | 'OUTRO';
export type CourtCode =
  | 'TRT_2'
  | 'TRT_15'
  | 'TJSP'
  | 'OUTRO_TRT'
  | 'OUTRO_TJ'
  | 'OUTRO';
export type CasePartySide = 'AUTOR' | 'REU';
export type MediaRetentionPolicy =
  | 'IMMEDIATE_AFTER_TRANSCRIPT'
  | 'HOURS_24'
  | 'DAYS_7'
  | 'DAYS_30'
  | 'DAYS_90';
export type CaseMemberRole = 'OWNER' | 'COLLABORATOR' | 'VIEWER';
export type CaseDocumentType =
  | 'PETICAO_INICIAL'
  | 'CONTESTACAO'
  | 'DECISAO_SANEAMENTO'
  | 'REPLICA'
  | 'ATA_AUDIENCIA'
  | 'OUTRO';
export type CaseDocumentStatus =
  | 'PENDING_UPLOAD'
  | 'EXTRACTING'
  | 'READY'
  | 'NEEDS_OCR'
  | 'FAILED';

export function formatCnj(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 20);
  if (digits.length <= 7) return digits;
  if (digits.length <= 9) return `${digits.slice(0, 7)}-${digits.slice(7)}`;
  if (digits.length <= 13)
    return `${digits.slice(0, 7)}-${digits.slice(7, 9)}.${digits.slice(9)}`;
  if (digits.length <= 14)
    return `${digits.slice(0, 7)}-${digits.slice(7, 9)}.${digits.slice(9, 13)}.${digits.slice(13)}`;
  if (digits.length <= 16)
    return `${digits.slice(0, 7)}-${digits.slice(7, 9)}.${digits.slice(9, 13)}.${digits.slice(13, 14)}.${digits.slice(14)}`;
  return `${digits.slice(0, 7)}-${digits.slice(7, 9)}.${digits.slice(9, 13)}.${digits.slice(13, 14)}.${digits.slice(14, 16)}.${digits.slice(16, 20)}`;
}

export function isValidCnj(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true; // opcional (pré-processual)
  return /^\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}$/.test(formatCnj(trimmed)) &&
    trimmed.replace(/\D/g, '').length === 20;
}

export interface LegalCaseListItem {
  id: string;
  organizationId: string;
  createdByUserId: string;
  cnjNumber: string | null;
  title: string;
  area: LegalArea;
  court: CourtCode;
  representingSide: CasePartySide;
  opposingPartyName: string | null;
  clientPartyName: string | null;
  notes: string | null;
  isSecretJustice: boolean;
  isDemo?: boolean;
  mediaRetentionPolicy: MediaRetentionPolicy;
  createdAt: string;
  updatedAt: string;
  _count: {
    meetings: number;
    documents: number;
    members: number;
  };
}

export interface CaseDocumentClaimItem {
  id: string;
  topic: string;
  summary: string;
  pageNumber: number;
  excerpt: string;
  anchored: boolean;
}

export interface CaseDocumentItem {
  id: string;
  docType: CaseDocumentType;
  title: string;
  fileName: string;
  fileSizeBytes: number | null;
  mimeType: string;
  status: CaseDocumentStatus;
  pageCount: number | null;
  structuredClaims: {
    party: 'AUTOR' | 'REU' | 'JUIZO';
    items: CaseDocumentClaimItem[];
  } | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  latestCompleted?: CaseAnalysisRecord | null;
}

export interface CaseHearingItem {
  id: string;
  title: string;
  hearingLabel: string | null;
  status: MeetingStatus;
  source: MeetingSource;
  mediaType: MediaType;
  mediaPurgedAt: string | null;
  mediaPurgedReason: string | null;
  scheduledAt: string;
  createdAt: string;
  complianceScore: { score: number } | null;
  speakerProgress?: SpeakerProgress;
  humanReviewedSegmentsCount?: number;
}

export interface CaseMemberItem {
  id: string;
  userId: string;
  role: CaseMemberRole;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
  };
}

export interface LegalCaseDetail extends Omit<LegalCaseListItem, '_count'> {
  documents: CaseDocumentItem[];
  meetings: CaseHearingItem[];
  members: CaseMemberItem[];
}

export interface CaseAuditLogItem {
  id: string;
  caseId: string;
  userId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  user: { id: string; name: string; email: string } | null;
}

export async function fetchCases(filters?: {
  area?: LegalArea;
  court?: CourtCode;
  isSecretJustice?: boolean;
  q?: string;
}): Promise<LegalCaseListItem[]> {
  const qs = new URLSearchParams();
  if (filters?.area) qs.set('area', filters.area);
  if (filters?.court) qs.set('court', filters.court);
  if (filters?.isSecretJustice !== undefined) {
    qs.set('isSecretJustice', String(filters.isSecretJustice));
  }
  if (filters?.q?.trim()) qs.set('q', filters.q.trim());
  const query = qs.toString();
  const res = await authFetch(`/cases${query ? `?${query}` : ''}`);
  if (!res.ok) {
    throw new Error('Não foi possível carregar os processos.');
  }
  return res.json() as Promise<LegalCaseListItem[]>;
}

export async function createCase(input: {
  cnjNumber?: string | null;
  title: string;
  area?: LegalArea;
  court?: CourtCode;
  representingSide?: CasePartySide;
  opposingPartyName?: string | null;
  clientPartyName?: string | null;
  notes?: string | null;
  isSecretJustice?: boolean;
  mediaRetentionPolicy?: MediaRetentionPolicy;
}): Promise<LegalCaseListItem> {
  const res = await authFetch('/cases', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(res, 'Não foi possível criar o processo.'),
    );
  }
  return res.json() as Promise<LegalCaseListItem>;
}

export async function fetchCaseById(caseId: string): Promise<LegalCaseDetail> {
  const res = await authFetch(`/cases/${encodeURIComponent(caseId)}`);
  if (res.status === 403) {
    throw new Error(
      'Processo sob Segredo de Justiça. Você não tem autorização para acessá-lo.',
    );
  }
  if (res.status === 404) {
    throw new Error('Processo não encontrado.');
  }
  if (!res.ok) {
    throw new Error('Não foi possível carregar o dossiê do processo.');
  }
  return res.json() as Promise<LegalCaseDetail>;
}

export async function updateCase(
  caseId: string,
  input: Partial<{
    cnjNumber: string | null;
    title: string;
    area: LegalArea;
    court: CourtCode;
    representingSide: CasePartySide;
    opposingPartyName: string | null;
    clientPartyName: string | null;
    notes: string | null;
    isSecretJustice: boolean;
    mediaRetentionPolicy: MediaRetentionPolicy;
  }>,
): Promise<LegalCaseListItem> {
  const res = await authFetch(`/cases/${encodeURIComponent(caseId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível atualizar o processo.',
      ),
    );
  }
  return res.json() as Promise<LegalCaseListItem>;
}

export interface DeletionCertificate {
  certificateId: string;
  deletedAtUtc: string;
  requestedBy: {
    userId: string;
    name: string;
    email: string;
  };
  organizationId: string;
  caseReference: {
    caseId: string;
    cnjNumber: string;
    wasSecretJustice: boolean;
  };
  scopeDeleted: {
    s3ObjectsDeleted: number;
    documentsDeleted: number;
    hearingsDeleted: number;
    vectorChunksDeleted: number;
    analysesDeleted: number;
  };
  residualPolicies: string;
  integrityHashSha256: string;
}

export async function refreshMeetingMediaUrl(meetingId: string): Promise<{
  meetingId: string;
  mediaUrl: string;
  mediaType: 'VIDEO' | 'AUDIO';
  mediaMimeType: string | null;
  expiresInSeconds: number;
}> {
  const res = await authFetch(
    `/meetings/${encodeURIComponent(meetingId)}/media-url`,
  );
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível renovar o link temporário da mídia.',
      ),
    );
  }
  return res.json() as Promise<{
    meetingId: string;
    mediaUrl: string;
    mediaType: 'VIDEO' | 'AUDIO';
    mediaMimeType: string | null;
    expiresInSeconds: number;
  }>;
}

export async function deleteCase(caseId: string): Promise<{
  deleted: boolean;
  s3ObjectsDeleted: number;
  deletedHearingsCount: number;
  deletedDocumentsCount: number;
  deletionCertificate?: DeletionCertificate;
}> {
  const res = await authFetch(`/cases/${encodeURIComponent(caseId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível excluir o processo.',
      ),
    );
  }
  return res.json() as Promise<{
    deleted: boolean;
    s3ObjectsDeleted: number;
    deletedHearingsCount: number;
    deletedDocumentsCount: number;
    deletionCertificate?: DeletionCertificate;
  }>;
}

export async function addCaseMember(
  caseId: string,
  input: { userId: string; role?: CaseMemberRole },
): Promise<CaseMemberItem> {
  const res = await authFetch(`/cases/${encodeURIComponent(caseId)}/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível adicionar o membro ao processo.',
      ),
    );
  }
  return res.json() as Promise<CaseMemberItem>;
}

export async function removeCaseMember(
  caseId: string,
  memberUserId: string,
): Promise<{ removed: boolean }> {
  const res = await authFetch(
    `/cases/${encodeURIComponent(caseId)}/members/${encodeURIComponent(memberUserId)}`,
    { method: 'DELETE' },
  );
  if (!res.ok) {
    throw new Error('Não foi possível remover o membro do processo.');
  }
  return res.json() as Promise<{ removed: boolean }>;
}

export async function fetchCaseAuditLogs(
  caseId: string,
  limit = 50,
): Promise<CaseAuditLogItem[]> {
  const res = await authFetch(
    `/cases/${encodeURIComponent(caseId)}/audit-logs?limit=${limit}`,
  );
  if (!res.ok) {
    throw new Error('Não foi possível carregar o log de auditoria.');
  }
  return res.json() as Promise<CaseAuditLogItem[]>;
}

export async function requestCaseDocumentUploadUrl(
  caseId: string,
  input: {
    docType: CaseDocumentType;
    title: string;
    fileName: string;
    fileSizeBytes: number;
    mimeType?: string;
  },
): Promise<{
  documentId: string;
  uploadUrl: string;
  s3Key: string;
  contentType: string;
  expiresInSeconds: number;
  requiredHeaders: Record<string, string>;
}> {
  const res = await authFetch(
    `/cases/${encodeURIComponent(caseId)}/documents/upload-url`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
  );
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível iniciar o envio do PDF.',
      ),
    );
  }
  return res.json() as Promise<{
    documentId: string;
    uploadUrl: string;
    s3Key: string;
    contentType: string;
    expiresInSeconds: number;
    requiredHeaders: Record<string, string>;
  }>;
}

export async function confirmCaseDocumentUpload(
  caseId: string,
  docId: string,
): Promise<CaseDocumentItem> {
  const res = await authFetch(
    `/cases/${encodeURIComponent(caseId)}/documents/${encodeURIComponent(docId)}/confirm`,
    { method: 'POST' },
  );
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível processar o PDF enviado.',
      ),
    );
  }
  return res.json() as Promise<CaseDocumentItem>;
}

export async function fetchCaseDocumentDownloadUrl(
  caseId: string,
  docId: string,
): Promise<{ downloadUrl: string; fileName: string }> {
  const res = await authFetch(
    `/cases/${encodeURIComponent(caseId)}/documents/${encodeURIComponent(docId)}/download-url`,
  );
  if (!res.ok) {
    throw new Error('Não foi possível gerar link de download do PDF.');
  }
  return res.json() as Promise<{ downloadUrl: string; fileName: string }>;
}

export async function deleteCaseDocument(
  caseId: string,
  docId: string,
): Promise<{ deleted: boolean }> {
  const res = await authFetch(
    `/cases/${encodeURIComponent(caseId)}/documents/${encodeURIComponent(docId)}`,
    { method: 'DELETE' },
  );
  if (!res.ok) {
    throw new Error('Não foi possível excluir a peça processual.');
  }
  return res.json() as Promise<{ deleted: boolean }>;
}

export async function linkMeetingToCase(
  meetingId: string,
  input: { caseId?: string | null; hearingLabel?: string | null },
): Promise<{ id: string; caseId: string | null; hearingLabel: string | null }> {
  const res = await authFetch(
    `/meetings/${encodeURIComponent(meetingId)}/case`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
  );
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível vincular a audiência ao processo.',
      ),
    );
  }
  return res.json() as Promise<{
    id: string;
    caseId: string | null;
    hearingLabel: string | null;
  }>;
}

// ─── Fase 2: Rotulação de Depoentes, Edição Inline & Conferência Humana ───

export type SpeakerLegalRole =
  | 'JUIZ'
  | 'ADVOGADO_AUTOR'
  | 'ADVOGADO_REU'
  | 'RECLAMANTE_AUTOR'
  | 'PREPOSTO_REU'
  | 'TESTEMUNHA_AUTOR'
  | 'TESTEMUNHA_REU'
  | 'INFORMANTE'
  | 'PERITO'
  | 'MINISTERIO_PUBLICO'
  | 'OUTRO';

export type EvidentiaryWeight =
  | 'CONFESSION_CAPABLE'
  | 'STANDARD_WITNESS'
  | 'REDUCED'
  | 'TECHNICAL'
  | 'NEUTRAL';

export interface SpeakerLabelEntry {
  name?: string;
  role: SpeakerLegalRole;
  evidentiaryWeight: EvidentiaryWeight;
  notes?: string;
}

export type SpeakerLabelsMap = Record<string, SpeakerLabelEntry>;

export interface SpeakerSampleSnippet {
  segmentId: string;
  startSeconds: number;
  endSeconds: number;
  text: string;
}

export interface SpeakerSample {
  speakerKey: string;
  segmentCount: number;
  totalDurationSeconds: number;
  sampleSegmentId: string;
  sampleStartSeconds: number;
  sampleEndSeconds: number;
  sampleText: string;
  fallbackSample: SpeakerSampleSnippet | null;
  label: {
    name?: string;
    role?: SpeakerLegalRole;
    evidentiaryWeight?: EvidentiaryWeight;
    notes?: string;
  } | null;
}

export interface SpeakerProgress {
  totalSpeakers: number;
  labeledSpeakers: number;
}

export interface CitationReviewEntry {
  verified: boolean;
  reviewedByUserId: string;
  reviewedByName: string;
  reviewedAt: string;
}

export type CitationReviewsMap = Record<string, CitationReviewEntry>;

export async function updateMeetingSpeakers(
  meetingId: string,
  speakers: Record<
    string,
    { name?: string; role: SpeakerLegalRole; notes?: string }
  >,
): Promise<{
  meetingId: string;
  speakerLabels: SpeakerLabelsMap | null;
  speakerSamples: SpeakerSample[];
  speakerProgress: SpeakerProgress;
}> {
  const res = await authFetch(
    `/meetings/${encodeURIComponent(meetingId)}/speakers`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ speakers }),
    },
  );
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível salvar os depoentes identificados.',
      ),
    );
  }
  return res.json() as Promise<{
    meetingId: string;
    speakerLabels: SpeakerLabelsMap | null;
    speakerSamples: SpeakerSample[];
    speakerProgress: SpeakerProgress;
  }>;
}

export async function updateTranscriptSegment(
  meetingId: string,
  segmentId: string,
  input: {
    text?: string;
    restoreOriginal?: boolean;
    markReviewed?: boolean;
  },
): Promise<{
  meetingId: string;
  segment: TranscriptSegment;
  transcriptEditsCount: number;
  humanReviewedSegmentsCount: number;
}> {
  const res = await authFetch(
    `/meetings/${encodeURIComponent(meetingId)}/segments/${encodeURIComponent(segmentId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
  );
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível atualizar o trecho da transcrição.',
      ),
    );
  }
  return res.json() as Promise<{
    meetingId: string;
    segment: TranscriptSegment;
    transcriptEditsCount: number;
    humanReviewedSegmentsCount: number;
  }>;
}

export async function reviewMeetingCitation(
  meetingId: string,
  input: { citationKey: string; verified: boolean },
): Promise<{
  meetingId: string;
  citationKey: string;
  review: CitationReviewEntry;
  citationReviews: CitationReviewsMap;
}> {
  const res = await authFetch(
    `/meetings/${encodeURIComponent(meetingId)}/citations/review`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
  );
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível registrar a conferência da citação.',
      ),
    );
  }
  return res.json() as Promise<{
    meetingId: string;
    citationKey: string;
    review: CitationReviewEntry;
    citationReviews: CitationReviewsMap;
  }>;
}

// ─── Fase 3: Motor Jurídico de Prova Oral (Análise Cruzada Multi-Vídeo × PDFs) ───

export interface LegalThesisTemplate {
  key: string;
  title: string;
  area: LegalArea;
  summary: string;
  criteria: string[];
}

export type FindingCategory =
  | 'POSSIVEL_CONTRADICAO'
  | 'DIVERGENCIA_TEMPORAL'
  | 'DIVERGENCIA_NUMERICA'
  | 'ADMISSAO_RELEVANTE'
  | 'INFORMACAO_COMPLEMENTAR'
  | 'CONTEXTO_INSUFICIENTE';

export interface ForensicContextSegment {
  segmentId: string;
  speakerLabel: string;
  timestampSeconds: number;
  text: string;
}

export interface VerifiedVideoQuote {
  anchored: boolean;
  meetingId: string;
  hearingLabel: string;
  segmentIds: string[];
  startSeconds: number;
  endSeconds: number;
  verbatimQuote: string;
  actualSegmentText?: string;
  originalAiSegmentText?: string;
  prevSegment?: ForensicContextSegment | null;
  nextSegment?: ForensicContextSegment | null;
  prevSegmentText?: string | null;
  nextSegmentText?: string | null;
  speakerKey: string;
  speakerName?: string;
  speakerRole?: SpeakerLegalRole;
  evidentiaryWeight: EvidentiaryWeight;
}

export interface VerifiedDocumentContradiction {
  id: string;
  contradictionType:
    | 'POSSIVEL_CONFISSAO'
    | 'CONTRADICAO_PECA'
    | 'ADMISSAO_FAVORAVEL';
  findingCategory?: FindingCategory;
  divergenceReason?: string;
  isPotentialConfession: boolean;
  severity: 'ALTA' | 'MEDIA' | 'BAIXA';
  explanation: string;
  videoQuote: VerifiedVideoQuote;
  prevSegmentText?: string | null;
  nextSegmentText?: string | null;
  documentId: string;
  documentTitle: string;
  docType: string;
  documentPage: number;
  documentExcerpt: string;
  actualDocumentText?: string;
  documentAnchored: boolean;
  evidentiaryWarning?: string;
}

export interface VerifiedWitnessContradiction {
  id: string;
  topic: string;
  findingCategory?: FindingCategory;
  divergenceReason?: string;
  severity: 'ALTA' | 'MEDIA' | 'BAIXA';
  explanation: string;
  statementA: VerifiedVideoQuote;
  statementB: VerifiedVideoQuote;
  evidentiaryWarning?: string;
}

export interface VerifiedThesisCriterionResult {
  id: string;
  criterion: string;
  status: 'POSSIVEL_CONFISSAO' | 'PROVADO' | 'CONTRADITO' | 'NAO_ABORDADO';
  summary: string;
  evidences: VerifiedVideoQuote[];
  evidentiaryWarning?: string;
}

export interface VerifiedThesisMatrixItem {
  thesisKey: string;
  thesisTitle: string;
  criteria: VerifiedThesisCriterionResult[];
}

export interface VerifiedProceduralIncident {
  id: string;
  type:
    | 'CONTRADITA'
    | 'PROTESTO'
    | 'INDEFERIMENTO_PERGUNTA'
    | 'CERCEAMENTO_DEFESA'
    | 'PELA_ORDEM'
    | 'SUSPEICAO_IMPEDIMENTO'
    | 'ACAREACAO'
    | 'COMPROMISSO_LEGAL';
  label: string;
  meetingId: string;
  hearingLabel: string;
  segmentId: string;
  startSeconds: number;
  endSeconds: number;
  speakerKey: string;
  speakerName?: string;
  speakerRole?: SpeakerLegalRole;
  verbatimQuote: string;
}

export interface VerifiedCaseAnalysisResult {
  executiveOverview: string;
  documentContradictions: VerifiedDocumentContradiction[];
  witnessContradictions: VerifiedWitnessContradiction[];
  thesisMatrix: VerifiedThesisMatrixItem[];
  proceduralIncidents: VerifiedProceduralIncident[];
  stats: {
    meetingsAnalyzed: number;
    documentsAnalyzed: number;
    totalAnchoredFindings: number;
    potentialConfessionsCount: number;
    witnessContradictionsCount: number;
    proceduralIncidentsCount: number;
    discardedUnanchoredCount: number;
    discardReasons?: {
      unanchored: number;
      negationMismatch: number;
      numericMismatch: number;
      quantifierMismatch?: number;
      speakerRoleMismatch?: number;
      pdfUnanchored?: number;
      pdfNegationMismatch?: number;
      pdfNumericMismatch?: number;
      pdfQuantifierMismatch?: number;
      missingSegment: number;
    };
    totalTranscriptChars?: number;
    transcriptCoveragePct?: number;
    mapBlocksProcessed?: number;
    usedMapReduce?: boolean;
    ragChunksUsed?: number;
    ragMode?: 'PGVECTOR' | 'LEXICAL_FALLBACK';
    modelTier?: 'STANDARD' | 'ENTERPRISE';
  };
}

export interface FindingReviewEntry {
  verified: boolean;
  reviewedByUserId: string;
  reviewedByName: string;
  reviewedAt: string;
  note?: string;
}

export type FindingReviewsMap = Record<string, FindingReviewEntry>;

export interface CaseAnalysisRecord {
  id: string;
  organizationId: string;
  caseId: string;
  createdByUserId: string;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  modelId: string | null;
  selectedTheses: Array<{
    key: string;
    title: string;
    area: LegalArea;
    criteria: string[];
  }>;
  customPoints: string | null;
  result: VerifiedCaseAnalysisResult | null;
  findingReviews: FindingReviewsMap | null;
  discardedUnanchoredCount: number;
  inputTokens: number | null;
  outputTokens: number | null;
  durationMs: number | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  latestCompleted?: CaseAnalysisRecord | null;
}

function formatSecMmSs(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatForensicCitation(
  quote: {
    verbatimQuote: string;
    speakerKey: string;
    speakerName?: string;
    speakerRole?: SpeakerLegalRole;
    hearingLabel: string;
    startSeconds: number;
    endSeconds: number;
  },
  options?: { isHumanVerified?: boolean },
): string {
  const who = quote.speakerName
    ? `${quote.speakerName}${quote.speakerRole ? ` (${quote.speakerRole})` : ''}`
    : quote.speakerRole || quote.speakerKey;
  const range = `[${formatSecMmSs(quote.startSeconds)} – ${formatSecMmSs(quote.endSeconds)}]`;
  const prefix = options?.isHumanVerified ? '' : '[REVISAR ÁUDIO] ';
  return `${prefix}"${quote.verbatimQuote}" — ${who}, ${quote.hearingLabel} ${range}`;
}

export async function fetchLegalTheses(
  area?: LegalArea,
): Promise<LegalThesisTemplate[]> {
  const qs = area ? `?area=${encodeURIComponent(area)}` : '';
  const res = await authFetch(`/cases/theses${qs}`);
  if (!res.ok) {
    throw new Error('Não foi possível carregar o catálogo de teses jurídicas.');
  }
  return res.json() as Promise<LegalThesisTemplate[]>;
}

export async function fetchLatestCaseAnalysis(
  caseId: string,
): Promise<CaseAnalysisRecord | null> {
  const res = await authFetch(
    `/cases/${encodeURIComponent(caseId)}/analyses/latest`,
  );
  if (!res.ok) {
    throw new Error('Não foi possível carregar a análise probatória.');
  }
  const text = await res.text();
  return text ? (JSON.parse(text) as CaseAnalysisRecord) : null;
}

export async function runCaseAnalysis(
  caseId: string,
  input: { thesisKeys: string[]; customPoints?: string },
): Promise<CaseAnalysisRecord> {
  const res = await authFetch(
    `/cases/${encodeURIComponent(caseId)}/analyses`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
  );
  await throwIfPlanLimitError(res);
  if (!res.ok && res.status !== 202) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível executar a análise cruzada do processo.',
      ),
    );
  }
  return res.json() as Promise<CaseAnalysisRecord>;
}

export async function reviewCaseAnalysisFinding(
  caseId: string,
  analysisId: string,
  findingId: string,
  input: { verified: boolean; note?: string },
): Promise<{
  analysisId: string;
  findingId: string;
  review: FindingReviewEntry;
  findingReviews: FindingReviewsMap;
}> {
  const res = await authFetch(
    `/cases/${encodeURIComponent(caseId)}/analyses/${encodeURIComponent(analysisId)}/findings/${encodeURIComponent(findingId)}/review`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
  );
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível registrar a conferência do achado.',
      ),
    );
  }
  return res.json() as Promise<{
    analysisId: string;
    findingId: string;
    review: FindingReviewEntry;
    findingReviews: FindingReviewsMap;
  }>;
}

// ─── Fase 4: Exportação Forense (.docx) & Processo Trabalhista Demo ───

export interface ExportCaseDocxOptions {
  analysisId?: string;
  exportJustification?: string;
  onlyVerifiedFindings?: boolean;
  includeDocumentContradictions?: boolean;
  includeWitnessContradictions?: boolean;
  includeThesisMatrix?: boolean;
  includeIncidents?: boolean;
  includeFullTranscript?: boolean;
  onlyReviewedSegments?: boolean;
}

export async function exportCaseDocx(
  caseId: string,
  options: ExportCaseDocxOptions = {},
): Promise<{ blob: Blob; fileName: string }> {
  const res = await authFetch(
    `/cases/${encodeURIComponent(caseId)}/export-docx`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options),
    },
  );
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível gerar o Caderno de Prova (.docx).',
      ),
    );
  }

  const disposition = res.headers.get('content-disposition') ?? '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const fileName = match?.[1]?.trim() || 'caderno-prova.docx';
  const blob = await res.blob();
  return { blob, fileName };
}

export async function seedDemoCase(): Promise<{
  caseId: string;
  created: boolean;
}> {
  const res = await authFetch('/cases/seed-demo', {
    method: 'POST',
  });
  if (!res.ok) {
    throw new Error(
      await readFriendlyErrorMessage(
        res,
        'Não foi possível carregar o Processo Demo (TRT-15).',
      ),
    );
  }
  return res.json() as Promise<{ caseId: string; created: boolean }>;
}
