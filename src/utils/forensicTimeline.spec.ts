import { describe, expect, it } from 'vitest';
import type { CaseAnalysisRecord, SpeakerSample } from '../services/api';
import { buildForensicTimelineSteps } from './forensicTimeline';

function makeSpeakerSample(
  key: string,
  labeled: boolean,
): SpeakerSample {
  return {
    speakerKey: key,
    segmentCount: 5,
    totalDurationSeconds: 25,
    sampleSegmentId: 'S001',
    sampleStartSeconds: 10,
    sampleEndSeconds: 15,
    sampleText: 'Amostra de depoimento.',
    fallbackSample: null,
    label: labeled
      ? {
          role: 'PREPOSTO_REU',
          name: 'João Silva',
          evidentiaryWeight: 'CONFESSION_CAPABLE',
        }
      : null,
  };
}

function makeCaseAnalysis(
  overrides: Partial<CaseAnalysisRecord> = {},
): CaseAnalysisRecord {
  return {
    id: 'an-1',
    organizationId: 'org-1',
    caseId: 'case-1',
    createdByUserId: 'u-1',
    status: 'COMPLETED',
    selectedTheses: [],
    customPoints: null,
    modelId: 'amazon.nova-pro-v1:0',
    discardedUnanchoredCount: 0,
    inputTokens: null,
    outputTokens: null,
    durationMs: null,
    errorMessage: null,
    findingReviews: {},
    createdAt: '2026-12-22T18:00:00.000Z',
    updatedAt: '2026-12-22T18:00:00.000Z',
    result: {
      executiveOverview: 'Resumo',
      documentContradictions: [],
      witnessContradictions: [
        {
          id: 'doc-1',
          topic: 'Jornada',
          severity: 'ALTA',
          explanation: 'Contradição direta sobre horário de saída.',
          statementA: {
            anchored: true,
            meetingId: 'm-1',
            hearingLabel: 'Audiência 1',
            segmentIds: ['S001'],
            startSeconds: 12,
            endSeconds: 18,
            speakerKey: 'Speaker 1',
            verbatimQuote: 'Saía às 18h.',
            evidentiaryWeight: 'CONFESSION_CAPABLE',
          },
          statementB: {
            anchored: true,
            meetingId: 'm-1',
            hearingLabel: 'Audiência 1',
            segmentIds: ['S002'],
            startSeconds: 45,
            endSeconds: 51,
            speakerKey: 'Speaker 2',
            verbatimQuote: 'Saía às 20h.',
            evidentiaryWeight: 'NEUTRAL',
          },
        },
      ],
      thesisMatrix: [],
      proceduralIncidents: [],
      stats: {
        meetingsAnalyzed: 1,
        documentsAnalyzed: 1,
        totalAnchoredFindings: 1,
        potentialConfessionsCount: 0,
        witnessContradictionsCount: 0,
        proceduralIncidentsCount: 0,
        discardedUnanchoredCount: 0,
      },
    },
    ...overrides,
  };
}

describe('buildForensicTimelineSteps', () => {
  it('1. reflete transições reais de vídeo (PENDING -> EXTRACTING_AUDIO -> PROCESSING -> COMPLETED)', () => {
    const pendingSteps = buildForensicTimelineSteps({
      meetingStatus: 'PENDING',
      mediaType: 'VIDEO',
      createdAt: '2026-12-22T18:00:00.000Z',
      transcriptSegmentsCount: 0,
      humanReviewedSegmentsCount: 0,
      speakerSamples: [],
      hasLegalCase: true,
    });
    expect(pendingSteps[0].state).toBe('completed'); // UPLOAD
    expect(pendingSteps[1].state).toBe('processing'); // AUDIO_PREP
    expect(pendingSteps[2].state).toBe('pending'); // TRANSCRIPTION

    const processingSteps = buildForensicTimelineSteps({
      meetingStatus: 'PROCESSING',
      mediaType: 'VIDEO',
      createdAt: '2026-12-22T18:00:00.000Z',
      transcriptSegmentsCount: 0,
      humanReviewedSegmentsCount: 0,
      speakerSamples: [],
      hasLegalCase: true,
    });
    expect(processingSteps[1].state).toBe('completed');
    expect(processingSteps[2].state).toBe('processing');
  });

  it('2. aplica bypass direto de extração quando mediaType === AUDIO', () => {
    const audioSteps = buildForensicTimelineSteps({
      meetingStatus: 'PENDING',
      mediaType: 'AUDIO',
      transcriptSegmentsCount: 0,
      humanReviewedSegmentsCount: 0,
      speakerSamples: [],
      hasLegalCase: false,
    });
    expect(audioSteps[1].state).toBe('completed');
    expect(audioSteps[1].statusLabel).toBe('Bypass direto');
    expect(audioSteps[2].state).toBe('processing');
  });

  it('3. separa conclusão técnica da transcrição de conferência jurídica humana', () => {
    const unreviewed = buildForensicTimelineSteps({
      meetingStatus: 'COMPLETED',
      mediaType: 'VIDEO',
      aiTelemetry: {
        stageTimingsMs: { totalMs: 12500, transcribeMs: 4200 },
      },
      transcriptSegmentsCount: 10,
      humanReviewedSegmentsCount: 2,
      speakerSamples: [
        makeSpeakerSample('Speaker 0', true),
        makeSpeakerSample('Speaker 1', false),
      ],
      hasLegalCase: true,
      caseAnalysis: makeCaseAnalysis(),
    });

    // Transcrição concluída mas sem 100% conferido -> awaiting_review
    expect(unreviewed[2].state).toBe('awaiting_review');
    expect(unreviewed[2].metaText).toContain('Pipeline: 12.5s');
    // Depoentes 1/2 -> awaiting_review
    expect(unreviewed[3].state).toBe('awaiting_review');
    expect(unreviewed[3].metaText).toBe('1/2 identificados');
    // Análise com achado pendente de conferência -> awaiting_review
    expect(unreviewed[4].state).toBe('awaiting_review');
    expect(unreviewed[4].metaText).toBe('0/1 achados conferidos');

    // Quando advogado confere tudo:
    const fullyReviewed = buildForensicTimelineSteps({
      meetingStatus: 'COMPLETED',
      mediaType: 'VIDEO',
      transcriptSegmentsCount: 10,
      humanReviewedSegmentsCount: 10,
      speakerSamples: [
        makeSpeakerSample('Speaker 0', true),
        makeSpeakerSample('Speaker 1', true),
      ],
      hasLegalCase: true,
      caseAnalysis: makeCaseAnalysis({
        findingReviews: {
          'doc-1': {
            verified: true,
            reviewedByUserId: 'u-1',
            reviewedByName: 'Dr. Heitor',
            reviewedAt: '2026-12-22T18:10:00.000Z',
          },
        },
      }),
    });
    expect(fullyReviewed[2].state).toBe('completed');
    expect(fullyReviewed[3].state).toBe('completed');
    expect(fullyReviewed[4].state).toBe('completed');
  });

  it('4. representa falhas reais na transcrição e na análise cruzada com mensagem de erro', () => {
    const failedSteps = buildForensicTimelineSteps({
      meetingStatus: 'FAILED',
      mediaType: 'VIDEO',
      transcriptSegmentsCount: 0,
      humanReviewedSegmentsCount: 0,
      speakerSamples: [],
      hasLegalCase: true,
      caseAnalysis: makeCaseAnalysis({
        status: 'FAILED',
        errorMessage: 'Timeout do Bedrock ao cruzar peças.',
        result: null,
      }),
    });

    expect(failedSteps[1].state).toBe('failed');
    expect(failedSteps[2].state).toBe('failed');
    expect(failedSteps[2].errorMessage).toBeTruthy();
    expect(failedSteps[3].state).toBe('pending');
    expect(failedSteps[4].state).toBe('failed');
    expect(failedSteps[4].errorMessage).toBe(
      'Timeout do Bedrock ao cruzar peças.',
    );
  });

  it('5. recupera exatamente o estado real após recarregamento (ex.: análise RUNNING em andamento)', () => {
    const reloaded = buildForensicTimelineSteps({
      meetingStatus: 'COMPLETED',
      mediaType: 'AUDIO',
      transcriptSegmentsCount: 5,
      humanReviewedSegmentsCount: 5,
      speakerSamples: [makeSpeakerSample('Speaker 0', true)],
      hasLegalCase: true,
      caseAnalysis: makeCaseAnalysis({
        status: 'RUNNING',
        result: null,
      }),
    });

    expect(reloaded[2].state).toBe('completed');
    expect(reloaded[3].state).toBe('completed');
    expect(reloaded[4].state).toBe('processing');
    expect(reloaded[4].statusLabel).toBe('Analisando dossiê');
  });

  it('6. mantém geração DOCX como operação independente (idle, generating, completed, failed)', () => {
    const base = {
      meetingStatus: 'COMPLETED' as const,
      mediaType: 'VIDEO' as const,
      transcriptSegmentsCount: 4,
      humanReviewedSegmentsCount: 0,
      speakerSamples: [],
      hasLegalCase: true,
    };

    const idle = buildForensicTimelineSteps({ ...base, docxExport: { status: 'idle' } });
    expect(idle[5].isIndependent).toBe(true);
    expect(idle[5].state).toBe('pending');

    const generating = buildForensicTimelineSteps({
      ...base,
      docxExport: { status: 'generating' },
    });
    expect(generating[5].state).toBe('processing');

    const completed = buildForensicTimelineSteps({
      ...base,
      docxExport: {
        status: 'completed',
        completedAt: '2026-12-22T18:15:00.000Z',
      },
    });
    expect(completed[5].state).toBe('completed');
    expect(completed[5].timestampText).toContain('Gerado em');

    const failed = buildForensicTimelineSteps({
      ...base,
      docxExport: {
        status: 'failed',
        errorMessage: 'Justificativa obrigatória.',
      },
    });
    expect(failed[5].state).toBe('failed');
    expect(failed[5].errorMessage).toBe('Justificativa obrigatória.');
  });
});
