import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Eye,
  FileText,
  History,
  Lock,
  Mic,
  Play,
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
import {
  AnimatedTabs,
  Button,
  Card,
  CheckboxField,
  DetailPageSkeleton,
  EmptyState,
  ErrorState,
  FieldLabel,
  Input,
  InteractiveDropzone,
  Modal,
  Select,
  StatusBadge,
  type OitivaBadgeStatus,
} from '../components/ui';
import { setDynamicBreadcrumbLabel } from '../services/breadcrumbContext';

type DossierTab = 'HEARINGS' | 'DOCUMENTS' | 'ANALYSIS' | 'SECURITY';
type AuditFilterMode = 'ALL' | 'ACTIONS' | 'VIEWS';

const AUDIT_ACTION_LABELS: Record<string, string> = {
  VIEW_CASE: 'Visualizou o dossiê',
  PLAY_MEDIA: 'Reproduziu mídia da audiência',
  LABEL_SPEAKERS: 'Rotulou depoentes',
  EDIT_TRANSCRIPT: 'Editou trecho da transcrição',
  VERIFY_SEGMENT: 'Conferiu fala no áudio',
  RUN_CROSS_ANALYSIS: 'Executou Análise Probatória',
  VERIFY_FINDING: 'Conferiu achado probatório',
  EXPORT_DOCX: 'Exportou Caderno (.docx)',
  PURGE_MEDIA: 'Expurgou mídia (retenção efêmera)',
  UPDATE_CASE: 'Atualizou configurações do processo',
  ADD_MEMBER: 'Autorizou membro no processo',
  REMOVE_MEMBER: 'Revogou acesso de membro',
  UPLOAD_DOCUMENT: 'Anexou peça processual (PDF)',
  DELETE_DOCUMENT: 'Removeu peça processual (PDF)',
  CREATE_CASE: 'Criou o dossiê do processo',
};

const AUDIT_RESOURCE_LABELS: Record<string, string> = {
  LEGAL_CASE: 'Dossiê',
  CASE_DOCUMENT: 'Peça PDF',
  MEETING: 'Audiência',
  CASE_ANALYSIS: 'Análise Probatória',
  CASE_MEMBER: 'Permissão de Membro',
};

function formatAuditAction(action: string): string {
  return (
    AUDIT_ACTION_LABELS[action] ??
    action
      .toLowerCase()
      .replace(/_/g, ' ')
      .replace(/^\w/, (c) => c.toUpperCase())
  );
}

function formatAuditResource(resourceType: string): string {
  return AUDIT_RESOURCE_LABELS[resourceType] ?? resourceType;
}

function formatAuditIp(ip?: string | null): string {
  if (!ip) return '—';
  const trimmed = ip.trim();
  if (
    trimmed === '::1' ||
    trimmed === '127.0.0.1' ||
    trimmed === '::ffff:127.0.0.1'
  ) {
    return `Acesso local (${trimmed})`;
  }
  return trimmed;
}

interface GroupedAuditRow {
  key: string;
  primary: CaseAuditLogItem;
  items: CaseAuditLogItem[];
  isViewGroup: boolean;
}

function groupAuditLogs(logs: CaseAuditLogItem[]): GroupedAuditRow[] {
  const result: GroupedAuditRow[] = [];
  for (const log of logs) {
    const last = result[result.length - 1];
    const sameUser =
      (last?.primary.user?.id ?? last?.primary.user?.name ?? '') ===
      (log.user?.id ?? log.user?.name ?? '');
    if (
      last &&
      log.action === 'VIEW_CASE' &&
      last.primary.action === 'VIEW_CASE' &&
      sameUser
    ) {
      last.items.push(log);
      last.isViewGroup = true;
    } else {
      result.push({
        key: log.id,
        primary: log,
        items: [log],
        isViewGroup: false,
      });
    }
  }
  return result;
}

function mapMeetingStatus(status: string): {
  badge: OitivaBadgeStatus;
  label: string;
} {
  switch (status) {
    case 'COMPLETED':
      return { badge: 'completed', label: 'Transcrita' };
    case 'PROCESSING':
      return { badge: 'processing', label: 'Processando' };
    case 'FAILED':
      return { badge: 'failed', label: 'Falhou' };
    default:
      return { badge: 'pending', label: 'Na fila' };
  }
}

const MEMBER_ROLE_LABELS: Record<CaseMemberRole, string> = {
  OWNER: 'Proprietário',
  COLLABORATOR: 'Colaborador',
  VIEWER: 'Leitor',
};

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

  // Segurança & Auditoria (Aba 4)
  const [auditLogs, setAuditLogs] = useState<CaseAuditLogItem[]>([]);
  const [auditFilter, setAuditFilter] = useState<AuditFilterMode>('ALL');
  const [expandedAuditGroups, setExpandedAuditGroups] = useState<
    Record<string, boolean>
  >({});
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

  useEffect(() => {
    if (!caseDetail) return;
    const path = `/cases/${caseDetail.id}`;
    setDynamicBreadcrumbLabel(path, caseDetail.cnjNumber || caseDetail.title);
    return () => {
      setDynamicBreadcrumbLabel(path, null);
    };
  }, [caseDetail]);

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

  const groupedAuditRows = useMemo(() => {
    const filtered = auditLogs.filter((log) => {
      if (auditFilter === 'VIEWS') return log.action === 'VIEW_CASE';
      if (auditFilter === 'ACTIONS') return log.action !== 'VIEW_CASE';
      return true;
    });
    return groupAuditLogs(filtered);
  }, [auditFilter, auditLogs]);

  if (isLoading) {
    return <DetailPageSkeleton label="Carregando dossiê do processo" />;
  }

  if (!caseDetail) {
    return (
      <div className="space-y-4">
        <Link
          to="/cases"
          className="oitiva-focus inline-flex items-center gap-1.5 rounded-lg text-xs font-semibold text-[#5A4D52] transition hover:text-[#1F191C]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Voltar para Processos
        </Link>
        <ErrorState
          title="Não foi possível abrir o dossiê"
          message={
            error ||
            'Processo não encontrado ou acesso restrito por Segredo de Justiça.'
          }
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadCase()}
            >
              Tentar novamente
            </Button>
          }
        />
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

  const dossierTabs = [
    {
      id: 'HEARINGS' as const,
      label: 'Audiências',
      count: caseDetail.meetings.length,
      icon: <Video className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      id: 'DOCUMENTS' as const,
      label: 'Peças (PDF)',
      count: caseDetail.documents.length,
      icon: <FileText className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      id: 'ANALYSIS' as const,
      label: 'Análise Probatória',
      icon: <Scale className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      id: 'SECURITY' as const,
      label: 'Acesso & Auditoria',
      icon: <Shield className="h-3.5 w-3.5" aria-hidden="true" />,
    },
  ];

  return (
    <div className="min-w-0 space-y-6">
      {/* Barra superior de ações */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/cases"
          className="oitiva-focus inline-flex items-center gap-1.5 rounded-lg text-xs font-semibold text-[#5A4D52] transition hover:text-[#1F191C]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Voltar para Processos
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsExportOpen(true)}
            leftIcon={<Download className="h-3.5 w-3.5" />}
          >
            Exportar Word (.docx)
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsDeleteOpen(true)}
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            className="border-[#9F1239]/25 text-[#9F1239] hover:border-[#9F1239]/40 hover:bg-[#FFF1F2]"
          >
            Excluir Processo
          </Button>
        </div>
      </div>

      {/* Cabeçalho Editorial do Dossiê */}
      <Card padding="lg">
        <div className="flex flex-wrap items-center gap-2">
          {caseDetail.cnjNumber && (
            <span className="rounded-md bg-[#2B0F18] px-2.5 py-1 font-mono text-xs font-semibold text-[#EAD09B]">
              {caseDetail.cnjNumber}
            </span>
          )}
          <span className="rounded-full bg-[#6B1D33]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#6B1D33] ring-1 ring-inset ring-[#6B1D33]/20">
            {caseDetail.area === 'TRABALHISTA'
              ? 'Trabalhista'
              : caseDetail.area === 'CIVEL'
                ? 'Cível'
                : 'Outro'}
          </span>
          <span className="rounded-full border border-[#E5DEC9] bg-[#F7F4EE] px-2.5 py-0.5 text-[11px] font-medium text-[#3F3539]">
            {caseDetail.court.replace('_', '-')}
          </span>
          <span className="rounded-full border border-[#E5DEC9] bg-[#F7F4EE] px-2.5 py-0.5 text-[11px] font-medium text-[#5A4D52]">
            Polo: {partyLabel}
          </span>
          {caseDetail.isDemo && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF5E6] px-2.5 py-0.5 text-[11px] font-semibold text-[#7C5818] ring-1 ring-inset ring-[#B5893D]/40">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Processo Demo
            </span>
          )}
          {caseDetail.isSecretJustice && <StatusBadge status="restricted" />}
        </div>

        <h1 className="font-editorial mt-3.5 text-2xl font-semibold tracking-tight text-[#1F191C] sm:text-3xl">
          {caseDetail.title}
        </h1>
        {(caseDetail.clientPartyName || caseDetail.opposingPartyName) && (
          <p className="mt-1.5 text-sm text-[#5A4D52]">
            {caseDetail.clientPartyName || 'Cliente'}{' '}
            <span className="text-[#8B7E83]">×</span>{' '}
            {caseDetail.opposingPartyName || 'Parte contrária'}
          </p>
        )}

        <dl className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#E5DEC9]/80 pt-3.5 text-xs text-[#5A4D52]">
          <div className="inline-flex items-center gap-1.5">
            <Video className="h-3.5 w-3.5 text-[#6B1D33]" aria-hidden="true" />
            <dt className="sr-only">Audiências</dt>
            <dd>
              <strong className="font-mono text-[#1F191C]">
                {caseDetail.meetings.length}
              </strong>{' '}
              {caseDetail.meetings.length === 1 ? 'audiência' : 'audiências'}
            </dd>
          </div>
          <div className="inline-flex items-center gap-1.5">
            <FileText
              className="h-3.5 w-3.5 text-[#6B1D33]"
              aria-hidden="true"
            />
            <dt className="sr-only">Peças PDF</dt>
            <dd>
              <strong className="font-mono text-[#1F191C]">
                {caseDetail.documents.length}
              </strong>{' '}
              {caseDetail.documents.length === 1 ? 'peça PDF' : 'peças PDF'}
            </dd>
          </div>
          <div className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-[#6B1D33]" aria-hidden="true" />
            <dt className="sr-only">Membros autorizados</dt>
            <dd>
              <strong className="font-mono text-[#1F191C]">
                {caseDetail.members.length}
              </strong>{' '}
              {caseDetail.members.length === 1
                ? 'membro autorizado'
                : 'membros autorizados'}
            </dd>
          </div>
          <div className="inline-flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5 text-[#B5893D]" aria-hidden="true" />
            <dt className="text-[#786B70]">Retenção:</dt>
            <dd className="font-medium text-[#1F191C]">
              {RETENTION_LABELS[caseDetail.mediaRetentionPolicy]}
            </dd>
          </div>
        </dl>
      </Card>

      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-[#9F1239]/25 bg-[#FFF1F2] px-4 py-3 text-sm text-[#9F1239]"
        >
          <div className="flex items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Fechar alerta"
            className="oitiva-focus cursor-pointer rounded-md p-0.5 text-[#9F1239]/70 hover:text-[#9F1239]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {feedback && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-[#0F6B4A]/25 bg-[#ECFDF5] px-4 py-3 text-sm text-[#0F6B4A]">
          <div className="flex items-start gap-2">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Fechar aviso"
            className="oitiva-focus cursor-pointer rounded-md p-0.5 text-[#0F6B4A]/70 hover:text-[#0F6B4A]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Navegação de Abas do Dossiê */}
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <AnimatedTabs
          items={dossierTabs}
          value={activeTab}
          onChange={setActiveTab}
          ariaLabel="Seções do dossiê processual"
          variant="pill"
          size="sm"
          layoutId="oitiva-case-detail-tabs"
        />
      </div>

      {/* ABA 3 — Análise Probatória (Fase 3 / 6B) */}
      {activeTab === 'ANALYSIS' && (
        <CaseAnalysisTab
          caseDetail={caseDetail}
          onAnalysisCompleted={() => void loadSecurityData()}
        />
      )}

      {/* ABA 1 — Audiências (Vídeos & Áudios) */}
      {activeTab === 'HEARINGS' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-editorial text-lg font-semibold text-[#1F191C]">
                Gravações de Audiência Vinculadas
              </h2>
              <p className="text-xs text-[#5A4D52]">
                Abra uma gravação para rotular depoentes, editar trechos e
                conferir a prova oral no áudio.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setBatchFiles([]);
                setBatchConsent(false);
                setIsBatchOpen(true);
              }}
              leftIcon={<UploadCloud className="h-3.5 w-3.5" />}
            >
              Enviar Vídeos / Áudios (Lote)
            </Button>
          </div>

          {caseDetail.meetings.length === 0 ? (
            <EmptyState
              icon={<Video className="h-6 w-6" />}
              title="Nenhuma audiência enviada neste processo"
              description="Suba uma ou várias gravações (.mp4, .webm, .mp3, .m4a, .ogg, .wav) para transcrever, identificar depoentes e cruzar com as peças."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setBatchFiles([]);
                    setBatchConsent(false);
                    setIsBatchOpen(true);
                  }}
                  leftIcon={<UploadCloud className="h-3.5 w-3.5" />}
                >
                  Enviar primeira gravação
                </Button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {caseDetail.meetings.map((m) => {
                const statusMeta = mapMeetingStatus(m.status);
                return (
                  <Link
                    key={m.id}
                    to={`/meetings/${m.id}`}
                    className="oitiva-focus group flex flex-col gap-3 rounded-2xl border border-[#E5DEC9] bg-white p-4 shadow-xs transition hover:border-[#B5893D]/60 hover:bg-[#FDFBF7] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-2">
                      {/* Linha 1: Título + Status Principal */}
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-[#1F191C] transition-colors group-hover:text-[#6B1D33]">
                          {m.hearingLabel || m.title}
                        </p>
                        <StatusBadge
                          status={statusMeta.badge}
                          label={statusMeta.label}
                        />
                      </div>

                      {/* Linha 2: Metadados em chips com flex-wrap sem truncamento */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#E5DEC9] bg-[#F7F4EE] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#3F3539]">
                          {m.mediaType === 'AUDIO' ? (
                            <Mic className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <Video className="h-3 w-3" aria-hidden="true" />
                          )}
                          {m.mediaType === 'AUDIO' ? 'Áudio' : 'Vídeo MP4'}
                        </span>
                        {m.speakerProgress &&
                          m.speakerProgress.totalSpeakers > 0 && (
                            <span
                              className={`rounded-full px-2.5 py-0.5 font-mono text-[10.5px] font-semibold ring-1 ring-inset ${
                                m.speakerProgress.labeledSpeakers ===
                                m.speakerProgress.totalSpeakers
                                  ? 'bg-[#ECFDF5] text-[#0F6B4A] ring-[#0F6B4A]/25'
                                  : 'bg-[#FFFBEB] text-[#92400E] ring-[#B5893D]/40'
                              }`}
                            >
                              Depoentes: {m.speakerProgress.labeledSpeakers}/
                              {m.speakerProgress.totalSpeakers} identificados
                            </span>
                          )}
                        {(m.humanReviewedSegmentsCount ?? 0) > 0 && (
                          <StatusBadge
                            status="human_verified"
                            label={`${m.humanReviewedSegmentsCount} trecho(s) conferido(s)`}
                          />
                        )}
                        {m.mediaPurgedAt && (
                          <span className="rounded-full bg-[#FBF5E6] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#7C5818] ring-1 ring-[#B5893D]/35">
                            Mídia removida — transcrição preservada
                          </span>
                        )}
                        <span className="font-mono text-[10.5px] text-[#786B70]">
                          · {new Date(m.createdAt).toLocaleString('pt-BR')}
                        </span>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center self-start rounded-xl border border-[#DFC99B] bg-[#FBF6EB] px-3 py-1.5 text-xs font-semibold text-[#6B1D33] transition group-hover:bg-[#6B1D33] group-hover:text-white sm:self-center">
                      Rotular &amp; Revisar →
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ABA 2 — Peças Processuais (PDF) */}
      {activeTab === 'DOCUMENTS' && (
        <section className="space-y-5">
          <Card padding="md">
            <form onSubmit={(e) => void handleUploadPdf(e)}>
              <h2 className="font-editorial text-lg font-semibold text-[#1F191C]">
                Enviar Peça Processual (PDF até 50 MB)
              </h2>
              <p className="mt-0.5 text-xs text-[#5A4D52]">
                O sistema extrai o texto página por página, detecta
                automaticamente PDFs escaneados sem OCR e indexa trechos para
                confrontar com a prova oral.
              </p>

              <div className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <FieldLabel htmlFor="case-doc-type">Tipo de Peça</FieldLabel>
                    <Select
                      id="case-doc-type"
                      value={docType}
                      onChange={(e) =>
                        setDocType(e.target.value as CaseDocumentType)
                      }
                      className="mt-1"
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
                    </Select>
                  </div>

                  <div>
                    <FieldLabel htmlFor="case-doc-title">
                      Título da Peça (opcional)
                    </FieldLabel>
                    <Input
                      id="case-doc-title"
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      placeholder="Ex.: Petição Inicial — Horas Extras"
                      className="mt-1"
                    />
                  </div>
                </div>

                <div>
                  <FieldLabel htmlFor="case-doc-file" required>
                    Arquivo PDF da Peça Processual
                  </FieldLabel>
                  <div className="mt-1.5">
                    <InteractiveDropzone
                      inputId="case-doc-file"
                      file={docFile}
                      disabled={isUploadingPdf}
                      accept="application/pdf,.pdf"
                      label="Arraste a peça em PDF aqui ou clique para selecionar"
                      helperText="PDF até 50 MB · Extração automática página por página + detecção de OCR"
                      onFileSelect={(picked) => {
                        setDocFile(picked);
                        if (picked && !docTitle.trim()) {
                          setDocTitle(picked.name.replace(/\.pdf$/i, ''));
                        }
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={!docFile || isUploadingPdf}
                  loading={isUploadingPdf}
                  leftIcon={
                    !isUploadingPdf ? (
                      <UploadCloud className="h-3.5 w-3.5" />
                    ) : undefined
                  }
                >
                  {isUploadingPdf
                    ? 'Extraindo páginas...'
                    : 'Enviar e Extrair PDF'}
                </Button>
              </div>
            </form>
          </Card>

          {/* Lista de PDFs */}
          <div className="space-y-3">
            {caseDetail.documents.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-6 w-6" />}
                title="Nenhuma peça processual anexada"
                description="Envie a petição inicial, contestação, decisão de saneamento ou ata de audiência para habilitar o cruzamento com os depoimentos."
              />
            ) : (
              caseDetail.documents.map((doc) => {
                const claims = doc.structuredClaims?.items ?? [];
                const expanded = Boolean(expandedDocIds[doc.id]);

                return (
                  <Card key={doc.id} padding="md">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-[#E5DEC9] bg-[#F7F4EE] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#3F3539]">
                            {DOC_TYPE_LABELS[doc.docType]}
                          </span>
                          {doc.status === 'READY' && (
                            <StatusBadge
                              status="completed"
                              label={`Extraído · ${doc.pageCount ?? 1} pág(s)`}
                            />
                          )}
                          {doc.status === 'NEEDS_OCR' && (
                            <StatusBadge
                              status="awaiting_review"
                              label="PDF escaneado — OCR pendente"
                            />
                          )}
                          {doc.status === 'FAILED' && (
                            <StatusBadge
                              status="failed"
                              label="Falha na extração"
                            />
                          )}
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-[#1F191C]">
                          {doc.title}
                        </p>
                        <p className="truncate font-mono text-[11px] text-[#786B70]">
                          {doc.fileName}
                        </p>
                        {doc.errorMessage && (
                          <p className="mt-1 flex items-center gap-1 text-xs text-[#92400E]">
                            <AlertTriangle
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            {doc.errorMessage}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {claims.length > 0 && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              setExpandedDocIds((prev) => ({
                                ...prev,
                                [doc.id]: !prev[doc.id],
                              }))
                            }
                            rightIcon={
                              expanded ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )
                            }
                          >
                            Pontos Extraídos ({claims.length})
                          </Button>
                        )}
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void handleDownloadPdf(doc.id)}
                          leftIcon={<Download className="h-3.5 w-3.5" />}
                        >
                          Baixar PDF
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void handleDeletePdf(doc.id)}
                          leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                          className="border-[#9F1239]/25 text-[#9F1239] hover:border-[#9F1239]/40 hover:bg-[#FFF1F2]"
                        >
                          Excluir
                        </Button>
                      </div>
                    </div>

                    {expanded && claims.length > 0 && (
                      <div className="mt-4 space-y-2 border-t border-[#E5DEC9]/80 pt-3">
                        {claims.map((c) => (
                          <div
                            key={c.id}
                            className="rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] p-3 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-[#1F191C]">
                                {c.topic}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold ${
                                  c.anchored
                                    ? 'bg-[#FFFBEB] text-[#92400E] ring-1 ring-[#B5893D]/40'
                                    : 'bg-[#EFEAE0] text-[#5A4D52]'
                                }`}
                              >
                                {c.anchored
                                  ? `Ancorado na pág. ${c.pageNumber}`
                                  : `Pág. ${c.pageNumber} — conferir`}
                              </span>
                            </div>
                            <p className="mt-1 text-[#3F3539]">{c.summary}</p>
                            {c.excerpt && (
                              <p className="mt-1 italic text-[#5A4D52]">
                                “{c.excerpt}”
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* ABA 4 — Acesso & Auditoria */}
      {activeTab === 'SECURITY' && (
        <section className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Controles de Sigilo & Retenção */}
            <Card padding="md">
              <h2 className="flex items-center gap-2 font-editorial text-base font-semibold text-[#1F191C]">
                <Lock className="h-4 w-4 text-[#B5893D]" aria-hidden="true" />
                Controles de Sigilo &amp; Retenção Efêmera
              </h2>

              <div className="mt-4 space-y-4">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] p-3.5">
                  <div>
                    <p className="text-xs font-bold text-[#1F191C]">
                      Segredo de Justiça (Art. 189 do CPC)
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#5A4D52]">
                      Bloqueia acesso (403) para qualquer usuário do escritório
                      — inclusive Sócio / Admin — que não esteja listado como
                      membro autorizado abaixo.
                    </p>
                  </div>
                  <Button
                    variant={caseDetail.isSecretJustice ? 'secondary' : 'outline'}
                    size="sm"
                    disabled={isSavingSecurity}
                    onClick={() => void handleToggleSecret()}
                    className="shrink-0"
                  >
                    {caseDetail.isSecretJustice ? 'Ativado' : 'Desativado'}
                  </Button>
                </div>

                <div>
                  <FieldLabel htmlFor="case-retention-select">
                    Política de retenção de vídeo / áudio no S3
                  </FieldLabel>
                  <Select
                    id="case-retention-select"
                    disabled={isSavingSecurity}
                    value={caseDetail.mediaRetentionPolicy}
                    onChange={(e) =>
                      void handleRetentionChange(
                        e.target.value as MediaRetentionPolicy,
                      )
                    }
                    className="mt-1.5"
                  >
                    {Object.entries(RETENTION_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </Card>

            {/* Membros com Acesso */}
            <Card padding="md">
              <h2 className="flex items-center gap-2 font-editorial text-base font-semibold text-[#1F191C]">
                <Users className="h-4 w-4 text-[#6B1D33]" aria-hidden="true" />
                Membros Autorizados ({caseDetail.members.length})
              </h2>

              <ul className="mt-3 space-y-2">
                {caseDetail.members.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#1F191C]">
                        {m.user.name}
                      </p>
                      <p className="truncate text-[11px] text-[#5A4D52]">
                        {m.user.email} ·{' '}
                        <span className="font-mono text-[#6B1D33]">
                          {MEMBER_ROLE_LABELS[m.role] ?? m.role}
                        </span>
                      </p>
                    </div>
                    {m.role !== 'OWNER' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleRemoveMember(m.userId)}
                        className="text-[#9F1239] hover:bg-[#FFF1F2] hover:text-[#9F1239]"
                      >
                        Remover
                      </Button>
                    )}
                  </li>
                ))}
              </ul>

              {orgMembers.length > 0 && (
                <form
                  onSubmit={(e) => void handleAddMember(e)}
                  className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E5DEC9]/80 pt-3"
                >
                  <Select
                    aria-label="Selecionar membro do escritório"
                    value={newMemberUserId}
                    onChange={(e) => setNewMemberUserId(e.target.value)}
                    className="min-w-[180px] flex-1"
                  >
                    <option value="">
                      Selecionar membro do escritório...
                    </option>
                    {orgMembers.map((om) => (
                      <option key={om.id} value={om.id}>
                        {om.name} ({om.email})
                      </option>
                    ))}
                  </Select>
                  <Select
                    aria-label="Papel do membro no processo"
                    value={newMemberRole}
                    onChange={(e) =>
                      setNewMemberRole(e.target.value as CaseMemberRole)
                    }
                    className="w-auto"
                  >
                    <option value="COLLABORATOR">Colaborador</option>
                    <option value="VIEWER">Leitor</option>
                  </Select>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={!newMemberUserId}
                    leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                  >
                    Adicionar
                  </Button>
                </form>
              )}
            </Card>
          </div>

          {/* Log de Auditoria de Acesso Humanizado & Agrupado */}
          <Card padding="md">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="flex items-center gap-2 font-editorial text-base font-semibold text-[#1F191C]">
                <History
                  className="h-4 w-4 text-[#6B1D33]"
                  aria-hidden="true"
                />
                Trilha de Auditoria (Segredo de Justiça / LGPD)
              </h2>

              <div className="-mx-1 overflow-x-auto px-1 pb-0.5">
                <AnimatedTabs<AuditFilterMode>
                  ariaLabel="Filtrar eventos de auditoria"
                  size="sm"
                  layoutId="case-audit-filter-tabs"
                  value={auditFilter}
                  onChange={setAuditFilter}
                  items={[
                    { id: 'ALL', label: 'Todos', count: auditLogs.length },
                    {
                      id: 'ACTIONS',
                      label: 'Ações & Exportações',
                      count: auditLogs.filter((l) => l.action !== 'VIEW_CASE')
                        .length,
                    },
                    {
                      id: 'VIEWS',
                      label: 'Visualizações',
                      count: auditLogs.filter((l) => l.action === 'VIEW_CASE')
                        .length,
                    },
                  ]}
                />
              </div>
            </div>

            {groupedAuditRows.length === 0 ? (
              <p className="mt-4 text-xs text-[#5A4D52]">
                Nenhum evento de auditoria registrado neste filtro.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E5DEC9] text-[11px] uppercase tracking-wider text-[#786B70]">
                      <th className="py-2 pr-3 font-semibold">Data/Hora</th>
                      <th className="py-2 pr-3 font-semibold">Usuário</th>
                      <th className="py-2 pr-3 font-semibold">Evento</th>
                      <th className="py-2 pr-3 font-semibold">Recurso</th>
                      <th className="py-2 font-semibold">Origem / IP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0]">
                    {groupedAuditRows.map((row) => {
                      const log = row.primary;
                      const isExpanded = Boolean(expandedAuditGroups[row.key]);
                      const isView = log.action === 'VIEW_CASE';
                      const isExport = log.action === 'EXPORT_DOCX';
                      const isPlay = log.action === 'PLAY_MEDIA';
                      const isEdit =
                        log.action === 'EDIT_TRANSCRIPT' ||
                        log.action === 'UPDATE_CASE';
                      const newestTime = new Date(
                        row.items[0].createdAt,
                      ).toLocaleString('pt-BR');
                      const oldestTime = new Date(
                        row.items[row.items.length - 1].createdAt,
                      ).toLocaleTimeString('pt-BR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      });

                      return (
                        <tr key={row.key} className="align-top hover:bg-[#FAF8F4]">
                          <td className="whitespace-nowrap py-2.5 pr-3 font-mono text-[11px] text-[#5A4D52]">
                            {newestTime}
                            {row.isViewGroup && (
                              <span className="block text-[10px] text-[#8B7E83]">
                                desde {oldestTime}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 font-medium text-[#1F191C]">
                            {log.user?.name || 'Sistema'}
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {isView ? (
                                <Eye
                                  className="h-3.5 w-3.5 text-[#8B7E83]"
                                  aria-hidden="true"
                                />
                              ) : isExport ? (
                                <Download
                                  className="h-3.5 w-3.5 text-[#6B1D33]"
                                  aria-hidden="true"
                                />
                              ) : isPlay ? (
                                <Play
                                  className="h-3.5 w-3.5 text-[#B5893D]"
                                  aria-hidden="true"
                                />
                              ) : isEdit ? (
                                <Edit3
                                  className="h-3.5 w-3.5 text-[#6B1D33]"
                                  aria-hidden="true"
                                />
                              ) : (
                                <CheckCircle2
                                  className="h-3.5 w-3.5 text-[#0F6B4A]"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="font-semibold text-[#1F191C]">
                                {formatAuditAction(log.action)}
                              </span>
                              {row.isViewGroup && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedAuditGroups((prev) => ({
                                      ...prev,
                                      [row.key]: !prev[row.key],
                                    }))
                                  }
                                  className="oitiva-focus cursor-pointer rounded-full border border-[#DFC99B] bg-[#FBF6EB] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#6B1D33] hover:border-[#B5893D]"
                                >
                                  {row.items.length} acessos{' '}
                                  {isExpanded ? '▲' : '▼'}
                                </button>
                              )}
                            </div>

                            {row.isViewGroup && isExpanded && (
                              <ul className="mt-2 space-y-1 border-l-2 border-[#E5DEC9] pl-2.5 font-mono text-[10.5px] text-[#5A4D52]">
                                {row.items.map((item) => (
                                  <li key={item.id}>
                                    {new Date(item.createdAt).toLocaleString(
                                      'pt-BR',
                                    )}{' '}
                                    · {formatAuditIp(item.ipAddress)}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 text-[#5A4D52]">
                            {formatAuditResource(log.resourceType)}
                          </td>
                          <td className="whitespace-nowrap py-2.5 font-mono text-[11px] text-[#786B70]">
                            {formatAuditIp(log.ipAddress)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </section>
      )}

      {/* Modal Upload em Lote de Audiências */}
      <Modal
        open={isBatchOpen}
        onClose={() => {
          if (!isRunningBatch) setIsBatchOpen(false);
        }}
        title="Enviar Vídeos / Áudios em Lote"
        subtitle="Envie gravações vinculadas diretamente a este dossiê processual."
        size="lg"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={isRunningBatch}
              onClick={() => setIsBatchOpen(false)}
            >
              Fechar
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={isRunningBatch || batchFiles.length === 0}
              loading={isRunningBatch}
              onClick={() => void handleRunBatchUpload()}
            >
              Enviar {batchFiles.length} arquivo(s)
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#D4C8B6] bg-[#FAF8F4] p-5 text-center transition hover:border-[#B5893D]">
            <UploadCloud className="h-7 w-7 text-[#6B1D33]" aria-hidden="true" />
            <span className="mt-2 text-xs font-semibold text-[#1F191C]">
              Selecione um ou múltiplos arquivos (.mp4, .webm, .mp3, .m4a, .ogg,
              .opus, .wav)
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
            <div className="space-y-2.5">
              {batchFiles.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-[11px] text-[#5A4D52]">
                      {item.file.name} (
                      {(item.file.size / (1024 * 1024)).toFixed(2)} MB)
                    </span>
                    <span className="font-mono text-[10.5px] font-semibold text-[#6B1D33]">
                      {item.status}
                    </span>
                  </div>
                  <Input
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
                    className="mt-2"
                  />
                  {item.error && (
                    <p className="mt-1 text-[11px] text-[#9F1239]">
                      {item.error}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] p-3">
            <CheckboxField
              id="batch-upload-consent"
              checked={batchConsent}
              onChange={(e) => setBatchConsent(e.target.checked)}
              label="Confirmo ciência/base legal (LGPD / CPC art. 367 §5º) para processamento destas gravações de audiência."
            />
          </div>
        </div>
      </Modal>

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
      <Modal
        open={isDeleteOpen}
        onClose={() => {
          if (!isDeletingCase) setIsDeleteOpen(false);
        }}
        title="Excluir Processo Permanentemente (S3 + Banco)?"
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={isDeletingCase}
              onClick={() => setIsDeleteOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={isDeletingCase}
              loading={isDeletingCase}
              onClick={() => void handleConfirmDeleteCase()}
            >
              Confirmar Exclusão Total
            </Button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-[#5A4D52]">
          Esta ação apaga permanentemente todos os PDFs do processo, todos os
          vídeos/áudios de audiências vinculadas no Amazon S3 e o dossiê
          completo no banco de dados (conformidade LGPD / Sigilo). Um
          Certificado de Exclusão com hash SHA-256 será emitido ao final. Não
          pode ser desfeita.
        </p>
      </Modal>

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
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  handleDownloadDeletionCertificateTxt(deletionCertificate)
                }
                leftIcon={<Download className="h-3.5 w-3.5" />}
              >
                Baixar Certificado (.txt)
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate('/cases')}
              >
                Voltar aos Processos
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
