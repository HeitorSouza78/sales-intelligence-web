import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  History,
  Loader2,
  Lock,
  Mic,
  Scale,
  Shield,
  Sparkles,
  Trash2,
  UploadCloud,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  addCaseMember,
  type CaseAuditLogItem,
  type CaseDocumentType,
  type CaseMemberRole,
  confirmAudioUpload,
  confirmCaseDocumentUpload,
  deleteCase,
  deleteCaseDocument,
  type DeletionCertificate,
  fetchCaseAuditLogs,
  fetchCaseById,
  fetchCaseDocumentDownloadUrl,
  fetchOrganizationMembers,
  type LegalCaseDetail,
  type MediaRetentionPolicy,
  type OrganizationMemberItem,
  removeCaseMember,
  requestAudioUploadUrl,
  requestCaseDocumentUploadUrl,
  requestUploadUrl,
  updateCase,
  uploadVideoToS3,
} from '../services/api';
import { CaseAnalysisTab } from '../components/CaseAnalysisTab';
import { ExportDocxModal } from '../components/ExportDocxModal';

type DossierTab = 'HEARINGS' | 'DOCUMENTS' | 'ANALYSIS' | 'SECURITY';

const DOC_TYPE_LABELS: Record<CaseDocumentType, string> = {
  PETICAO_INICIAL: 'Petição Inicial',
  CONTESTACAO: 'Contestação',
  DECISAO_SANEAMENTO: 'Decisão de Saneamento',
  REPLICA: 'Réplica',
  ATA_AUDIENCIA: 'Ata de Audiência',
  OUTRO: 'Outro Documento',
};

const RETENTION_LABELS: Record<MediaRetentionPolicy, string> = {
  IMMEDIATE_AFTER_TRANSCRIPT: 'Apagar mídia logo após transcrever',
  HOURS_24: '24 horas',
  DAYS_7: '7 dias',
  DAYS_30: '30 dias',
  DAYS_90: '90 dias',
};

function inferAudioMime(file: File): string {
  const raw = (file.type || '').split(';')[0].trim().toLowerCase();
  if (raw.startsWith('audio/')) return raw;
  const low = file.name.toLowerCase();
  if (low.endsWith('.ogg')) return 'audio/ogg';
  if (low.endsWith('.opus')) return 'audio/opus';
  if (low.endsWith('.m4a')) return 'audio/mp4';
  if (low.endsWith('.wav')) return 'audio/wav';
  if (low.endsWith('.webm')) return 'audio/webm';
  return 'audio/mpeg';
}

function isAudioFile(file: File): boolean {
  const low = file.name.toLowerCase();
  return (
    file.type.startsWith('audio/') ||
    /\.(mp3|m4a|ogg|opus|wav)$/i.test(low)
  );
}

interface BatchUploadItem {
  id: string;
  file: File;
  hearingLabel: string;
  status: 'PENDING' | 'UPLOADING' | 'DONE' | 'ERROR';
  error?: string;
}

export function CaseDetailPage() {
  const { id: caseId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isManager = user?.role === 'MANAGER';

  const [caseDetail, setCaseDetail] = useState<LegalCaseDetail | null>(null);
  const [activeTab, setActiveTab] = useState<DossierTab>('HEARINGS');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Batch upload modal (Aba 1)
  const [isBatchOpen, setIsBatchOpen] = useState(false);
  const [batchFiles, setBatchFiles] = useState<BatchUploadItem[]>([]);
  const [batchConsent, setBatchConsent] = useState(false);
  const [isRunningBatch, setIsRunningBatch] = useState(false);

  // PDF upload (Aba 2)
  const [docType, setDocType] = useState<CaseDocumentType>('PETICAO_INICIAL');
  const [docTitle, setDocTitle] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [isUploadingPdf, setIsUploadingPdf] = useState(false);
  const [expandedDocIds, setExpandedDocIds] = useState<Record<string, boolean>>(
    {},
  );

  // Segurança & Auditoria (Aba 3)
  const [auditLogs, setAuditLogs] = useState<CaseAuditLogItem[]>([]);
  const [orgMembers, setOrgMembers] = useState<OrganizationMemberItem[]>([]);
  const [newMemberUserId, setNewMemberUserId] = useState('');
  const [newMemberRole, setNewMemberRole] =
    useState<CaseMemberRole>('COLLABORATOR');
  const [isSavingSecurity, setIsSavingSecurity] = useState(false);

  // Delete Case Modal
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isDeletingCase, setIsDeletingCase] = useState(false);
  const [deletionCertificate, setDeletionCertificate] =
    useState<DeletionCertificate | null>(null);

  const loadCase = useCallback(async () => {
    if (!caseId) return;
    try {
      const data = await fetchCaseById(caseId);
      setCaseDetail(data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao carregar processo.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    if (!caseId) return;
    let active = true;
    fetchCaseById(caseId)
      .then((data) => {
        if (active) {
          setCaseDetail(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Erro ao carregar processo.',
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [caseId]);

  const loadSecurityData = useCallback(async () => {
    if (!caseId) return;
    const logs = await fetchCaseAuditLogs(caseId, 50).catch(() => []);
    setAuditLogs(logs);
    if (isManager) {
      const team = await fetchOrganizationMembers().catch(() => null);
      if (team) setOrgMembers(team.members);
    }
  }, [caseId, isManager]);

  useEffect(() => {
    if (activeTab === 'SECURITY') {
      void loadSecurityData();
    }
  }, [activeTab, loadSecurityData]);

  const handleBatchFilePick = (files: FileList | null) => {
    if (!files) return;
    const added: BatchUploadItem[] = Array.from(files).map((f, idx) => ({
      id: `${Date.now()}-${idx}-${f.name}`,
      file: f,
      hearingLabel: f.name.replace(/\.[^.]+$/, ''),
      status: 'PENDING',
    }));
    setBatchFiles((prev) => [...prev, ...added]);
  };

  const handleRunBatchUpload = async () => {
    if (!caseId || batchFiles.length === 0) return;
    if (!batchConsent) {
      setError(
        'Confirme a ciência de gravação / LGPD antes de enviar as audiências.',
      );
      return;
    }

    setIsRunningBatch(true);
    setError(null);

    for (const item of batchFiles) {
      if (item.status === 'DONE') continue;
      setBatchFiles((prev) =>
        prev.map((x) =>
          x.id === item.id ? { ...x, status: 'UPLOADING', error: undefined } : x,
        ),
      );
      try {
        const audio = isAudioFile(item.file);
        if (audio) {
          const mime = inferAudioMime(item.file);
          const up = await requestAudioUploadUrl({
            title: item.hearingLabel.trim() || item.file.name,
            fileSize: item.file.size,
            contentType: mime,
            source: 'AUDIO_UPLOAD',
            recordingConsentConfirmed: true,
            caseId,
            hearingLabel: item.hearingLabel.trim() || item.file.name,
          });
          await uploadVideoToS3(
            up.uploadUrl,
            item.file,
            up.contentType,
            up.requiredHeaders,
          );
          await confirmAudioUpload(up.meetingId);
        } else {
          const up = await requestUploadUrl(
            item.hearingLabel.trim() || item.file.name,
            item.file.size,
            undefined,
            true,
            {
              caseId,
              hearingLabel: item.hearingLabel.trim() || item.file.name,
              contentType: item.file.type || 'video/mp4',
            },
          );
          await uploadVideoToS3(
            up.uploadUrl,
            item.file,
            up.contentType,
            up.requiredHeaders,
          );
        }
        setBatchFiles((prev) =>
          prev.map((x) => (x.id === item.id ? { ...x, status: 'DONE' } : x)),
        );
      } catch (err) {
        setBatchFiles((prev) =>
          prev.map((x) =>
            x.id === item.id
              ? {
                  ...x,
                  status: 'ERROR',
                  error:
                    err instanceof Error ? err.message : 'Falha no upload.',
                }
              : x,
          ),
        );
      }
    }

    setIsRunningBatch(false);
    await loadCase();
  };

  const handleUploadPdf = async (e: FormEvent) => {
    e.preventDefault();
    if (!caseId || !docFile) return;
    setIsUploadingPdf(true);
    setError(null);
    setFeedback(null);

    try {
      const resolvedTitle =
        docTitle.trim() || docFile.name.replace(/\.pdf$/i, '');
      const upload = await requestCaseDocumentUploadUrl(caseId, {
        docType,
        title: resolvedTitle,
        fileName: docFile.name,
        fileSizeBytes: docFile.size,
        mimeType: 'application/pdf',
      });
      await uploadVideoToS3(
        upload.uploadUrl,
        docFile,
        'application/pdf',
        upload.requiredHeaders,
      );
      const confirmed = await confirmCaseDocumentUpload(
        caseId,
        upload.documentId,
      );
      setDocTitle('');
      setDocFile(null);
      setFeedback(
        confirmed.status === 'NEEDS_OCR'
          ? 'PDF salvo, mas detectado como escaneado (sem texto selecionável — OCR pendente).'
          : `PDF "${confirmed.title}" extraído e indexado com sucesso (${confirmed.pageCount ?? 1} página(s)).`,
      );
      await loadCase();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao enviar peça em PDF.',
      );
    } finally {
      setIsUploadingPdf(false);
    }
  };

  const handleDownloadPdf = async (docId: string) => {
    if (!caseId) return;
    try {
      const { downloadUrl } = await fetchCaseDocumentDownloadUrl(caseId, docId);
      window.open(downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao baixar PDF.');
    }
  };

  const handleDeletePdf = async (docId: string) => {
    if (!caseId) return;
    try {
      await deleteCaseDocument(caseId, docId);
      setFeedback('Peça processual removida do S3 e do banco.');
      await loadCase();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao excluir PDF.');
    }
  };

  const handleToggleSecret = async () => {
    if (!caseDetail) return;
    setIsSavingSecurity(true);
    try {
      await updateCase(caseDetail.id, {
        isSecretJustice: !caseDetail.isSecretJustice,
      });
      setFeedback('Configuração de Segredo de Justiça atualizada e auditada.');
      await loadCase();
      await loadSecurityData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao alterar sigilo.');
    } finally {
      setIsSavingSecurity(false);
    }
  };

  const handleRetentionChange = async (next: MediaRetentionPolicy) => {
    if (!caseDetail) return;
    setIsSavingSecurity(true);
    try {
      await updateCase(caseDetail.id, { mediaRetentionPolicy: next });
      setFeedback('Política de retenção efêmera atualizada e auditada.');
      await loadCase();
      await loadSecurityData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao alterar retenção.',
      );
    } finally {
      setIsSavingSecurity(false);
    }
  };

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!caseDetail || !newMemberUserId) return;
    try {
      await addCaseMember(caseDetail.id, {
        userId: newMemberUserId,
        role: newMemberRole,
      });
      setNewMemberUserId('');
      setFeedback('Membro autorizado adicionado ao processo.');
      await loadCase();
      await loadSecurityData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao adicionar membro.',
      );
    }
  };

  const handleRemoveMember = async (memberUserId: string) => {
    if (!caseDetail) return;
    try {
      await removeCaseMember(caseDetail.id, memberUserId);
      setFeedback('Acesso do membro revogado.');
      await loadCase();
      await loadSecurityData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao remover membro.');
    }
  };

  const handleConfirmDeleteCase = async () => {
    if (!caseDetail) return;
    setIsDeletingCase(true);
    try {
      const res = await deleteCase(caseDetail.id);
      setIsDeleteOpen(false);
      setIsDeletingCase(false);
      if (res.deletionCertificate) {
        setDeletionCertificate(res.deletionCertificate);
      } else {
        navigate('/cases');
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erro ao excluir processo.',
      );
      setIsDeletingCase(false);
    }
  };

  const handleDownloadDeletionCertificateTxt = (cert: DeletionCertificate) => {
    const lines = [
      'OITIVA — CERTIFICADO DE EXCLUSÃO LGPD / SIGILO PROCESSUAL',
      '========================================================================',
      `Protocolo:               ${cert.certificateId}`,
      `Data/Hora (UTC):         ${cert.deletedAtUtc}`,
      `Solicitado por:          ${cert.requestedBy.name} <${cert.requestedBy.email}> (ID: ${cert.requestedBy.userId})`,
      `Organização ID:          ${cert.organizationId}`,
      '',
      'REFERÊNCIA DO PROCESSO EXCLUÍDO',
      `Case ID:                 ${cert.caseReference.caseId}`,
      `Número CNJ:              ${cert.caseReference.cnjNumber}`,
      `Segredo de Justiça:      ${cert.caseReference.wasSecretJustice ? 'SIM' : 'NÃO'}`,
      '',
      'ESCOPO EXCLUÍDO DA BASE ATIVA E ARMAZENAMENTO S3',
      `Objetos S3 removidos:    ${cert.scopeDeleted.s3ObjectsDeleted}`,
      `Peças PDF removidas:     ${cert.scopeDeleted.documentsDeleted}`,
      `Audiências removidas:    ${cert.scopeDeleted.hearingsDeleted}`,
      `Vetores pgvector:        ${cert.scopeDeleted.vectorChunksDeleted}`,
      `Análises removidas:      ${cert.scopeDeleted.analysesDeleted}`,
      '',
      'POLÍTICAS DE CAMADAS RESIDUAIS / BACKUPS',
      cert.residualPolicies,
      '',
      'INTEGRIDADE CRIPTOGRÁFICA',
      `SHA-256:                 ${cert.integrityHashSha256}`,
      '========================================================================',
    ];
    const blob = new Blob([lines.join('\n')], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `certificado-exclusao-${cert.certificateId}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-12 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        Carregando dossiê do processo...
      </div>
    );
  }

  if (!caseDetail) {
    return (
      <div className="space-y-4">
        <Link
          to="/cases"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-950"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar para Processos
        </Link>
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800"
        >
          {error || 'Processo não encontrado.'}
        </div>
      </div>
    );
  }

  const partyLabel =
    caseDetail.area === 'TRABALHISTA'
      ? caseDetail.representingSide === 'AUTOR'
        ? 'Reclamante'
        : 'Reclamada'
      : caseDetail.representingSide === 'AUTOR'
        ? 'Autor'
        : 'Réu';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/cases"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-950"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar para Processos
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsExportOpen(true)}
            className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#6B1D33] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#521426]"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar Word (.docx)
          </button>

          <button
            type="button"
            onClick={() => setIsDeleteOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Excluir Processo (S3 + Banco)
          </button>
        </div>
      </div>

      {/* Cabeçalho do Dossiê */}
      <header className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          {caseDetail.cnjNumber && (
            <span className="rounded-md bg-[#2B0F18] px-2.5 py-1 font-mono text-xs font-semibold text-[#EAD09B]">
              {caseDetail.cnjNumber}
            </span>
          )}
          <span className="rounded-full bg-[#6B1D33]/10 px-2.5 py-0.5 text-xs font-semibold text-[#6B1D33] ring-1 ring-inset ring-[#6B1D33]/20">
            {caseDetail.area === 'TRABALHISTA' ? 'Trabalhista' : caseDetail.area === 'CIVEL' ? 'Cível' : 'Outro'}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            {caseDetail.court.replace('_', '-')}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            Polo: {partyLabel}
          </span>
          {caseDetail.isDemo && (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-600/20">
              <Sparkles className="h-3.5 w-3.5" />
              Processo Demo
            </span>
          )}
          {caseDetail.isSecretJustice && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/25">
              <Lock className="h-3.5 w-3.5" />
              Segredo de Justiça
            </span>
          )}
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            Retenção: {RETENTION_LABELS[caseDetail.mediaRetentionPolicy]}
          </span>
        </div>

        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">
          {caseDetail.title}
        </h1>
        {(caseDetail.clientPartyName || caseDetail.opposingPartyName) && (
          <p className="mt-1 text-sm text-slate-600">
            {caseDetail.clientPartyName || 'Cliente'} ×{' '}
            {caseDetail.opposingPartyName || 'Parte contrária'}
          </p>
        )}
      </header>

      {/* Banner discreto informativo */}
      <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
        Rotulação rápida de depoentes (Fase 2), detecção de confissões/contradições (Fase 3) e exportação .docx (Fase 4) serão acopladas diretamente sobre este dossiê.
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Abas */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {(
          [
            {
              id: 'HEARINGS',
              label: `Audiências (${caseDetail.meetings.length})`,
              icon: Video,
            },
            {
              id: 'DOCUMENTS',
              label: `Peças Processuais — PDF (${caseDetail.documents.length})`,
              icon: FileText,
            },
            {
              id: 'ANALYSIS',
              label: 'Análise Probatória',
              icon: Scale,
            },
            {
              id: 'SECURITY',
              label: 'Acesso & Auditoria',
              icon: Shield,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-[#6B1D33] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ABA 3 — Análise Probatória (Fase 3) */}
      {activeTab === 'ANALYSIS' && (
        <CaseAnalysisTab
          caseDetail={caseDetail}
          onAnalysisCompleted={() => void loadSecurityData()}
        />
      )}

      {/* ABA 1 — Audiências (Vídeos & Áudios) */}
      {activeTab === 'HEARINGS' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Gravações de Audiência Vinculadas
            </h2>
            <button
              type="button"
              onClick={() => {
                setBatchFiles([]);
                setBatchConsent(false);
                setIsBatchOpen(true);
              }}
              className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#6B1D33] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#521426]"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              Enviar Vídeos / Áudios (Lote)
            </button>
          </div>

          {caseDetail.meetings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
              Nenhuma audiência enviada neste processo ainda. Clique em “Enviar
              Vídeos / Áudios (Lote)” para subir um ou vários arquivos.
            </div>
          ) : (
            <div className="space-y-2.5">
              {caseDetail.meetings.map((m) => (
                <Link
                  key={m.id}
                  to={`/meetings/${m.id}`}
                  className="flex flex-col gap-2 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:border-slate-300 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700">
                        {m.mediaType === 'AUDIO' ? (
                          <Mic className="h-3 w-3" />
                        ) : (
                          <Video className="h-3 w-3" />
                        )}
                        {m.mediaType === 'AUDIO' ? 'Áudio' : 'Vídeo MP4'}
                      </span>
                      <span className="rounded-full bg-[#FBF6EB] px-2 py-0.5 text-[10.5px] font-semibold text-[#6B1D33] ring-1 ring-[#DFC99B]">
                        {m.status}
                      </span>
                      {m.mediaPurgedAt && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 ring-1 ring-amber-600/20">
                          Mídia removida — transcrição preservada
                        </span>
                      )}
                      {m.speakerProgress && m.speakerProgress.totalSpeakers > 0 && (
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold ring-1 ring-inset ${
                            m.speakerProgress.labeledSpeakers ===
                            m.speakerProgress.totalSpeakers
                              ? 'bg-emerald-50 text-emerald-800 ring-emerald-600/25'
                              : 'bg-amber-50 text-amber-800 ring-amber-600/25'
                          }`}
                        >
                          Depoentes: {m.speakerProgress.labeledSpeakers}/
                          {m.speakerProgress.totalSpeakers} identificados
                        </span>
                      )}
                      {(m.humanReviewedSegmentsCount ?? 0) > 0 && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                          {m.humanReviewedSegmentsCount} trecho(s) conferido(s)
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-bold text-slate-950">
                      {m.hearingLabel || m.title}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {new Date(m.createdAt).toLocaleString('pt-BR')}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center rounded-xl border border-[#DFC99B] bg-[#FBF6EB] px-3 py-1.5 text-xs font-semibold text-[#6B1D33]">
                    Rotular &amp; Revisar →
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ABA 2 — Peças Processuais (PDF) */}
      {activeTab === 'DOCUMENTS' && (
        <section className="space-y-5">
          <form
            onSubmit={(e) => void handleUploadPdf(e)}
            className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
          >
            <h2 className="text-sm font-bold text-slate-950">
              Enviar Peça Processual (PDF até 50 MB)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              O sistema extrai o texto página por página, detecta automaticamente
              PDFs escaneados sem OCR e indexa trechos para confrontar com a
              prova oral.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-800">
                  Tipo de Peça
                </label>
                <select
                  value={docType}
                  onChange={(e) =>
                    setDocType(e.target.value as CaseDocumentType)
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  {Object.entries(DOC_TYPE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                      {k === 'DECISAO_SANEAMENTO' &&
                      caseDetail.area === 'CIVEL'
                        ? ' (Destaque Cível)'
                        : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800">
                  Título da Peça (opcional)
                </label>
                <input
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Ex.: Petição Inicial — Horas Extras"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800">
                  Arquivo PDF *
                </label>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
                />
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="submit"
                disabled={!docFile || isUploadingPdf}
                className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#6B1D33] px-4 py-2 text-xs font-semibold text-white hover:bg-[#521426] disabled:opacity-50"
              >
                {isUploadingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="h-3.5 w-3.5" />
                )}
                {isUploadingPdf ? 'Extraindo páginas...' : 'Enviar e Extrair PDF'}
              </button>
            </div>
          </form>

          {/* Lista de PDFs */}
          <div className="space-y-3">
            {caseDetail.documents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                Nenhuma peça processual enviada neste dossiê ainda.
              </div>
            ) : (
              caseDetail.documents.map((doc) => {
                const claims = doc.structuredClaims?.items ?? [];
                const expanded = Boolean(expandedDocIds[doc.id]);

                return (
                  <div
                    key={doc.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700">
                            {DOC_TYPE_LABELS[doc.docType]}
                          </span>
                          {doc.status === 'READY' && (
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
                              Extraído · {doc.pageCount ?? 1} pág(s)
                            </span>
                          )}
                          {doc.status === 'NEEDS_OCR' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-600/25">
                              <AlertTriangle className="h-3 w-3" />
                              PDF escaneado — OCR pendente
                            </span>
                          )}
                          {doc.status === 'FAILED' && (
                            <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                              Falha na extração
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-slate-950">
                          {doc.title}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {doc.fileName}
                        </p>
                        {doc.errorMessage && (
                          <p className="mt-1 text-xs text-amber-800">
                            {doc.errorMessage}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {claims.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedDocIds((prev) => ({
                                ...prev,
                                [doc.id]: !prev[doc.id],
                              }))
                            }
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Pontos Extraídos ({claims.length})
                            {expanded ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDownloadPdf(doc.id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Baixar PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeletePdf(doc.id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Excluir
                        </button>
                      </div>
                    </div>

                    {expanded && claims.length > 0 && (
                      <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                        {claims.map((c) => (
                          <div
                            key={c.id}
                            className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-slate-900">
                                {c.topic}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold ${
                                  c.anchored
                                    ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-600/25'
                                    : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                {c.anchored
                                  ? `Ancorado na pág. ${c.pageNumber}`
                                  : `Pág. ${c.pageNumber} — conferir`}
                              </span>
                            </div>
                            <p className="mt-1 text-slate-700">{c.summary}</p>
                            {c.excerpt && (
                              <p className="mt-1 italic text-slate-500">
                                “{c.excerpt}”
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* ABA 3 — Acesso & Auditoria */}
      {activeTab === 'SECURITY' && (
        <section className="space-y-6">
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Controles de Sigilo & Retenção */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-950">
                <Lock className="h-4 w-4 text-amber-700" />
                Controles de Sigilo &amp; Retenção Efêmera
              </h2>

              <div className="mt-4 space-y-4">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      Segredo de Justiça
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Bloqueia acesso (403) para qualquer usuário da organização
                      que não esteja listado como membro abaixo.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSavingSecurity}
                    onClick={() => void handleToggleSecret()}
                    className={`shrink-0 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      caseDetail.isSecretJustice
                        ? 'bg-amber-600 text-white hover:bg-amber-700'
                        : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    {caseDetail.isSecretJustice ? 'Ativado' : 'Desativado'}
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-800">
                    Política de retenção de vídeo / áudio no S3
                  </label>
                  <select
                    disabled={isSavingSecurity}
                    value={caseDetail.mediaRetentionPolicy}
                    onChange={(e) =>
                      void handleRetentionChange(
                        e.target.value as MediaRetentionPolicy,
                      )
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    {Object.entries(RETENTION_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Membros com Acesso */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-950">
                <Users className="h-4 w-4 text-[#6B1D33]" />
                Membros Autorizados ({caseDetail.members.length})
              </h2>

              <ul className="mt-3 space-y-2">
                {caseDetail.members.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {m.user.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {m.user.email} · <span className="font-mono">{m.role}</span>
                      </p>
                    </div>
                    {m.role !== 'OWNER' && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveMember(m.userId)}
                        className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        Remover
                      </button>
                    )}
                  </li>
                ))}
              </ul>

              {orgMembers.length > 0 && (
                <form
                  onSubmit={(e) => void handleAddMember(e)}
                  className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3"
                >
                  <select
                    value={newMemberUserId}
                    onChange={(e) => setNewMemberUserId(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  >
                    <option value="">Selecionar membro do escritório...</option>
                    {orgMembers.map((om) => (
                      <option key={om.id} value={om.id}>
                        {om.name} ({om.email})
                      </option>
                    ))}
                  </select>
                  <select
                    value={newMemberRole}
                    onChange={(e) =>
                      setNewMemberRole(e.target.value as CaseMemberRole)
                    }
                    className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="COLLABORATOR">Colaborador</option>
                    <option value="VIEWER">Leitor</option>
                  </select>
                  <button
                    type="submit"
                    disabled={!newMemberUserId}
                    className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#6B1D33] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#521426] disabled:opacity-50"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Adicionar
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Log de Auditoria de Acesso */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-950">
              <History className="h-4 w-4 text-slate-600" />
              Log de Auditoria de Acesso (Segredo de Justiça / LGPD)
            </h2>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Data/Hora</th>
                    <th className="py-2 pr-3">Usuário</th>
                    <th className="py-2 pr-3">Ação</th>
                    <th className="py-2 pr-3">Recurso</th>
                    <th className="py-2">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 pr-3 font-mono text-[11px] text-slate-600">
                        {new Date(log.createdAt).toLocaleString('pt-BR')}
                      </td>
                      <td className="py-2 pr-3 text-slate-800">
                        {log.user?.name || 'Sistema'}
                      </td>
                      <td className="py-2 pr-3 font-mono font-semibold text-slate-900">
                        {log.action}
                      </td>
                      <td className="py-2 pr-3 font-mono text-[11px] text-slate-600">
                        {log.resourceType}
                      </td>
                      <td className="py-2 font-mono text-[11px] text-slate-500">
                        {log.ipAddress || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Modal Upload em Lote de Audiências */}
      {isBatchOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B090F]/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-950">
                Enviar Vídeos / Áudios em Lote
              </h3>
              <button
                type="button"
                disabled={isRunningBatch}
                onClick={() => setIsBatchOpen(false)}
                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center hover:border-indigo-400">
              <UploadCloud className="h-7 w-7 text-[#6B1D33]" />
              <span className="mt-2 text-xs font-semibold text-slate-800">
                Selecione um ou múltiplos arquivos (.mp4, .webm, .mp3, .m4a,
                .ogg, .opus, .wav)
              </span>
              <input
                type="file"
                multiple
                accept="video/mp4,video/webm,audio/*,.mp3,.m4a,.ogg,.opus,.wav"
                onChange={(e) => handleBatchFilePick(e.target.files)}
                className="sr-only"
              />
            </label>

            {batchFiles.length > 0 && (
              <div className="mt-4 space-y-2.5">
                {batchFiles.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-[11px] text-slate-600">
                        {item.file.name} (
                        {(item.file.size / (1024 * 1024)).toFixed(2)} MB)
                      </span>
                      <span className="font-mono text-[10.5px] font-semibold">
                        {item.status}
                      </span>
                    </div>
                    <input
                      type="text"
                      disabled={isRunningBatch || item.status === 'DONE'}
                      value={item.hearingLabel}
                      onChange={(e) =>
                        setBatchFiles((prev) =>
                          prev.map((x) =>
                            x.id === item.id
                              ? { ...x, hearingLabel: e.target.value }
                              : x,
                          ),
                        )
                      }
                      placeholder='Rótulo (ex.: "Depoimento Preposto", "Testemunha 1 Autor")'
                      className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    />
                    {item.error && (
                      <p className="mt-1 text-[11px] text-rose-700">
                        {item.error}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <label className="mt-4 flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={batchConsent}
                onChange={(e) => setBatchConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300"
              />
              <span>
                Confirmo ciência/base legal (LGPD / CPC art. 367 §5º) para
                processamento destas gravações de audiência.
              </span>
            </label>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={isRunningBatch}
                onClick={() => setIsBatchOpen(false)}
                className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Fechar
              </button>
              <button
                type="button"
                disabled={isRunningBatch || batchFiles.length === 0}
                onClick={() => void handleRunBatchUpload()}
                className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#6B1D33] px-4 py-2 text-xs font-semibold text-white hover:bg-[#521426] disabled:opacity-50"
              >
                {isRunningBatch && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Enviar {batchFiles.length} arquivo(s)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Exportação Forense Word (.docx) */}
      {isExportOpen && (
        <ExportDocxModal
          caseId={caseDetail.id}
          caseTitle={caseDetail.title}
          isSecretJustice={caseDetail.isSecretJustice}
          onClose={() => setIsExportOpen(false)}
          onExported={() => {
            setFeedback(
              'Caderno de Prova (.docx) baixado e registrado na trilha de auditoria.',
            );
            void loadSecurityData();
          }}
        />
      )}

      {/* Modal Excluir Processo */}
      {isDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B090F]/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-rose-900">
              Excluir Processo Permanentemente (S3 + Banco)?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Esta ação apaga permanentemente todos os PDFs do processo, todos
              os vídeos/áudios de audiências vinculadas no Amazon S3 e o dossiê
              completo no banco de dados (conformidade LGPD / Sigilo). Não pode
              ser desfeita.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isDeletingCase}
                onClick={() => setIsDeleteOpen(false)}
                className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingCase}
                onClick={() => void handleConfirmDeleteCase()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {isDeletingCase && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirmar Exclusão Total
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Certificado de Exclusão LGPD / Sigilo */}
      {deletionCertificate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B090F]/70 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="deletion-certificate-title"
            className="w-full max-w-xl rounded-2xl border border-[#DFC99B] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B0F18] text-[#C99D4E]">
                <Shield className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3
                  id="deletion-certificate-title"
                  className="font-editorial text-lg font-bold text-[#1F191C]"
                >
                  Certificado de Exclusão LGPD / Sigilo
                </h3>
                <p className="mt-0.5 text-xs text-[#5A4D52]">
                  Exclusão concluída com remoção de mídias S3, peças, audiências
                  e vetores semânticos (pgvector).
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] p-4 font-mono text-[11px] text-[#1F191C]">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-[#5A4D52]">Protocolo:</span>
                <strong className="text-[#6B1D33]">
                  {deletionCertificate.certificateId}
                </strong>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-[#5A4D52]">Data/Hora (UTC):</span>
                <span>{deletionCertificate.deletedAtUtc}</span>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-[#5A4D52]">CNJ / Referência:</span>
                <span>{deletionCertificate.caseReference.cnjNumber}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 border-t border-[#E5DEC9] pt-2 sm:grid-cols-5">
                <div>
                  <span className="block text-[10px] text-[#5A4D52]">S3</span>
                  <strong>
                    {deletionCertificate.scopeDeleted.s3ObjectsDeleted}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-[#5A4D52]">PDFs</span>
                  <strong>
                    {deletionCertificate.scopeDeleted.documentsDeleted}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-[#5A4D52]">
                    Audiências
                  </span>
                  <strong>
                    {deletionCertificate.scopeDeleted.hearingsDeleted}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-[#5A4D52]">
                    Vetores
                  </span>
                  <strong>
                    {deletionCertificate.scopeDeleted.vectorChunksDeleted}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-[#5A4D52]">
                    Análises
                  </span>
                  <strong>
                    {deletionCertificate.scopeDeleted.analysesDeleted}
                  </strong>
                </div>
              </div>
              <div className="border-t border-[#E5DEC9] pt-2">
                <span className="block text-[10px] text-[#5A4D52]">
                  Hash de Integridade (SHA-256):
                </span>
                <code className="break-all text-[10px] text-[#1F191C]">
                  {deletionCertificate.integrityHashSha256}
                </code>
              </div>
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-[#5A4D52]">
              {deletionCertificate.residualPolicies}
            </p>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  handleDownloadDeletionCertificateTxt(deletionCertificate)
                }
                className="oitiva-focus inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#DFC99B] bg-[#FBF6EB] px-4 py-2 text-xs font-semibold text-[#6B1D33] hover:bg-[#F4EAD2]"
              >
                <Download className="h-3.5 w-3.5" />
                Baixar Certificado (.txt)
              </button>
              <button
                type="button"
                onClick={() => navigate('/cases')}
                className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#6B1D33] px-4 py-2 text-xs font-semibold text-white hover:bg-[#521426]"
              >
                Voltar aos Processos
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
