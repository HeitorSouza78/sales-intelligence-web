import type { LegalCaseListItem, MeetingListItem } from '../services/api';

export interface ResolvedCaseLink {
  id: string;
  title: string;
  cnjNumber: string | null;
  isSecretJustice?: boolean;
}

type MeetingWithPossibleCaseFields = MeetingListItem & {
  legalCaseId?: string | null;
  caseSummary?: {
    id: string;
    title: string;
    cnjNumber: string | null;
    isSecretJustice?: boolean;
  } | null;
};

/**
 * Resolve de forma resiliente o vínculo de uma audiência com um processo,
 * cobrindo payloads diretos (legalCase, caseSummary, caseId, legalCaseId) e
 * o índice reverso meetingId -> LegalCase (quando GET /meetings omite caseId).
 */
export function resolveMeetingCaseLink(
  meeting: MeetingWithPossibleCaseFields,
  casesById?: ReadonlyMap<string, LegalCaseListItem>,
  caseByMeetingId?: ReadonlyMap<string, LegalCaseListItem>,
): ResolvedCaseLink | null {
  if (meeting.legalCase?.id) {
    return {
      id: meeting.legalCase.id,
      title: meeting.legalCase.title,
      cnjNumber: meeting.legalCase.cnjNumber ?? null,
      isSecretJustice: meeting.legalCase.isSecretJustice,
    };
  }

  if (meeting.caseSummary?.id) {
    return {
      id: meeting.caseSummary.id,
      title: meeting.caseSummary.title,
      cnjNumber: meeting.caseSummary.cnjNumber ?? null,
      isSecretJustice: meeting.caseSummary.isSecretJustice,
    };
  }

  const directCaseId = meeting.caseId || meeting.legalCaseId || null;
  if (directCaseId) {
    const found = casesById?.get(directCaseId);
    if (found) {
      return {
        id: found.id,
        title: found.title,
        cnjNumber: found.cnjNumber ?? null,
        isSecretJustice: found.isSecretJustice,
      };
    }
    return {
      id: directCaseId,
      title: 'Processo vinculado',
      cnjNumber: null,
    };
  }

  const reverseFound = caseByMeetingId?.get(meeting.id);
  if (reverseFound) {
    return {
      id: reverseFound.id,
      title: reverseFound.title,
      cnjNumber: reverseFound.cnjNumber ?? null,
      isSecretJustice: reverseFound.isSecretJustice,
    };
  }

  return null;
}
