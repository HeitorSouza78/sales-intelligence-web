import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  __resetRefreshLockForTests,
  approveProposedActions,
  confirmAudioUpload,
  confirmCaseDocumentUpload,
  connectMockCrm,
  createActionApprovalLink,
  createBillingPortalSession,
  createCase,
  createCheckoutSession,
  createCreditPackCheckout,
  createOrganizationInvite,
  createPlaybook,
  createRoleplaySession,
  createWebhook,
  deleteCase,
  deleteMeeting,
  deletePlaybook,
  deleteRoleplaySession,
  deleteWebhook,
  disconnectCalendar,
  dispatchMeetingBot,
  exportCaseDocx,
  fetchAccounts,
  fetchActions,
  fetchBillingStatus,
  fetchCalendarAuthUrl,
  fetchCalendarStatus,
  fetchCases,
  fetchCoachingOverview,
  fetchCrmConnection,
  fetchLatestCaseAnalysis,
  fetchLegalTheses,
  fetchMeetingById,
  fetchMeetings,
  fetchOrganization,
  fetchOrganizationMembers,
  fetchPlaybooks,
  fetchRoleplayScenarios,
  fetchRoleplaySessions,
  fetchSlaOverview,
  fetchWebhookDeliveries,
  fetchWebhooks,
  finishRoleplaySession,
  formatCnj,
  formatForensicCitation,
  generateFollowUpEmail,
  generatePreCallBriefing,
  importMeetingFromUrl,
  isValidCnj,
  linkMeetingAccount,
  linkMeetingToCase,
  loginUser,
  logoutUser,
  PlanLimitError,
  previewOrganizationInvite,
  refreshMeetingMediaUrl,
  registerUser,
  removeOrganizationMember,
  reprocessMeeting,
  requestAudioUploadUrl,
  requestCaseDocumentUploadUrl,
  requestUploadUrl,
  retryWebhookDelivery,
  reviewCaseAnalysisFinding,
  reviewMeetingCitation,
  revokeOrganizationInvite,
  runCaseAnalysis,
  seedDemoCase,
  sendRoleplayMessage,
  syncCalendar,
  testWebhook,
  undoProposedAction,
  updateCalendarPreferences,
  updateMeetingSpeakers,
  updateMemberRole,
  updateOrganization,
  updateOrganizationPrivacy,
  updatePlaybook,
  updateTranscriptSegment,
  updateWebhook,
  uploadVideoToS3,
} from './api';
import {
  AUTH_SESSION_EXPIRED_EVENT,
  AUTH_TOKEN_UPDATED_EVENT,
  clearAuthTokens,
  getAccessToken,
  setAccessToken,
} from './authStorage';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('api client & HttpOnly cookie single-flight refresh interceptor', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    clearAuthTokens(false);
    __resetRefreshLockForTests();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('envia Authorization: Bearer e credentials: include em requisições paginadas', async () => {
    setAccessToken('access-1');
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ items: [], nextCursor: null }),
    );

    const result = await fetchMeetings({ limit: 20, cursor: 'm-prev' });

    expect(result).toEqual({ items: [], nextCursor: null });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/meetings?limit=20&cursor=m-prev');
    expect(init?.credentials).toBe('include');
    const headers = new Headers(init?.headers);
    expect(headers.get('Authorization')).toBe('Bearer access-1');
  });

  it('renova o token automaticamente via cookie HttpOnly após 401 e repete a requisição', async () => {
    setAccessToken('expired-access');
    const updatedSpy = vi.fn();
    window.addEventListener(AUTH_TOKEN_UPDATED_EVENT, updatedSpy);

    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(
        jsonResponse({
          accessToken: 'fresh-access',
          tokenType: 'Bearer',
          expiresIn: 900,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          items: [{ id: 'm1', title: 'Call', status: 'COMPLETED', createdAt: '' }],
          nextCursor: null,
        }),
      );

    const page = await fetchMeetings();

    window.removeEventListener(AUTH_TOKEN_UPDATED_EVENT, updatedSpy);
    expect(page.items).toHaveLength(1);
    expect(getAccessToken()).toBe('fresh-access');
    expect(updatedSpy).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const [refreshUrl, refreshInit] = fetchMock.mock.calls[1];
    expect(String(refreshUrl)).toMatch(/\/auth\/refresh$/);
    expect(refreshInit?.credentials).toBe('include');

    const [, retryInit] = fetchMock.mock.calls[2];
    expect(new Headers(retryInit?.headers).get('Authorization')).toBe(
      'Bearer fresh-access',
    );
  });

  it('concorrência (trava single-flight): 3 chamadas 401 simultâneas disparam apenas 1 POST /auth/refresh', async () => {
    setAccessToken('expired-access');

    let refreshCallCount = 0;
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        refreshCallCount += 1;
        await new Promise((r) => setTimeout(r, 15));
        return jsonResponse({
          accessToken: 'fresh-access',
          tokenType: 'Bearer',
          expiresIn: 900,
        });
      }

      const auth = new Headers(init?.headers).get('Authorization');
      if (auth === 'Bearer expired-access') {
        return new Response(null, { status: 401 });
      }
      if (auth === 'Bearer fresh-access') {
        return jsonResponse({ items: [], nextCursor: null });
      }
      return new Response(null, { status: 401 });
    });

    const results = await Promise.all([
      fetchMeetings(),
      fetchMeetings(),
      fetchMeetings(),
    ]);

    expect(refreshCallCount).toBe(1);
    expect(results).toEqual([
      { items: [], nextCursor: null },
      { items: [], nextCursor: null },
      { items: [], nextCursor: null },
    ]);
    expect(getAccessToken()).toBe('fresh-access');
  });

  it('limpa o token em memória e dispara si:session-expired quando o refresh falha', async () => {
    setAccessToken('expired-access');
    const expiredSpy = vi.fn();
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, expiredSpy);

    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));

    await expect(fetchMeetings()).rejects.toThrow(
      'Sua sessão expirou. Faça login novamente.',
    );

    window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, expiredSpy);
    expect(getAccessToken()).toBeNull();
    expect(expiredSpy).toHaveBeenCalledTimes(1);
  });

  it('logoutUser envia POST /auth/logout com credentials: include e limpa o token em memória', async () => {
    setAccessToken('access-1');
    const expiredSpy = vi.fn();
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, expiredSpy);
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await logoutUser();

    window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, expiredSpy);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/auth\/logout$/),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        headers: { Authorization: 'Bearer access-1' },
      }),
    );
    expect(getAccessToken()).toBeNull();
    expect(expiredSpy).toHaveBeenCalledTimes(1);
  });

  it('loginUser e registerUser enviam credentials: include e armazenam accessToken apenas em memória', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          user: {
            id: 'u1',
            name: 'Ana',
            email: 'ana@empresa.com',
            role: 'SELLER',
            plan: 'BASIC',
            createdAt: '2026-11-19T00:00:00Z',
          },
          accessToken: 'acc-reg',
          tokenType: 'Bearer',
          expiresIn: 900,
        },
        201,
      ),
    );

    const reg = await registerUser({
      name: 'Ana',
      email: 'ana@empresa.com',
      password: 'Password123',
    });
    expect(reg.user.email).toBe('ana@empresa.com');
    expect(getAccessToken()).toBe('acc-reg');
    expect(sessionStorage.length).toBe(0);
    expect(fetchMock.mock.calls[0]?.[1]?.credentials).toBe('include');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ message: 'Conflict stack trace xyz' }, 409),
    );
    await expect(
      registerUser({
        name: 'Ana',
        email: 'ana@empresa.com',
        password: 'Password123',
      }),
    ).rejects.toThrow('Este e-mail já está cadastrado.');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ message: 'Credenciais inválidas' }, 401),
    );
    await expect(
      loginUser({ email: 'ana@empresa.com', password: 'Wrong123' }),
    ).rejects.toThrow('E-mail ou senha inválidos.');
  });

  it('fetchMeetingById, deleteMeeting, reprocessMeeting e requestUploadUrl funcionam corretamente', async () => {
    setAccessToken('access-1');
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ message: 'Meeting secret UUID not found' }, 404),
    );
    await expect(fetchMeetingById('123')).rejects.toThrow(
      'Audiência não encontrada ou sem permissão de acesso.',
    );

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 413 }));
    await expect(requestUploadUrl('Reunião', 9999999999)).rejects.toThrow(
      'O arquivo selecionado ultrapassa o limite de 2 GB.',
    );

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(deleteMeeting('m-1')).resolves.toBeUndefined();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        meetingId: 'm-1',
        status: 'PENDING',
        mode: 'retriggered',
      }),
    );
    const reprocessed = await reprocessMeeting('m-1');
    expect(reprocessed.mode).toBe('retriggered');
  });

  it('uploadVideoToS3 envia x-amz-meta-plan quando requiredHeaders é retornado pela API', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 200 }));
    const file = new File(['mp4-bytes'], 'call.mp4', { type: 'video/mp4' });

    await uploadVideoToS3('https://s3.example/presigned', file, 'video/mp4', {
      'Content-Type': 'video/mp4',
      'x-amz-meta-plan': 'ENTERPRISE',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://s3.example/presigned',
      expect.objectContaining({
        method: 'PUT',
        headers: {
          'Content-Type': 'video/mp4',
          'x-amz-meta-plan': 'ENTERPRISE',
        },
        body: file,
      }),
    );
  });

  it('webhooks API: lista, cria (com secret), atualiza, testa e exclui endpoints autenticados', async () => {
    setAccessToken('access-1');

    fetchMock.mockResolvedValueOnce(
      jsonResponse([
        {
          id: 'wh-1',
          name: 'Zapier CRM',
          url: 'https://hooks.zapier.com/hooks/catch/1/2/',
          secretPreview: 'whsec_...abcd',
          events: ['MEETING_COMPLETED'],
          complianceThreshold: 70,
          isActive: true,
          createdAt: '2026-12-01T10:00:00Z',
          updatedAt: '2026-12-01T10:00:00Z',
          deliveries: [],
        },
      ]),
    );
    const list = await fetchWebhooks();
    expect(list).toHaveLength(1);

    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          id: 'wh-2',
          name: 'Slack Alerta',
          url: 'https://hooks.slack.com/services/T/B/X',
          secret: 'f'.repeat(64),
          secretPreview: 'whsec_...ffff',
          events: ['LOW_COMPLIANCE_ALERT'],
          complianceThreshold: 65,
          isActive: true,
          createdAt: '2026-12-01T10:05:00Z',
          updatedAt: '2026-12-01T10:05:00Z',
        },
        201,
      ),
    );
    const created = await createWebhook({
      name: 'Slack Alerta',
      url: 'https://hooks.slack.com/services/T/B/X',
      events: ['LOW_COMPLIANCE_ALERT'],
      complianceThreshold: 65,
    });
    expect(created.secret).toBe('f'.repeat(64));

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: 'wh-2',
        name: 'Slack Alerta',
        url: 'https://hooks.slack.com/services/T/B/X',
        secretPreview: 'whsec_...ffff',
        events: ['LOW_COMPLIANCE_ALERT'],
        complianceThreshold: 65,
        isActive: false,
        createdAt: '2026-12-01T10:05:00Z',
        updatedAt: '2026-12-01T10:06:00Z',
      }),
    );
    const updated = await updateWebhook('wh-2', { isActive: false });
    expect(updated.isActive).toBe(false);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        deliveryId: 'del-1',
        event: 'WEBHOOK_TEST',
        success: true,
        statusCode: 200,
        errorMessage: null,
        durationMs: 142,
      }),
    );
    const testResult = await testWebhook('wh-2');
    expect(testResult.success).toBe(true);

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(deleteWebhook('wh-2')).resolves.toBeUndefined();
  });

  it('traduz erros crus de rede (Failed to fetch) para mensagem amigável em português', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(
      loginUser({ email: 'ana@empresa.com', password: 'Password123' }),
    ).rejects.toThrow(
      'Não foi possível conectar ao servidor. Verifique sua conexão ou tente novamente em instantes.',
    );
  });

  it('organization API & filtro userId: gerencia organização, membros, convites e filtro por vendedor', async () => {
    setAccessToken('access-1');

    // fetchMeetings com filtro userId
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ items: [], nextCursor: null }),
    );
    await fetchMeetings({ limit: 20, userId: 'seller-1' });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      '/meetings?limit=20&userId=seller-1',
    );

    // GET /organization
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: 'org-1',
        name: 'Acme Sales',
        plan: 'BASIC',
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-01T00:00:00Z',
        _count: { users: 2 },
      }),
    );
    const org = await fetchOrganization();
    expect(org.name).toBe('Acme Sales');

    // PATCH /organization
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ ...org, name: 'Acme Enterprise' }),
    );
    const updatedOrg = await updateOrganization('Acme Enterprise');
    expect(updatedOrg.name).toBe('Acme Enterprise');

    // GET /organization/members
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ members: [], pendingInvites: [] }),
    );
    const team = await fetchOrganizationMembers();
    expect(team.members).toEqual([]);

    // POST /organization/invites
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          id: 'inv-1',
          email: 'novo@acme.com',
          role: 'SELLER',
          expiresAt: '2026-12-10T00:00:00Z',
          inviteToken: 'tok-123',
          inviteUrl: 'https://app.example/register?invite=tok-123',
        },
        201,
      ),
    );
    const inv = await createOrganizationInvite({
      email: 'novo@acme.com',
      role: 'SELLER',
    });
    expect(inv.inviteUrl).toContain('tok-123');

    // GET /organization/invites/preview
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        organizationName: 'Acme Enterprise',
        email: 'novo@acme.com',
        role: 'SELLER',
        expiresAt: '2026-12-10T00:00:00Z',
      }),
    );
    const preview = await previewOrganizationInvite('tok-123');
    expect(preview.organizationName).toBe('Acme Enterprise');

    // PATCH /organization/members/:id/role
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: 'u-2',
        name: 'Carlos',
        email: 'carlos@acme.com',
        role: 'MANAGER',
        createdAt: '2026-12-01T00:00:00Z',
        meetingsCount: 4,
      }),
    );
    const promoted = await updateMemberRole('u-2', 'MANAGER');
    expect(promoted.role).toBe('MANAGER');

    // DELETE invite & member
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(revokeOrganizationInvite('inv-1')).resolves.toBeUndefined();

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(removeOrganizationMember('u-2')).resolves.toBeUndefined();
  });

  it('playbooks API, upload com playbookId e generateFollowUpEmail funcionam corretamente', async () => {
    setAccessToken('access-1');

    const samplePlaybook = {
      id: 'pb-1',
      organizationId: 'org-1',
      name: 'SPIN Selling',
      methodology: 'SPIN' as const,
      description: 'Discovery B2B',
      criteria: [
        { id: 'c1', title: 'Situação', question: 'Mapeou cenário?', weight: 4 },
      ],
      isDefault: true,
      isActive: true,
      createdAt: '2026-12-07T10:00:00Z',
      updatedAt: '2026-12-07T10:00:00Z',
    };

    fetchMock.mockResolvedValueOnce(jsonResponse([samplePlaybook]));
    const list = await fetchPlaybooks();
    expect(list).toHaveLength(1);
    expect(list[0].methodology).toBe('SPIN');

    fetchMock.mockResolvedValueOnce(jsonResponse(samplePlaybook, 201));
    const created = await createPlaybook({
      name: 'SPIN Selling',
      methodology: 'SPIN',
      criteria: samplePlaybook.criteria,
      isDefault: true,
    });
    expect(created.id).toBe('pb-1');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ ...samplePlaybook, name: 'SPIN v2' }),
    );
    const updated = await updatePlaybook('pb-1', { name: 'SPIN v2' });
    expect(updated.name).toBe('SPIN v2');

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(deletePlaybook('pb-1')).resolves.toBeUndefined();

    // requestUploadUrl enviando playbookId
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        meetingId: 'm-99',
        uploadUrl: 'https://s3.example/upload',
        contentType: 'video/mp4',
        expiresInSeconds: 900,
        requiredHeaders: {
          'Content-Type': 'video/mp4',
          'x-amz-meta-playbook-id': 'pb-1',
        },
      }),
    );
    const uploadRes = await requestUploadUrl('Call SPIN', 4096, 'pb-1');
    expect(uploadRes.requiredHeaders?.['x-amz-meta-playbook-id']).toBe('pb-1');

    // generateFollowUpEmail
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        tone: 'EXECUTIVE',
        subject: 'Resumo Executivo — Call SPIN',
        body: 'Olá,\n\nSegue o resumo da nossa conversa.',
        generatedAt: '2026-12-07T10:30:00Z',
        cached: false,
      }),
    );
    const emailRes = await generateFollowUpEmail('m-99', {
      tone: 'EXECUTIVE',
      regenerate: true,
    });
    expect(emailRes.tone).toBe('EXECUTIVE');
    expect(emailRes.cached).toBe(false);
  });

  it('fetchCoachingOverview e fetchMeetingById suportam métricas de coaching, transcrição sincronizada e objeções', async () => {
    setAccessToken('access-1');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        days: 30,
        playbookId: 'pb-1',
        kpis: {
          totalMeetings: 4,
          avgComplianceScore: 82.5,
          avgScoreDelta: 4.5,
          totalObjections: 3,
          topPerformer: {
            userId: 'u-1',
            name: 'Ana',
            avgScore: 91,
            meetingsCount: 2,
          },
        },
        sellerRanking: [],
        weeklyEvolution: [],
        topObjections: [],
        scorecardGaps: [],
      }),
    );
    const overview = await fetchCoachingOverview({
      days: 30,
      playbookId: 'pb-1',
    });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      '/coaching/overview?days=30&playbookId=pb-1',
    );
    expect(overview.kpis.avgComplianceScore).toBe(82.5);

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }));
    await expect(fetchCoachingOverview({ days: 7 })).rejects.toThrow(
      'Apenas gestores podem acessar o painel de Coaching.',
    );

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: 'm-1',
        title: 'Negociação',
        scheduledAt: '2026-12-07T10:00:00Z',
        videoUrl: 'https://s3.example/video.mp4',
        audioUrl: null,
        status: 'COMPLETED',
        userId: 'u-1',
        createdAt: '2026-12-07T10:00:00Z',
        updatedAt: '2026-12-07T10:05:00Z',
        complianceScore: null,
        transcriptSegments: [
          { startSeconds: 0, endSeconds: 10, text: 'Olá!' },
        ],
        objections: [
          {
            category: 'Preço / Orçamento',
            objection: 'Caro',
            timestampSeconds: 5,
            severity: 'HIGH',
          },
        ],
        actionItems: [
          {
            id: 'a-1',
            type: 'TASK',
            description: 'Enviar proposta',
            timestampSeconds: 8,
            createdAt: '2026-12-07T10:05:00Z',
            updatedAt: '2026-12-07T10:05:00Z',
          },
        ],
      }),
    );
    const detail = await fetchMeetingById('m-1');
    expect(detail.transcriptSegments).toHaveLength(1);
    expect(detail.objections?.[0].timestampSeconds).toBe(5);
    expect(detail.actionItems[0].timestampSeconds).toBe(8);
  });

  it('capture API: despacha bot, importa link MP4 e gerencia Google Calendar', async () => {
    setAccessToken('access-1');

    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          meetingId: 'm-bot-1',
          title: 'Call Meet',
          source: 'BOT_MEET',
          status: 'PENDING',
          botStatus: 'SCHEDULED',
          externalBotId: 'bot-xyz',
          externalMeetingUrl: 'https://meet.google.com/abc-defg-hij',
          playbookId: 'pb-1',
          playbookName: 'SPIN',
          scheduledAt: '2026-12-07T15:00:00Z',
        },
        201,
      ),
    );
    const bot = await dispatchMeetingBot({
      meetingUrl: 'https://meet.google.com/abc-defg-hij',
      title: 'Call Meet',
      playbookId: 'pb-1',
    });
    expect(bot.source).toBe('BOT_MEET');
    expect(bot.botStatus).toBe('SCHEDULED');

    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          meetingId: 'm-url-1',
          title: 'Gravação Externa',
          source: 'EXTERNAL_URL',
          status: 'PENDING',
          externalMeetingUrl: 'https://cdn.example.com/call.mp4',
          playbookId: null,
        },
        202,
      ),
    );
    const imported = await importMeetingFromUrl({
      recordingUrl: 'https://cdn.example.com/call.mp4',
      title: 'Gravação Externa',
    });
    expect(imported.source).toBe('EXTERNAL_URL');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        googleConfigured: true,
        recallConfigured: true,
        connected: true,
        connection: {
          id: 'cal-1',
          provider: 'GOOGLE',
          email: 'vendedor@acme.com',
          autoJoinMode: 'EXTERNAL_ONLY',
          defaultPlaybookId: null,
          isActive: true,
          lastSyncedAt: null,
        },
      }),
    );
    const calStatus = await fetchCalendarStatus();
    expect(calStatus.connected).toBe(true);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ authUrl: 'https://accounts.google.com/o/oauth2/v2/auth' }),
    );
    const authUrl = await fetchCalendarAuthUrl();
    expect(authUrl.authUrl).toContain('accounts.google.com');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        ...calStatus,
        connection: { ...calStatus.connection, autoJoinMode: 'ALL_WITH_LINK' },
      }),
    );
    const updatedCal = await updateCalendarPreferences({
      autoJoinMode: 'ALL_WITH_LINK',
    });
    expect(updatedCal.connection?.autoJoinMode).toBe('ALL_WITH_LINK');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        syncedAt: '2026-12-07T15:00:00Z',
        autoScheduledCount: 1,
        events: [],
      }),
    );
    const synced = await syncCalendar();
    expect(synced.autoScheduledCount).toBe(1);

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(disconnectCalendar()).resolves.toBeUndefined();
  });

  it('outbox API: lista histórico de entregas com summary e executa reenvio manual', async () => {
    setAccessToken('access-1');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        items: [
          {
            id: 'del-1',
            eventType: 'MEETING_COMPLETED',
            status: 'DEAD_LETTER',
            attemptCount: 5,
            maxAttempts: 5,
            lastHttpStatus: 502,
            lastError: 'HTTP 502 Bad Gateway',
            nextAttemptAt: '2026-12-07T11:00:00Z',
            deliveredAt: null,
            createdAt: '2026-12-07T10:00:00Z',
            endpoint: {
              id: 'wh-1',
              name: 'CRM',
              url: 'https://crm.example.com/hook',
              description: 'CRM',
            },
            meeting: { id: 'm-1', title: 'Call Acme' },
          },
        ],
        summary: {
          deliveredLast24h: 10,
          pendingOrRetrying: 1,
          deadLetter: 1,
        },
      }),
    );
    const history = await fetchWebhookDeliveries({
      endpointId: 'wh-1',
      status: 'DEAD_LETTER',
      limit: 25,
    });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      '/integrations/webhooks/deliveries?endpointId=wh-1&status=DEAD_LETTER&limit=25',
    );
    expect(history.summary.deadLetter).toBe(1);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        ...history.items[0],
        status: 'PENDING',
        attemptCount: 0,
        lastError: null,
      }),
    );
    const retried = await retryWebhookDelivery('del-1');
    expect(retried.status).toBe('PENDING');
    expect(retried.attemptCount).toBe(0);
  });

  it('fetchMeetingById retorna os 5 blocos tipados do Motor Comercial V2', async () => {
    setAccessToken('access-1');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: 'm-v2',
        title: 'Fechamento Enterprise V2',
        scheduledAt: '2026-12-08T15:00:00Z',
        videoUrl: 'https://s3.example/video.mp4',
        audioUrl: 's3://bucket/meetings/u-1/m-v2/audio.mp3',
        status: 'COMPLETED',
        userId: 'u-1',
        createdAt: '2026-12-08T15:00:00Z',
        updatedAt: '2026-12-08T15:10:00Z',
        complianceScore: {
          id: 'cs-1',
          score: 89,
          notes: 'Resumo: Call avançada',
          createdAt: '2026-12-08T15:10:00Z',
          updatedAt: '2026-12-08T15:10:00Z',
        },
        actionItems: [],
        talkMetrics: {
          sellerTalkPercent: 62,
          prospectTalkPercent: 38,
          longestMonologueSeconds: 75,
          sellerQuestionsCount: 8,
          speakerMapping: { 'Speaker 0': 'Vendedor', 'Speaker 1': 'Cliente' },
        },
        dealHealth: {
          status: 'HOT',
          winProbability: 85,
          positiveSignals: ['Solicitou contrato'],
          redFlags: [],
          mutualActionPlan: [
            { step: 'Assinar contrato', owner: 'PROSPECT', dueDateText: 'sexta' },
          ],
        },
        coachingRewrites: [
          {
            topic: 'Ancoragem de Valor',
            timestampSeconds: 90,
            whatYouSaid: 'Nosso preço é R$ 2 mil.',
            whatToSayNext: 'O retorno projetado paga a licença em 45 dias.',
            rationale: 'Foca no ROI.',
          },
        ],
        handoffAudit: {
          promises: [
            {
              category: 'PRAZO',
              promise: 'Onboarding em 7 dias',
              timestampSeconds: 120,
              riskLevel: 'HIGH',
              alertNote: 'Confirmar disponibilidade do CS.',
            },
          ],
          handoffSummary: 'Onboarding expresso solicitado.',
        },
        whatsappKit: {
          immediateFollowUp: 'Oi Carlos! Obrigado pela reunião.',
          followUp48h: 'Oi Carlos, tudo certo com o contrato?',
          audioScript30s: 'Fala Carlos, passando rápido...',
          managerDigest: 'Deal quente 85%, aguardando assinatura.',
        },
      }),
    );

    const detail = await fetchMeetingById('m-v2');
    expect(detail.dealHealth?.status).toBe('HOT');
    expect(detail.dealHealth?.winProbability).toBe(85);
    expect(detail.talkMetrics?.sellerTalkPercent).toBe(62);
    expect(detail.coachingRewrites?.[0].timestampSeconds).toBe(90);
    expect(detail.handoffAudit?.promises[0].category).toBe('PRAZO');
    expect(detail.whatsappKit?.managerDigest).toContain('85%');
  });

  it('roleplay API: busca cenários, cria sessão, troca mensagens, finaliza avaliação e lista histórico', async () => {
    setAccessToken('access-1');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        recommended: [
          {
            id: 'obj-m1-0',
            sourceType: 'OBJECTION',
            meetingId: 'm-1',
            meetingTitle: 'Call Acme',
            meetingDate: '2026-12-08T10:00:00Z',
            objectionIndex: 0,
            category: 'Preço / Orçamento',
            severity: 'HIGH',
            targetObjection: 'Está acima do orçamento.',
            playbookId: 'pb-1',
            playbookName: 'SPIN',
          },
        ],
        playbooks: [{ id: 'pb-1', name: 'SPIN', methodology: 'SPIN' }],
      }),
    );
    const scenarios = await fetchRoleplayScenarios();
    expect(scenarios.recommended).toHaveLength(1);

    const mockSession = {
      id: 'rp-1',
      organizationId: 'org-1',
      userId: 'u-1',
      owner: { id: 'u-1', name: 'Ana', email: 'ana@acme.com' },
      meetingId: 'm-1',
      meetingTitle: 'Call Acme',
      playbookId: 'pb-1',
      title: 'Treino: Preço / Orçamento',
      difficulty: 'REALISTIC' as const,
      scenarioContext: {
        prospectPersona: 'CFO',
        companyContext: 'B2B',
        targetObjection: 'Está acima do orçamento.',
      },
      messages: [
        {
          id: 'msg-1',
          role: 'PROSPECT' as const,
          content: 'Está acima do orçamento.',
          createdAt: '2026-12-09T10:00:00Z',
        },
      ],
      status: 'IN_PROGRESS' as const,
      turnCount: 0,
      maxTurns: 8,
      finalScore: null,
      evaluation: null,
      completedAt: null,
      createdAt: '2026-12-09T10:00:00Z',
      updatedAt: '2026-12-09T10:00:00Z',
    };

    fetchMock.mockResolvedValueOnce(jsonResponse(mockSession, 201));
    const created = await createRoleplaySession({
      meetingId: 'm-1',
      objectionIndex: 0,
      difficulty: 'REALISTIC',
    });
    expect(created.id).toBe('rp-1');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        ...mockSession,
        turnCount: 1,
        shouldSuggestFinish: false,
      }),
    );
    const afterMsg = await sendRoleplayMessage(
      'rp-1',
      'Nosso ROI se paga em 60 dias.',
    );
    expect(afterMsg.turnCount).toBe(1);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        ...mockSession,
        status: 'COMPLETED',
        finalScore: 86,
        evaluation: {
          overallScore: 86,
          objectionHandled: true,
          summary: 'Boa condução.',
          strengths: ['Ancoragem de valor'],
          improvements: ['Definir data'],
          playbookResults: [],
          idealResponseExample: 'Script ideal',
        },
      }),
    );
    const finished = await finishRoleplaySession('rp-1');
    expect(finished.status).toBe('COMPLETED');
    expect(finished.finalScore).toBe(86);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        items: [],
        summary: { completedCount: 1, avgScore: 86, inProgressCount: 0 },
      }),
    );
    const list = await fetchRoleplaySessions({ status: 'COMPLETED' });
    expect(list.summary.avgScore).toBe(86);

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(deleteRoleplaySession('rp-1')).resolves.toBeUndefined();
  });

  it('billing API e PlanLimitError (402): carrega status, cria checkout/portal e parseia erro 402 tipado', async () => {
    setAccessToken('access-1');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        plan: 'TRIAL',
        planName: 'Trial Gratuito (7 dias)',
        subscriptionStatus: 'TRIALING',
        trialEndsAt: '2026-12-16T10:00:00Z',
        trialDaysRemaining: 7,
        currentPeriodStart: null,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
        hasStripeCustomer: false,
        stripeConfigured: false,
        usage: {
          uploadMinutes: 30,
          botMinutes: 0,
          meetingsCount: 1,
          roleplaySessions: 1,
          seats: 1,
        },
        limits: {
          maxUsers: 1,
          maxMeetingsTotal: 2,
          maxMeetingMinutes: 45,
          uploadMinutesPerCycle: 90,
          botMinutesPerCycle: 0,
          roleplaySessionsPerCycle: 3,
        },
        features: {
          bot: false,
          calendar: false,
          team: false,
          customPlaybooks: false,
          coaching: false,
          webhooks: false,
          enterpriseModel: false,
        },
        catalog: [],
      }),
    );
    const status = await fetchBillingStatus();
    expect(status.plan).toBe('TRIAL');
    expect(status.usage.uploadMinutes).toBe(30);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ url: 'https://checkout.stripe.com/c/pay/cs_1' }),
    );
    const checkout = await createCheckoutSession('GROWTH');
    expect(checkout.url).toContain('checkout.stripe.com');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ url: 'https://billing.stripe.com/p/session/bps_1' }),
    );
    const portal = await createBillingPortalSession();
    expect(portal.url).toContain('billing.stripe.com');

    // HTTP 402 -> PlanLimitError tipado
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          statusCode: 402,
          code: 'FEATURE_NOT_IN_PLAN',
          message: 'Bot disponível a partir do plano Solo.',
          currentPlan: 'TRIAL',
          requiredPlan: 'SOLO',
          upgradeUrl: '/billing',
        },
        402,
      ),
    );
    await expect(
      dispatchMeetingBot({ meetingUrl: 'https://meet.google.com/abc-defg-hij' }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof PlanLimitError &&
        err.statusCode === 402 &&
        err.code === 'FEATURE_NOT_IN_PLAN' &&
        err.requiredPlan === 'SOLO',
    );
  });

  it('updateOrganizationPrivacy atualiza retenção LGPD e aceite da política', async () => {
    setAccessToken('access-1');
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: 'org-1',
        retentionDays: 60,
        recordingConsentPolicyAcceptedAt: '2026-12-14T12:00:00Z',
      }),
    );

    const updated = await updateOrganizationPrivacy({
      retentionDays: 60,
      acceptConsentPolicy: true,
    });
    expect(updated.retentionDays).toBe(60);
    expect(updated.recordingConsentPolicyAcceptedAt).toBe(
      '2026-12-14T12:00:00Z',
    );
  });

  it('funções de CRM (/crm/*) e Ações Pós-Call (/actions/*) funcionam e propagam PlanLimitError 402', async () => {
    setAccessToken('access-1');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        connected: false,
        pipedriveConfigured: false,
        connection: null,
        supportedProviders: [],
      }),
    );
    const crmStatus = await fetchCrmConnection();
    expect(crmStatus.connected).toBe(false);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: 'conn-1',
        provider: 'MOCK',
        status: 'CONNECTED',
        accountLabel: 'Sandbox Comercial B2B',
        apiDomain: 'https://mock.crm.local',
        fieldMapping: null,
        dryRun: true,
        lastSyncedAt: null,
        lastError: null,
        createdAt: '2026-12-14T14:00:00Z',
        updatedAt: '2026-12-14T14:00:00Z',
      }),
    );
    const mockConn = await connectMockCrm({ dryRun: true });
    expect(mockConn.provider).toBe('MOCK');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        items: [],
        summary: {
          proposedCount: 2,
          approvedCount: 0,
          executedCount: 1,
          failedCount: 0,
          undoneCount: 0,
        },
      }),
    );
    const actionsRes = await fetchActions({ status: 'PROPOSED' });
    expect(actionsRes.summary.proposedCount).toBe(2);

    // 402 ao aprovar CRM real abaixo do Growth
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          statusCode: 402,
          code: 'FEATURE_NOT_IN_PLAN',
          message: 'CRM nativo disponível no plano Growth.',
          currentPlan: 'STARTER',
          requiredPlan: 'GROWTH',
          upgradeUrl: '/billing',
        },
        402,
      ),
    );
    await expect(
      approveProposedActions({ actionIds: ['a-1'] }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof PlanLimitError &&
        err.statusCode === 402 &&
        err.requiredPlan === 'GROWTH',
    );

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ id: 'a-1', status: 'UNDONE' }),
    );
    const undone = await undoProposedAction('a-1');
    expect(undone.status).toBe('UNDONE');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        token: 'tok-abc',
        approvalUrl: 'http://localhost:5173/approve/tok-abc',
        expiresAt: '2026-12-15T14:00:00Z',
      }),
    );
    const link = await createActionApprovalLink('m-1');
    expect(link.approvalUrl).toContain('/approve/tok-abc');
  });

  it('requestAudioUploadUrl e confirmAudioUpload funcionam no pipeline Áudio-First (Fase 16A)', async () => {
    setAccessToken('access-1');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        meetingId: 'm-audio-1',
        uploadUrl: 'https://s3.example/meetings/u/m-audio-1/audio.ogg',
        contentType: 'audio/ogg',
        expiresInSeconds: 900,
        requiredHeaders: { 'Content-Type': 'audio/ogg' },
        mediaType: 'AUDIO',
        mediaS3Key: 'meetings/u/m-audio-1/audio.ogg',
        requiresConfirmDispatch: true,
      }),
    );

    const upload = await requestAudioUploadUrl({
      title: 'Áudio WhatsApp',
      fileSize: 512000,
      contentType: 'audio/ogg',
      source: 'WHATSAPP_AUDIO',
      recordingConsentConfirmed: true,
    });
    expect(upload.mediaType).toBe('AUDIO');
    expect(upload.requiresConfirmDispatch).toBe(true);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        meetingId: 'm-audio-1',
        dispatched: true,
        messageId: 'sqs-123',
      }),
    );
    const confirmed = await confirmAudioUpload('m-audio-1');
    expect(confirmed.dispatched).toBe(true);
    expect(confirmed.messageId).toBe('sqs-123');
  });

  it('fetchAccounts, generatePreCallBriefing, fetchSlaOverview e linkMeetingAccount funcionam (Fase 17)', async () => {
    setAccessToken('access-1');

    fetchMock.mockResolvedValueOnce(
      jsonResponse([
        {
          id: 'acc-1',
          name: 'TechNova Logística',
          domain: 'technova.com.br',
          primaryContactEmail: 'roberto@technova.com.br',
          crmDealId: null,
          crmDealTitle: null,
          lastMeetingAt: null,
          meetingsCount: 1,
          verifiedPromisesCount: 2,
          briefingsCount: 1,
          lastDealStatus: 'HOT',
          createdAt: '2026-12-15T10:00:00Z',
          updatedAt: '2026-12-15T10:00:00Z',
        },
      ]),
    );
    const accounts = await fetchAccounts('TechNova');
    expect(accounts).toHaveLength(1);
    expect(accounts[0].name).toBe('TechNova Logística');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: 'br-1',
        organizationId: 'org-1',
        prospectAccountId: 'acc-1',
        userId: 'u-1',
        calendarEventId: null,
        scheduledFor: null,
        summary: {
          headline: 'Briefing TechNova',
          accountContext: '1 call',
          verifiedPromises: [],
          openObjections: [],
          pendingActions: [],
          semanticHighlights: [],
          suggestedQuestions: ['Pergunta 1'],
          watchOuts: ['Alerta 1'],
        },
        dispatchedAt: null,
        createdAt: '2026-12-15T10:05:00Z',
      }),
    );
    const briefing = await generatePreCallBriefing({
      prospectAccountId: 'acc-1',
    });
    expect(briefing.summary.headline).toBe('Briefing TechNova');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        northStarPct: 80,
        totalEvaluated: 5,
        metCount: 4,
        atRiskCount: 1,
        breachedCount: 0,
        pendingAlerts: [],
      }),
    );
    const sla = await fetchSlaOverview();
    expect(sla.northStarPct).toBe(80);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ meetingId: 'm-1', prospectAccountId: 'acc-1' }),
    );
    const linked = await linkMeetingAccount('m-1', 'acc-1');
    expect(linked.prospectAccountId).toBe('acc-1');
  });

  it('Fase 1 Jurídico: formata/valida CNJ e integra endpoints de Processos, Peças PDF e vínculo de Audiência', async () => {
    setAccessToken('access-legal');

    expect(formatCnj('00102345620255150001')).toBe('0010234-56.2025.5.15.0001');
    expect(isValidCnj('0010234-56.2025.5.15.0001')).toBe(true);
    expect(isValidCnj('12345')).toBe(false);

    fetchMock.mockResolvedValueOnce(
      jsonResponse([
        {
          id: 'case-1',
          organizationId: 'org-1',
          createdByUserId: 'u-1',
          cnjNumber: '0010234-56.2025.5.15.0001',
          title: 'Silva vs. Empresa X',
          area: 'TRABALHISTA',
          court: 'TRT_15',
          representingSide: 'AUTOR',
          opposingPartyName: 'Empresa X Ltda',
          clientPartyName: 'João Silva',
          notes: null,
          isSecretJustice: true,
          mediaRetentionPolicy: 'IMMEDIATE_AFTER_TRANSCRIPT',
          createdAt: '2026-12-18T10:00:00Z',
          updatedAt: '2026-12-18T10:00:00Z',
          _count: { documents: 1, meetings: 2, members: 1 },
        },
      ]),
    );
    const list = await fetchCases({ area: 'TRABALHISTA', isSecretJustice: true });
    expect(list).toHaveLength(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      '/cases?area=TRABALHISTA&isSecretJustice=true',
    );

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ id: 'case-2', title: 'Ação Cível Indenizatória' }, 201),
    );
    const created = await createCase({
      title: 'Ação Cível Indenizatória',
      area: 'CIVEL',
      court: 'TJSP',
      representingSide: 'REU',
      isSecretJustice: false,
      mediaRetentionPolicy: 'DAYS_30',
    });
    expect(created.id).toBe('case-2');

    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          documentId: 'doc-1',
          uploadUrl: 'https://s3.example/doc.pdf',
          s3Key: 'cases/org-1/case-2/documents/doc-1.pdf',
          requiredHeaders: { 'Content-Type': 'application/pdf' },
        },
        201,
      ),
    );
    const docUpload = await requestCaseDocumentUploadUrl('case-2', {
      docType: 'PETICAO_INICIAL',
      title: 'Petição Inicial',
      fileName: 'inicial.pdf',
      fileSizeBytes: 102400,
    });
    expect(docUpload.documentId).toBe('doc-1');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: 'doc-1',
        status: 'READY',
        pageCount: 12,
      }),
    );
    const confirmed = await confirmCaseDocumentUpload('case-2', 'doc-1');
    expect(confirmed.status).toBe('READY');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        meetingId: 'm-1',
        caseId: 'case-2',
        hearingLabel: 'Depoimento Preposto',
      }),
    );
    const linkedCase = await linkMeetingToCase('m-1', {
      caseId: 'case-2',
      hearingLabel: 'Depoimento Preposto',
    });
    expect(linkedCase.hearingLabel).toBe('Depoimento Preposto');
  });

  it('Fase 2 Jurídico: rotulação de depoentes, edição inline de segmento e conferência humana de citação', async () => {
    setAccessToken('access-legal-f2');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        meetingId: 'm-1',
        speakerLabels: {
          'Speaker 0': {
            name: 'Dr. Carlos',
            role: 'JUIZ',
            evidentiaryWeight: 'NEUTRAL',
          },
          'Speaker 1': {
            name: 'João Silva',
            role: 'PREPOSTO_REU',
            evidentiaryWeight: 'CONFESSION_CAPABLE',
          },
        },
        speakerSamples: [],
        speakerProgress: { totalSpeakers: 2, labeledSpeakers: 2 },
      }),
    );
    const speakersRes = await updateMeetingSpeakers('m-1', {
      'Speaker 0': { name: 'Dr. Carlos', role: 'JUIZ' },
      'Speaker 1': { name: 'João Silva', role: 'PREPOSTO_REU' },
    });
    expect(speakersRes.speakerProgress.labeledSpeakers).toBe(2);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      '/meetings/m-1/speakers',
    );

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        meetingId: 'm-1',
        segment: {
          id: 'S001',
          startSeconds: 0,
          endSeconds: 5,
          speaker: 'Speaker 1',
          text: 'Texto corrigido',
          originalText: 'Texto original',
          humanReviewed: true,
          reviewedByName: 'Dra. Marina',
        },
        transcriptEditsCount: 1,
        humanReviewedSegmentsCount: 1,
      }),
    );
    const segRes = await updateTranscriptSegment('m-1', 'S001', {
      text: 'Texto corrigido',
      markReviewed: true,
    });
    expect(segRes.transcriptEditsCount).toBe(1);
    expect(segRes.humanReviewedSegmentsCount).toBe(1);
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain(
      '/meetings/m-1/segments/S001',
    );

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        meetingId: 'm-1',
        citationKey: 'promise:0',
        review: {
          verified: true,
          reviewedByUserId: 'u-1',
          reviewedByName: 'Dra. Marina',
          reviewedAt: '2026-12-18T12:00:00Z',
        },
        citationReviews: {
          'promise:0': {
            verified: true,
            reviewedByUserId: 'u-1',
            reviewedByName: 'Dra. Marina',
            reviewedAt: '2026-12-18T12:00:00Z',
          },
        },
      }),
    );
    const citRes = await reviewMeetingCitation('m-1', {
      citationKey: 'promise:0',
      verified: true,
    });
    expect(citRes.review.verified).toBe(true);
    expect(String(fetchMock.mock.calls[2]?.[0])).toContain(
      '/meetings/m-1/citations/review',
    );
  });

  it('Fase 3 Jurídico: teses, análise cruzada multi-vídeo, revisão de achado e formatForensicCitation', async () => {
    setAccessToken('access-legal-f3');

    const unverifiedCit = formatForensicCitation({
      verbatimQuote: 'Trabalhava sem ponto.',
      speakerKey: 'Speaker 1',
      speakerName: 'João Silva',
      speakerRole: 'PREPOSTO_REU',
      hearingLabel: 'Audiência 1',
      startSeconds: 65,
      endSeconds: 72,
    });
    expect(unverifiedCit).toContain('[REVISAR ÁUDIO]');
    expect(unverifiedCit).toContain('[01:05 – 01:12]');

    const verifiedCit = formatForensicCitation(
      {
        verbatimQuote: 'Trabalhava sem ponto.',
        speakerKey: 'Speaker 1',
        speakerName: 'João Silva',
        speakerRole: 'PREPOSTO_REU',
        hearingLabel: 'Audiência 1',
        startSeconds: 65,
        endSeconds: 72,
      },
      { isHumanVerified: true },
    );
    expect(verifiedCit).not.toContain('[REVISAR ÁUDIO]');

    fetchMock.mockResolvedValueOnce(
      jsonResponse([
        {
          key: 'TRAB_HORAS_EXTRAS',
          title: 'Horas Extras & Intervalo Intrajornada',
          area: 'TRABALHISTA',
          summary: 'Jornada',
          criteria: ['Controle de jornada'],
        },
      ]),
    );
    const theses = await fetchLegalTheses('TRABALHISTA');
    expect(theses).toHaveLength(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      '/cases/theses?area=TRABALHISTA',
    );

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ id: 'an-1', status: 'COMPLETED', result: null }, 201),
    );
    const analysis = await runCaseAnalysis('case-1', {
      thesisKeys: ['TRAB_HORAS_EXTRAS'],
    });
    expect(analysis.id).toBe('an-1');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ id: 'an-1', status: 'COMPLETED', result: null }),
    );
    const latest = await fetchLatestCaseAnalysis('case-1');
    expect(latest?.id).toBe('an-1');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        analysisId: 'an-1',
        findingId: 'doc_1',
        review: {
          verified: true,
          reviewedByUserId: 'u-1',
          reviewedByName: 'Dr. Sócio',
          reviewedAt: '2026-12-18T12:30:00Z',
        },
        findingReviews: {},
      }),
    );
    const rev = await reviewCaseAnalysisFinding('case-1', 'an-1', 'doc_1', {
      verified: true,
    });
    expect(rev.review.verified).toBe(true);
  });

  it('Fase 4 Jurídico: exportCaseDocx extrai filename do Content-Disposition e seedDemoCase chama POST /cases/seed-demo', async () => {
    setAccessToken('access-legal-f4');

    fetchMock.mockResolvedValueOnce(
      new Response(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), {
        status: 200,
        headers: {
          'Content-Type':
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'Content-Disposition':
            'attachment; filename="caderno-prova-0010842-77.2026.5.15.0042.docx"',
        },
      }),
    );
    const exported = await exportCaseDocx('case-1', {
      onlyVerifiedFindings: false,
      includeFullTranscript: true,
    });
    expect(exported.fileName).toBe(
      'caderno-prova-0010842-77.2026.5.15.0042.docx',
    );
    expect(exported.blob.size).toBe(4);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      '/cases/case-1/export-docx',
    );

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ caseId: 'case-demo-1', created: true }),
    );
    const seeded = await seedDemoCase();
    expect(seeded).toEqual({ caseId: 'case-demo-1', created: true });
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('/cases/seed-demo');
  });

  it('Fase 5 Oitiva: createCreditPackCheckout envia POST /billing/checkout-pack e trata 400 amigavelmente', async () => {
    setAccessToken('access-oitiva-f5');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ url: 'https://checkout.stripe.com/c/pay/cs_test_pack5h' }),
    );
    const checkout = await createCreditPackCheckout('PACK_5H');
    expect(checkout.url).toContain('cs_test_pack5h');
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      '/billing/checkout-pack',
    );
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(
      JSON.stringify({ packKey: 'PACK_5H' }),
    );

    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          message:
            'A Recarga Assinante (+10h) é exclusiva para organizações com assinatura mensal ativa.',
        },
        400,
      ),
    );
    await expect(createCreditPackCheckout('TOPUP_10H')).rejects.toThrow(
      /assinatura mensal ativa/i,
    );
  });

  it('Fase 6B Motor Probatório V2: runCaseAnalysis aceita 202 Accepted (RUNNING) e fetchLatestCaseAnalysis retorna stats V2 e latestCompleted', async () => {
    setAccessToken('access-oitiva-f6b');

    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          id: 'an-async-1',
          caseId: 'case-1',
          status: 'RUNNING',
          modelId: 'us.anthropic.claude-sonnet-4-5-20250929-v1:0',
          createdAt: '2026-12-18T18:00:00Z',
        },
        202,
      ),
    );

    const accepted = await runCaseAnalysis('case-1', {
      thesisKeys: ['TRAB_HORAS_EXTRAS'],
    });
    expect(accepted.id).toBe('an-async-1');
    expect(accepted.status).toBe('RUNNING');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: 'an-async-1',
        organizationId: 'org-1',
        caseId: 'case-1',
        createdByUserId: 'u-1',
        status: 'COMPLETED',
        modelId: 'us.anthropic.claude-sonnet-4-5-20250929-v1:0',
        selectedTheses: [],
        customPoints: null,
        discardedUnanchoredCount: 2,
        inputTokens: 4500,
        outputTokens: 900,
        durationMs: 6200,
        errorMessage: null,
        createdAt: '2026-12-18T18:00:00Z',
        updatedAt: '2026-12-18T18:00:06Z',
        findingReviews: {},
        result: {
          executiveOverview: 'Análise V2 completa.',
          documentContradictions: [],
          witnessContradictions: [],
          thesisMatrix: [],
          proceduralIncidents: [],
          stats: {
            meetingsAnalyzed: 2,
            documentsAnalyzed: 1,
            totalAnchoredFindings: 4,
            potentialConfessionsCount: 1,
            witnessContradictionsCount: 1,
            proceduralIncidentsCount: 2,
            discardedUnanchoredCount: 2,
            discardReasons: {
              unanchored: 0,
              negationMismatch: 1,
              numericMismatch: 1,
              missingSegment: 0,
            },
            totalTranscriptChars: 65000,
            transcriptCoveragePct: 100,
            mapBlocksProcessed: 3,
            usedMapReduce: true,
            ragChunksUsed: 8,
            ragMode: 'PGVECTOR',
            modelTier: 'ENTERPRISE',
          },
        },
      }),
    );

    const latest = await fetchLatestCaseAnalysis('case-1');
    expect(latest?.status).toBe('COMPLETED');
    expect(latest?.result?.stats.transcriptCoveragePct).toBe(100);
    expect(latest?.result?.stats.usedMapReduce).toBe(true);
    expect(latest?.result?.stats.modelTier).toBe('ENTERPRISE');
    expect(latest?.result?.stats.discardReasons?.negationMismatch).toBe(1);
    expect(latest?.result?.stats.discardReasons?.numericMismatch).toBe(1);
  });

  it('Fase 6C Segurança & Sigilo: refreshMeetingMediaUrl, exportCaseDocx com exportJustification e deleteCase retornando deletionCertificate', async () => {
    setAccessToken('access-oitiva-f6c');

    // 1. GET /meetings/:id/media-url
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        meetingId: 'm-1',
        mediaUrl: 'https://s3.example/fresh-5min.mp3',
        mediaType: 'AUDIO',
        mediaMimeType: 'audio/mpeg',
        expiresInSeconds: 300,
      }),
    );
    const freshMedia = await refreshMeetingMediaUrl('m-1');
    expect(freshMedia.expiresInSeconds).toBe(300);
    expect(freshMedia.mediaUrl).toContain('fresh-5min.mp3');
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      '/meetings/m-1/media-url',
    );

    // 2. POST /cases/:id/export-docx enviando exportJustification
    fetchMock.mockResolvedValueOnce(
      new Response(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), {
        status: 200,
        headers: {
          'Content-Disposition': 'attachment; filename="caderno-sigilo.docx"',
        },
      }),
    );
    const docx = await exportCaseDocx('case-secret', {
      exportJustification: 'Elaboração de Razões Finais — prazo fatal',
    });
    expect(docx.fileName).toBe('caderno-sigilo.docx');
    expect(fetchMock.mock.calls[1]?.[1]?.body).toContain(
      'Elaboração de Razões Finais — prazo fatal',
    );

    // 3. DELETE /cases/:id retornando deletionCertificate com SHA-256
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        deleted: true,
        s3ObjectsDeleted: 3,
        deletedHearingsCount: 1,
        deletedDocumentsCount: 2,
        deletionCertificate: {
          certificateId: 'OIT-DEL-20261222-AABBCCDD',
          deletedAtUtc: '2026-12-22T19:00:00.000Z',
          requestedBy: {
            userId: 'u-1',
            name: 'Dra. Helena',
            email: 'helena@banca.adv.br',
          },
          organizationId: 'org-1',
          caseReference: {
            caseId: 'case-secret',
            cnjNumber: '0010999-11.2026.5.15.0001',
            wasSecretJustice: true,
          },
          scopeDeleted: {
            s3ObjectsDeleted: 3,
            documentsDeleted: 2,
            hearingsDeleted: 1,
            vectorChunksDeleted: 21,
            analysesDeleted: 2,
          },
          residualPolicies: 'Política transparente de camadas residuais.',
          integrityHashSha256: 'a'.repeat(64),
        },
      }),
    );
    const del = await deleteCase('case-secret');
    expect(del.deleted).toBe(true);
    expect(del.deletionCertificate?.certificateId).toBe(
      'OIT-DEL-20261222-AABBCCDD',
    );
    expect(del.deletionCertificate?.integrityHashSha256).toHaveLength(64);
  });

  it('Fase 9 Verificador Forense V3: fetchLatestCaseAnalysis preserva findingCategory, divergenceReason, contexto ±1 e discardReasons V3', async () => {
    setAccessToken('valid-token');
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: 'an-v3',
        organizationId: 'org-1',
        caseId: 'case-1',
        createdByUserId: 'u-1',
        status: 'COMPLETED',
        modelId: 'amazon.nova-lite-v1:0',
        selectedTheses: [],
        customPoints: null,
        discardedUnanchoredCount: 3,
        findingReviews: {},
        createdAt: '2026-12-23T14:00:00Z',
        result: {
          executiveOverview: 'Síntese investigativa preliminar.',
          documentContradictions: [
            {
              id: 'doc_1',
              contradictionType: 'POSSIVEL_CONFISSAO',
              findingCategory: 'ADMISSAO_RELEVANTE',
              divergenceReason: 'Peça indica 18h00 vs. fala menciona 19h30.',
              isPotentialConfession: true,
              severity: 'ALTA',
              explanation: 'O preposto mencionou saída após 19h30.',
              prevSegmentText: 'Fala anterior do juiz.',
              nextSegmentText: 'Fala posterior do advogado.',
              videoQuote: {
                anchored: true,
                meetingId: 'm-1',
                hearingLabel: 'Audiência Una',
                segmentIds: ['S002'],
                startSeconds: 15,
                endSeconds: 28,
                verbatimQuote: 'Ficava até 19h30.',
                actualSegmentText: 'Ficava até 19h30 sem bater ponto.',
                prevSegment: {
                  segmentId: 'S001',
                  speakerLabel: 'Juiz',
                  timestampSeconds: 5,
                  text: 'Fala anterior do juiz.',
                },
                nextSegment: {
                  segmentId: 'S003',
                  speakerLabel: 'Advogado',
                  timestampSeconds: 30,
                  text: 'Fala posterior do advogado.',
                },
                speakerKey: 'Speaker 1',
                evidentiaryWeight: 'CONFESSION_CAPABLE',
              },
              documentId: 'doc-1',
              documentTitle: 'Contestação',
              docType: 'CONTESTACAO',
              documentPage: 2,
              documentExcerpt: 'Cumpria jornada até 18h00.',
              actualDocumentText: 'A empresa alega que cumpria jornada até 18h00.',
              documentAnchored: true,
            },
          ],
          witnessContradictions: [],
          thesisMatrix: [],
          proceduralIncidents: [],
          stats: {
            meetingsAnalyzed: 1,
            documentsAnalyzed: 1,
            totalAnchoredFindings: 1,
            potentialConfessionsCount: 1,
            witnessContradictionsCount: 0,
            proceduralIncidentsCount: 0,
            discardedUnanchoredCount: 3,
            discardReasons: {
              unanchored: 0,
              negationMismatch: 1,
              numericMismatch: 0,
              quantifierMismatch: 1,
              speakerRoleMismatch: 0,
              pdfUnanchored: 0,
              pdfNegationMismatch: 1,
              pdfNumericMismatch: 0,
              pdfQuantifierMismatch: 0,
              missingSegment: 0,
            },
          },
        },
      }),
    );

    const latest = await fetchLatestCaseAnalysis('case-1');
    const finding = latest?.result?.documentContradictions[0];
    expect(finding?.findingCategory).toBe('ADMISSAO_RELEVANTE');
    expect(finding?.divergenceReason).toContain('18h00');
    expect(finding?.prevSegmentText).toBe('Fala anterior do juiz.');
    expect(finding?.nextSegmentText).toBe('Fala posterior do advogado.');
    expect(finding?.actualDocumentText).toContain('18h00');
    expect(latest?.result?.stats.discardReasons?.quantifierMismatch).toBe(1);
    expect(latest?.result?.stats.discardReasons?.pdfNegationMismatch).toBe(1);
  });
});
