import { describe, expect, it } from 'vitest';
import type { LegalCaseListItem, MeetingListItem } from '../services/api';
import { resolveMeetingCaseLink } from './meetingCaseLink';

const sampleCase = {
  id: 'case-trt15',
  title: 'Reclamatória Trabalhista Demo',
  cnjNumber: '0010842-77.2026.5.15.0042',
  isSecretJustice: false,
} as LegalCaseListItem;

const baseMeeting = {
  id: 'm-1',
  title: 'Audiência Una (Demo)',
  status: 'COMPLETED',
  createdAt: '2026-12-22T12:00:00.000Z',
} as MeetingListItem;

describe('resolveMeetingCaseLink (Etapa 8B — correção de vínculo em /meetings)', () => {
  it('resolve diretamente quando legalCase está presente no payload', () => {
    const linked = resolveMeetingCaseLink({
      ...baseMeeting,
      legalCase: {
        id: sampleCase.id,
        title: sampleCase.title,
        cnjNumber: sampleCase.cnjNumber,
        isSecretJustice: false,
      },
    });
    expect(linked?.id).toBe('case-trt15');
    expect(linked?.cnjNumber).toBe('0010842-77.2026.5.15.0042');
  });

  it('resolve via caseSummary ou caseId/legalCaseId usando casesById', () => {
    const casesById = new Map<string, LegalCaseListItem>([
      [sampleCase.id, sampleCase],
    ]);

    const viaCaseId = resolveMeetingCaseLink(
      { ...baseMeeting, caseId: sampleCase.id },
      casesById,
    );
    expect(viaCaseId?.cnjNumber).toBe('0010842-77.2026.5.15.0042');

    const viaLegalCaseId = resolveMeetingCaseLink(
      { ...baseMeeting, legalCaseId: sampleCase.id },
      casesById,
    );
    expect(viaLegalCaseId?.id).toBe('case-trt15');
  });

  it('resolve via índice reverso caseByMeetingId quando GET /meetings omite caseId/legalCase', () => {
    const caseByMeetingId = new Map<string, LegalCaseListItem>([
      ['m-1', sampleCase],
    ]);

    const resolved = resolveMeetingCaseLink(
      baseMeeting,
      undefined,
      caseByMeetingId,
    );
    expect(resolved?.id).toBe('case-trt15');
    expect(resolved?.cnjNumber).toBe('0010842-77.2026.5.15.0042');
  });

  it('retorna null quando a audiência realmente não pertence a nenhum processo', () => {
    expect(resolveMeetingCaseLink(baseMeeting, new Map(), new Map())).toBeNull();
  });
});
