import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Link2,
  Mail,
  Pencil,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AnimatedNumber,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FieldLabel,
  Input,
  Modal,
  Select,
  SpotlightCard,
  StatusBadge,
  TableSkeleton,
  useToast,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import {
  type CreatedInviteResponse,
  createOrganizationInvite,
  fetchOrganization,
  fetchOrganizationMembers,
  type OrganizationMemberItem,
  type OrganizationSummary,
  type PendingInviteItem,
  removeOrganizationMember,
  revokeOrganizationInvite,
  updateMemberRole,
  updateOrganization,
  type UserPlan,
  type UserRole,
} from '../services/api';
import { formatPtBrDateTime } from '../utils/meetingLabels';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'O';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatPlanLabel(plan: UserPlan): string {
  switch (plan) {
    case 'SCALE':
    case 'ENTERPRISE':
      return 'Plano Banca';
    case 'GROWTH':
      return 'Plano Escritório';
    case 'TRIAL':
      return 'Trial Gratuito';
    default:
      return 'Plano Escritório';
  }
}

function formatRoleLabel(role: UserRole): string {
  return role === 'MANAGER' ? 'Sócio / Admin' : 'Advogado / Estagiário';
}

export function TeamPage() {
  const { user, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [organization, setOrganization] = useState<OrganizationSummary | null>(
    null,
  );
  const [members, setMembers] = useState<OrganizationMemberItem[]>([]);
  const [pendingInvites, setPendingInvites] = useState<PendingInviteItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Edição inline do nome do escritório
  const [isEditingOrg, setIsEditingOrg] = useState(false);
  const [orgNameDraft, setOrgNameDraft] = useState('');
  const [isSavingOrg, setIsSavingOrg] = useState(false);

  // Modal de convite
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('SELLER');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [isSendingInvite, setIsSendingInvite] = useState(false);

  // Modal de link gerado
  const [createdInvite, setCreatedInvite] =
    useState<CreatedInviteResponse | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  // Ações de membros e convites
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);
  const [revokingInviteId, setRevokingInviteId] = useState<string | null>(null);
  const [removingMember, setRemovingMember] =
    useState<OrganizationMemberItem | null>(null);
  const [isRemovingMember, setIsRemovingMember] = useState(false);

  const loadTeamData = useCallback(async () => {
    try {
      const [orgData, teamData] = await Promise.all([
        fetchOrganization(),
        fetchOrganizationMembers(),
      ]);
      setOrganization(orgData);
      setOrgNameDraft(orgData.name);
      setMembers(teamData.members);
      setPendingInvites(teamData.pendingInvites);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os dados da equipe.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetchOrganization(), fetchOrganizationMembers()])
      .then(([orgData, teamData]) => {
        if (!active) return;
        setOrganization(orgData);
        setOrgNameDraft(orgData.name);
        setMembers(teamData.members);
        setPendingInvites(teamData.pendingInvites);
        setError(null);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveOrgName = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = orgNameDraft.trim();
    if (trimmed.length < 2 || trimmed.length > 100) {
      setError('O nome do escritório deve ter entre 2 e 100 caracteres.');
      return;
    }

    setIsSavingOrg(true);
    setError(null);
    try {
      const updated = await updateOrganization(trimmed);
      setOrganization(updated);
      setIsEditingOrg(false);
      setNotice('Nome do escritório atualizado com sucesso.');
      showToast('Nome do escritório atualizado.', 'success');
      await refreshProfile();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível renomear o escritório.',
      );
    } finally {
      setIsSavingOrg(false);
    }
  };

  const handleCreateInvite = async (e: FormEvent) => {
    e.preventDefault();
    setInviteError(null);

    const trimmedEmail = inviteEmail.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setInviteError('Informe um e-mail profissional válido.');
      return;
    }

    setIsSendingInvite(true);
    try {
      const created = await createOrganizationInvite({
        email: trimmedEmail,
        role: inviteRole,
      });
      setIsInviteOpen(false);
      setInviteEmail('');
      setInviteRole('SELLER');
      setLinkCopied(false);
      setCreatedInvite(created);
      showToast('Link de convite gerado.', 'success');
      await loadTeamData();
    } catch (err) {
      setInviteError(
        err instanceof Error
          ? err.message
          : 'Não foi possível criar o convite.',
      );
    } finally {
      setIsSendingInvite(false);
    }
  };

  const handleCopyInviteLink = async () => {
    if (!createdInvite) return;
    try {
      await navigator.clipboard.writeText(createdInvite.inviteUrl);
      setLinkCopied(true);
      showToast('Link de convite copiado.', 'success');
    } catch {
      setLinkCopied(false);
    }
  };

  const handleRoleChange = async (
    member: OrganizationMemberItem,
    nextRole: UserRole,
  ) => {
    if (member.role === nextRole) return;
    setUpdatingRoleId(member.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateMemberRole(member.id, nextRole);
      setMembers((prev) =>
        prev.map((m) => (m.id === updated.id ? updated : m)),
      );
      const label = formatRoleLabel(nextRole);
      setNotice(`Papel de ${member.name} atualizado para ${label}.`);
      showToast(`Papel atualizado para ${label}.`, 'success');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível alterar o papel.',
      );
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const handleConfirmRemoveMember = async () => {
    if (!removingMember) return;
    setIsRemovingMember(true);
    setError(null);
    try {
      await removeOrganizationMember(removingMember.id);
      setMembers((prev) => prev.filter((m) => m.id !== removingMember.id));
      setNotice(`${removingMember.name} foi removido do escritório.`);
      showToast(`${removingMember.name} removido do escritório.`, 'gold');
      setRemovingMember(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível remover membro.',
      );
    } finally {
      setIsRemovingMember(false);
    }
  };

  const handleRevokeInvite = async (invite: PendingInviteItem) => {
    setRevokingInviteId(invite.id);
    setError(null);
    try {
      await revokeOrganizationInvite(invite.id);
      setPendingInvites((prev) => prev.filter((i) => i.id !== invite.id));
      setNotice(`Convite para ${invite.email} revogado.`);
      showToast('Convite revogado.', 'gold');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível revogar o convite.',
      );
    } finally {
      setRevokingInviteId(null);
    }
  };

  const teamMetrics = useMemo(() => {
    const managersCount = members.filter((m) => m.role === 'MANAGER').length;
    const lawyersCount = members.length - managersCount;
    return {
      totalMembers: members.length,
      managersCount,
      lawyersCount,
      pendingCount: pendingInvites.length,
    };
  }, [members, pendingInvites.length]);

  return (
    <div className="min-w-0 space-y-6">
      {/* Cabeçalho + Edição inline do nome do escritório */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B5893D]">
            Administração do Escritório
          </p>
          {isEditingOrg ? (
            <form
              onSubmit={handleSaveOrgName}
              className="mt-1 flex flex-wrap items-center gap-2"
            >
              <Input
                id="org-name-draft"
                name="organizationName"
                type="text"
                value={orgNameDraft}
                maxLength={100}
                disabled={isSavingOrg}
                onChange={(e) => setOrgNameDraft(e.target.value)}
                aria-label="Nome do escritório"
                className="w-64"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={isSavingOrg}
              >
                Salvar
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSavingOrg}
                onClick={() => {
                  setIsEditingOrg(false);
                  setOrgNameDraft(organization?.name ?? '');
                }}
              >
                Cancelar
              </Button>
            </form>
          ) : (
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h1 className="font-editorial text-3xl font-semibold tracking-tight text-[#1F191C]">
                {organization?.name ?? 'Equipe do Escritório'}
              </h1>
              {organization && (
                <button
                  type="button"
                  onClick={() => setIsEditingOrg(true)}
                  aria-label="Renomear escritório"
                  title="Renomear escritório"
                  className="oitiva-focus cursor-pointer rounded-lg p-1.5 text-[#8D8186] transition hover:bg-[#EFEAE0] hover:text-[#6B1D33]"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              {organization && (
                <span className="inline-flex items-center rounded-full bg-[#FBF6EB] px-3 py-0.5 font-mono text-xs font-semibold text-[#7C5818] ring-1 ring-inset ring-[#DFC99B]">
                  {formatPlanLabel(organization.plan)}
                </span>
              )}
            </div>
          )}
          <p className="mt-1 text-sm text-[#5A4D52]">
            Gerencie sócios, advogados, estagiários e convites de acesso ao seu
            escritório com controle por função.
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={() => {
            setInviteError(null);
            setIsInviteOpen(true);
          }}
          leftIcon={<UserPlus className="h-4 w-4" />}
        >
          Convidar membro
        </Button>
      </header>

      {/* Indicadores Administrativos Reais */}
      {!isLoading && (
        <section
          aria-label="Indicadores da equipe"
          className="grid grid-cols-2 gap-4 lg:grid-cols-4"
        >
          {[
            {
              label: 'INTEGRANTES ATIVOS',
              value: teamMetrics.totalMembers,
              icon: Users,
              chipClass: 'bg-[#F7F4EE] text-[#6B1D33]',
              valueClass: 'text-[#1F191C]',
            },
            {
              label: 'SÓCIOS / ADMIN',
              value: teamMetrics.managersCount,
              icon: Shield,
              chipClass: 'bg-[#6B1D33]/10 text-[#6B1D33]',
              valueClass: 'text-[#6B1D33]',
            },
            {
              label: 'ADVOGADOS / ESTAG.',
              value: teamMetrics.lawyersCount,
              icon: Users,
              chipClass: 'bg-[#ECFDF5] text-[#0F6B4A]',
              valueClass: 'text-[#0F6B4A]',
            },
            {
              label: 'CONVITES PENDENTES',
              value: teamMetrics.pendingCount,
              icon: Mail,
              chipClass: 'bg-[#FBF6EB] text-[#B5893D]',
              valueClass: 'text-[#8C6520]',
            },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <SpotlightCard
                key={kpi.label}
                interactive={false}
                className="p-4 sm:p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 break-words text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#5A4D52] sm:text-[11px]">
                    {kpi.label}
                  </p>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg sm:h-8 sm:w-8 ${kpi.chipClass}`}
                  >
                    <Icon
                      className="h-3.5 w-3.5 sm:h-4 sm:w-4"
                      aria-hidden="true"
                    />
                  </span>
                </div>
                <p
                  className={`mt-2.5 font-mono text-2xl font-bold tabular-nums ${kpi.valueClass}`}
                >
                  <AnimatedNumber value={kpi.value} />
                </p>
              </SpotlightCard>
            );
          })}
        </section>
      )}

      {error && !isLoading && members.length === 0 ? (
        <ErrorState
          title="Não foi possível carregar a equipe"
          message={error}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadTeamData()}
            >
              Tentar novamente
            </Button>
          }
        />
      ) : error ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2.5 rounded-xl border border-[#9F1239]/25 bg-[#FFF1F2] px-4 py-3 text-sm text-[#9F1239]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Fechar alerta"
            className="oitiva-focus cursor-pointer rounded p-1 hover:bg-[#9F1239]/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-2.5 rounded-xl border border-[#0F6B4A]/25 bg-[#ECFDF5] px-4 py-3 text-sm text-[#0F6B4A]"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Fechar aviso"
            className="oitiva-focus cursor-pointer rounded p-1 hover:bg-[#0F6B4A]/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {isLoading ? (
        <TableSkeleton rows={4} label="Carregando equipe do escritório" />
      ) : (
        <>
          {/* Membros Ativos */}
          <SpotlightCard interactive={false}>
            <div className="flex items-center justify-between border-b border-[#EFEAE0] px-6 py-4">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F7F4EE] text-[#6B1D33]">
                  <Users className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="text-sm font-semibold text-[#1F191C]">
                  Membros Ativos
                </h2>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#5A4D52]">
                {members.length}{' '}
                {members.length === 1 ? 'membro' : 'membros'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#EFEAE0] text-left text-sm">
                <thead className="bg-[#FAF8F4] text-[11px] font-semibold uppercase tracking-wide text-[#5A4D52]">
                  <tr>
                    <th className="px-6 py-3">Membro</th>
                    <th className="px-6 py-3">Papel</th>
                    <th className="px-6 py-3">Audiências</th>
                    <th className="px-6 py-3">Entrada</th>
                    <th className="px-6 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0]">
                  {members.map((member) => {
                    const isSelf = member.id === user?.id;
                    const isUpdating = updatingRoleId === member.id;
                    return (
                      <tr key={member.id} className="hover:bg-[#FAF8F4]">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#6B1D33]/10 text-xs font-semibold text-[#6B1D33] ring-1 ring-[#6B1D33]/20">
                              {getInitials(member.name)}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#1F191C]">
                                {member.name}{' '}
                                {isSelf && (
                                  <span className="ml-1 rounded bg-[#F7F4EE] px-1.5 py-0.5 text-[10px] font-medium text-[#5A4D52]">
                                    Você
                                  </span>
                                )}
                              </p>
                              <p className="truncate text-xs text-[#5A4D52]">
                                {member.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                              member.role === 'MANAGER'
                                ? 'bg-[#6B1D33]/10 text-[#6B1D33] ring-[#6B1D33]/25'
                                : 'bg-[#F7F4EE] text-[#5A4D52] ring-[#DDD5C7]'
                            }`}
                          >
                            <Shield className="h-3 w-3" aria-hidden="true" />
                            {formatRoleLabel(member.role)}
                          </span>
                        </td>

                        <td className="px-6 py-4 font-mono text-xs tabular-nums text-[#1F191C]">
                          {member.meetingsCount}
                        </td>

                        <td className="px-6 py-4 font-mono text-xs tabular-nums text-[#5A4D52]">
                          {formatPtBrDateTime(member.createdAt)}
                        </td>

                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <select
                              aria-label={`Alterar papel de ${member.name}`}
                              disabled={isSelf || isUpdating}
                              value={member.role}
                              onChange={(e) =>
                                void handleRoleChange(
                                  member,
                                  e.target.value as UserRole,
                                )
                              }
                              className="oitiva-focus h-8 rounded-lg border border-[#DDD5C7] bg-white px-2 text-xs font-medium text-[#1F191C] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <option value="SELLER">
                                Advogado / Estagiário
                              </option>
                              <option value="MANAGER">Sócio / Admin</option>
                            </select>

                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => setRemovingMember(member)}
                              aria-label={`Remover ${member.name}`}
                              title={
                                isSelf
                                  ? 'Você não pode remover a própria conta'
                                  : 'Remover membro'
                              }
                              className="oitiva-focus cursor-pointer rounded-lg p-1.5 text-[#8D8186] transition hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-35"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </SpotlightCard>

          {/* Convites Pendentes */}
          <Card padding="none" className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#EFEAE0] px-6 py-4">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FBF6EB] text-[#B5893D]">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="text-sm font-semibold text-[#1F191C]">
                  Convites Pendentes
                </h2>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#5A4D52]">
                {pendingInvites.length}
              </span>
            </div>

            {pendingInvites.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Mail className="h-5 w-5" />}
                  title="Nenhum convite pendente"
                  description="Gere um link de convite de uso único (validade 7 dias) para adicionar sócios, advogados ou estagiários ao escritório."
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setInviteError(null);
                        setIsInviteOpen(true);
                      }}
                      leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                    >
                      Convidar membro
                    </Button>
                  }
                />
              </div>
            ) : (
              <ul className="divide-y divide-[#EFEAE0]">
                {pendingInvites.map((invite) => (
                  <li
                    key={invite.id}
                    className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-[#1F191C]">
                          {invite.email}
                        </p>
                        <StatusBadge status="pending" label="Pendente" />
                        <span className="rounded-full bg-[#F7F4EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#521426] ring-1 ring-[#E5DEC9]">
                          {formatRoleLabel(invite.role)}
                        </span>
                      </div>
                      <p className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[#5A4D52]">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        Expira em {formatPtBrDateTime(invite.expiresAt)}
                      </p>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      loading={revokingInviteId === invite.id}
                      onClick={() => void handleRevokeInvite(invite)}
                      leftIcon={
                        revokingInviteId !== invite.id ? (
                          <Trash2 className="h-3.5 w-3.5" />
                        ) : undefined
                      }
                      className="self-start border-[#9F1239]/25 text-[#9F1239] hover:border-[#9F1239]/40 hover:bg-[#FFF1F2] sm:self-center"
                    >
                      Revogar
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}

      {/* Modal Convidar Membro */}
      <Modal
        open={isInviteOpen}
        onClose={() => {
          if (!isSendingInvite) setIsInviteOpen(false);
        }}
        title="Convidar Membro para o Escritório"
        subtitle="O convite gera um link seguro de uso único com validade de 7 dias."
        size="sm"
        preventClose={isSendingInvite}
      >
        <form onSubmit={handleCreateInvite} noValidate className="space-y-4">
          {inviteError && (
            <div
              role="alert"
              className="rounded-xl border border-[#9F1239]/25 bg-[#FFF1F2] px-3.5 py-2.5 text-xs font-medium text-[#9F1239]"
            >
              {inviteError}
            </div>
          )}

          <div>
            <FieldLabel htmlFor="invite-email" required>
              E-mail do convidado
            </FieldLabel>
            <Input
              id="invite-email"
              name="inviteEmail"
              type="email"
              required
              disabled={isSendingInvite}
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="advogado@escritorio.adv.br"
              className="mt-1.5"
            />
          </div>

          <div>
            <FieldLabel htmlFor="invite-role">Papel no escritório</FieldLabel>
            <Select
              id="invite-role"
              name="inviteRole"
              disabled={isSendingInvite}
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as UserRole)}
              className="mt-1.5"
            >
              <option value="SELLER">
                Advogado / Estagiário — atua nos processos autorizados
              </option>
              <option value="MANAGER">
                Sócio / Admin — gestão completa do escritório, equipe e
                faturamento
              </option>
            </Select>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSendingInvite}
              onClick={() => setIsInviteOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={isSendingInvite}
              loadingLabel="Gerando link..."
            >
              Gerar link de convite
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Link de Convite Gerado */}
      <Modal
        open={Boolean(createdInvite)}
        onClose={() => setCreatedInvite(null)}
        title="Link de convite pronto"
        icon={<Link2 className="h-5 w-5 text-[#0F6B4A]" />}
        size="md"
        footer={
          <Button
            variant="primary"
            size="sm"
            onClick={() => setCreatedInvite(null)}
          >
            Concluir
          </Button>
        }
      >
        {createdInvite && (
          <div className="space-y-4">
            <p className="text-sm text-[#5A4D52]">
              Envie o link abaixo para{' '}
              <strong className="font-semibold text-[#1F191C]">
                {createdInvite.email}
              </strong>{' '}
              por WhatsApp ou e-mail. Ele é válido por{' '}
              <strong>7 dias</strong> e de uso único.
            </p>
            <div className="flex flex-col gap-2 rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] p-3 sm:flex-row sm:items-center">
              <code className="flex-1 break-all font-mono text-xs text-[#1F191C]">
                {createdInvite.inviteUrl}
              </code>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleCopyInviteLink()}
                leftIcon={
                  linkCopied ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )
                }
                className="shrink-0"
              >
                {linkCopied ? 'Copiado' : 'Copiar link'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Confirmação de Remoção de Membro */}
      <Modal
        open={Boolean(removingMember)}
        onClose={() => {
          if (!isRemovingMember) setRemovingMember(null);
        }}
        title={
          removingMember
            ? `Remover "${removingMember.name}" do escritório?`
            : 'Remover membro'
        }
        size="sm"
        preventClose={isRemovingMember}
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={isRemovingMember}
              onClick={() => setRemovingMember(null)}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              size="sm"
              loading={isRemovingMember}
              loadingLabel="Removendo..."
              onClick={() => void handleConfirmRemoveMember()}
            >
              Confirmar remoção
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#5A4D52]">
          O acesso deste usuário aos processos e audiências será encerrado
          imediatamente.
        </p>
      </Modal>
    </div>
  );
}
