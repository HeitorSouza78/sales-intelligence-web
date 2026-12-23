import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CaseAnalysisRecord } from '../services/api';
import { ExportDocxModal } from './ExportDocxModal';
import { ToastProvider } from './ui/ToastProvider';

const exportCaseDocxMock = vi.fn();
const fetchLatestCaseAnalysisMock = vi.fn();

vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof import('../services/api')>(
    '../services/api',
  );
  return {
    ...actual,
    exportCaseDocx: (...args: unknown[]) => exportCaseDocxMock(...args),
    fetchLatestCaseAnalysis: (...args: unknown[]) =>
      fetchLatestCaseAnalysisMock(...args),
  };
});

function makeAnalysis(): CaseAnalysisRecord {
  return {
    id: 'an-1',
    organizationId: 'org-1',
    caseId: 'case-1',
    createdByUserId: 'u-1',
    status: 'COMPLETED',
    modelId: 'amazon.nova-pro-v1:0',
    selectedTheses: [],
    customPoints: null,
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
          id: 'w-1',
          topic: 'Jornada',
          severity: 'ALTA',
          explanation: 'Divergência de horário.',
          statementA: {
            anchored: true,
            meetingId: 'm-1',
            hearingLabel: 'Audiência 1',
            segmentIds: ['S001'],
            startSeconds: 10,
            endSeconds: 15,
            speakerKey: 'Speaker 0',
            verbatimQuote: 'Saía às 18h.',
            evidentiaryWeight: 'CONFESSION_CAPABLE',
          },
          statementB: {
            anchored: true,
            meetingId: 'm-1',
            hearingLabel: 'Audiência 1',
            segmentIds: ['S002'],
            startSeconds: 30,
            endSeconds: 35,
            speakerKey: 'Speaker 1',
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
        witnessContradictionsCount: 1,
        proceduralIncidentsCount: 0,
        discardedUnanchoredCount: 0,
      },
    },
  };
}

describe('ExportDocxModal', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    exportCaseDocxMock.mockReset();
    fetchLatestCaseAnalysisMock.mockReset();

    // Stub URL.createObjectURL / revokeObjectURL para jsdom
    if (!URL.createObjectURL) {
      Object.defineProperty(URL, 'createObjectURL', {
        writable: true,
        value: vi.fn(() => 'blob:mock-docx'),
      });
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-docx');
    }
    if (!URL.revokeObjectURL) {
      Object.defineProperty(URL, 'revokeObjectURL', {
        writable: true,
        value: vi.fn(),
      });
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    }

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  function renderModal(props: Partial<Parameters<typeof ExportDocxModal>[0]> = {}) {
    const onClose = props.onClose ?? vi.fn();
    const onExported = props.onExported ?? vi.fn();
    act(() => {
      root.render(
        createElement(
          ToastProvider,
          null,
          createElement(ExportDocxModal, {
            caseId: 'case-1',
            caseTitle: 'Processo Teste TRT-15',
            isSecretJustice: false,
            latestAnalysis: makeAnalysis(),
            onClose,
            onExported,
            ...props,
          }),
        ),
      );
    });
    return { onClose, onExported };
  }

  function findButton(labelIncludes: string): HTMLButtonElement {
    const buttons = Array.from(document.querySelectorAll('button'));
    const found = buttons.find((b) =>
      (b.textContent ?? '').includes(labelIncludes),
    );
    if (!found) {
      throw new Error(`Botão "${labelIncludes}" não encontrado.`);
    }
    return found as HTMLButtonElement;
  }

  it('exige justificativa >= 8 chars em Segredo de Justiça antes de liberar exportação', () => {
    renderModal({ isSecretJustice: true });
    const downloadBtn = findButton('Baixar Caderno de Prova');
    expect(downloadBtn.disabled).toBe(true);

    const input = document.getElementById(
      'export-docx-justification',
    ) as HTMLInputElement;
    expect(input).toBeTruthy();

    act(() => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )?.set;
      setter?.call(input, 'Razões Finais — prazo fatal');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });

    expect(findButton('Baixar Caderno de Prova').disabled).toBe(false);
  });

  it('previne duplo clique e conclui exportação preservando contrato do payload', async () => {
    let resolveExport!: (value: { blob: Blob; fileName: string }) => void;
    exportCaseDocxMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveExport = resolve;
        }),
    );

    const { onClose, onExported } = renderModal();
    const downloadBtn = findButton('Baixar Caderno de Prova');

    act(() => {
      downloadBtn.click();
      downloadBtn.click();
    });

    expect(exportCaseDocxMock).toHaveBeenCalledTimes(1);
    expect(exportCaseDocxMock).toHaveBeenCalledWith('case-1', {
      analysisId: 'an-1',
      onlyVerifiedFindings: false,
      includeDocumentContradictions: true,
      includeWitnessContradictions: true,
      includeThesisMatrix: true,
      includeIncidents: true,
      includeFullTranscript: false,
    });

    await act(async () => {
      resolveExport({
        blob: new Blob(['docx-bytes'], {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        }),
        fileName: 'caderno-prova.docx',
      });
      await Promise.resolve();
    });

    expect(onExported).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('exibe erro acionável quando o servidor falha ou retorna arquivo vazio', async () => {
    exportCaseDocxMock.mockResolvedValueOnce({
      blob: new Blob([], { type: 'application/octet-stream' }),
      fileName: 'vazio.docx',
    });

    const { onClose } = renderModal();
    const downloadBtn = findButton('Baixar Caderno de Prova');

    await act(async () => {
      downloadBtn.click();
      await Promise.resolve();
    });

    expect(onClose).not.toHaveBeenCalled();
    const alert = document.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('arquivo vazio');
  });
});
