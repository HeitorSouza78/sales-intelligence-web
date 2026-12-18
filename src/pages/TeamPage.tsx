import { type FormEvent, useCallback, useEffect, useState } from 'react';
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
import { SpotlightCard } from '../components/ui/SpotlightCard';
import { useToast } from '../components/ui/ToastProvider';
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

  return (
    <div className="space-y-8">
      {/* Cabeçalho + Edição inline do nome do escritório */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          {isEditingOrg ? (
            <form
              onSubmit={handleSaveOrgName}
              className="flex flex-wrap items-center gap-2"
            >
              <input
                id="org-name-draft"
                name="organizationName"
                type="text"
                value={orgNameDraft}
                maxLength={100}
                disabled={isSavingOrg}
                onChange={(e) => setOrgNameDraft(e.target.value)}
                aria-label="Nome do escritório"
                className="oitiva-focus h-10 rounded-xl border border-[#DDD5C7] bg-white px-3.5 text-sm font-semibold text-[#1F191C]"
              />
              <button
                type="submit"
                disabled={isSavingOrg}
                className="oitiva-focus oitiva-press cursor-pointer rounded-xl bg-[#6B1D33] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#521426] disabled:opacity-60"
              >
                {isSavingOrg ? 'Salvando...' : 'Salvar'}
              </button>
              <button
                type="button"
                disabled={isSavingOrg}
                onClick={() => {
                  setIsEditingOrg(false);
                  setOrgNameDraft(organization?.name ?? '');
                }}
                className="oitiva-focus cursor-pointer rounded-xl border border-[#DDD5C7] bg-white px-3 py-2 text-xs font-medium text-[#5A4D52] hover:bg-[#F7F4EE]"
              >
                Cancelar
              </button>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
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
            escritório.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setInviteError(null);
            setIsInviteOpen(true);
          }}
          className="oitiva-focus oitiva-press inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#6B1D33] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#521426]"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Convidar membro
        </button>
      </header>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Fechar aviso"
            className="cursor-pointer rounded p-1 hover:bg-emerald-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {isLoading ? (
        <div role="status" className="space-y-4">
          <div className="h-48 animate-pulse rounded-2xl border border-[#E5DEC9] bg-white" />
          <div className="h-32 animate-pulse rounded-2xl border border-[#E5DEC9] bg-white" />
        </div>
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
          <SpotlightCard interactive={false}>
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
              <p className="px-6 py-8 text-center text-xs text-[#5A4D52]">
                Nenhum convite pendente no momento. Clique em &ldquo;Convidar
                membro&rdquo; para gerar um link de entrada para o escritório.
              </p>
            ) : (
              <ul className="divide-y divide-[#EFEAE0]">
                {pendingInvites.map((invite) => (
                  <li
                    key={invite.id}
                    className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#1F191C]">
                          {invite.email}
                        </p>
                        <span className="rounded-full bg-[#F7F4EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#521426] ring-1 ring-[#E5DEC9]">
                          {formatRoleLabel(invite.role)}
                        </span>
                      </div>
                      <p className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-[#5A4D52]">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        Expira em {formatPtBrDateTime(invite.expiresAt)}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={revokingInviteId === invite.id}
                      onClick={() => void handleRevokeInvite(invite)}
                      className="oitiva-focus inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {revokingInviteId === invite.id
                        ? 'Revogando...'
                        : 'Revogar'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </SpotlightCard>
        </>
      )}

      {/* Modal Convidar Membro */}
      {isInviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B090F]/60 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="invite-modal-title"
            className="w-full max-w-md rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2
                id="invite-modal-title"
                className="font-editorial text-xl font-semibold tracking-tight text-[#1F191C]"
              >
                Convidar Membro para o Escritório
              </h2>
              <button
                type="button"
                disabled={isSendingInvite}
                onClick={() => setIsInviteOpen(false)}
                aria-label="Fechar modal"
                className="oitiva-focus cursor-pointer rounded-lg p-1 text-[#8D8186] hover:bg-[#F7F4EE]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleCreateInvite}
              noValidate
              className="space-y-4"
            >
              {inviteError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                >
                  {inviteError}
                </div>
              )}

              <div>
                <label
                  htmlFor="invite-email"
                  className="block text-sm font-medium text-[#1F191C]"
                >
                  E-mail do convidado
                </label>
                <input
                  id="invite-email"
                  name="inviteEmail"
                  type="email"
                  required
                  disabled={isSendingInvite}
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="advogado@escritorio.adv.br"
                  className="oitiva-focus mt-1.5 h-11 w-full rounded-xl border border-[#DDD5C7] px-3.5 text-sm text-[#1F191C]"
                />
              </div>

              <div>
                <label
                  htmlFor="invite-role"
                  className="block text-sm font-medium text-[#1F191C]"
                >
                  Papel no escritório
                </label>
                <select
                  id="invite-role"
                  name="inviteRole"
                  disabled={isSendingInvite}
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  className="oitiva-focus mt-1.5 h-11 w-full rounded-xl border border-[#DDD5C7] bg-white px-3.5 text-sm text-[#1F191C]"
                >
                  <option value="SELLER">
                    Advogado / Estagiário — atua nos processos autorizados
                  </option>
                  <option value="MANAGER">
                    Sócio / Admin — gestão completa do escritório, equipe e
                    faturamento
                  </option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSendingInvite}
                  onClick={() => setIsInviteOpen(false)}
                  className="oitiva-focus cursor-pointer rounded-xl border border-[#DDD5C7] px-4 py-2 text-sm font-medium text-[#5A4D52] hover:bg-[#F7F4EE]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSendingInvite}
                  className="oitiva-focus oitiva-press cursor-pointer rounded-xl bg-[#6B1D33] px-4 py-2 text-sm font-semibold text-white hover:bg-[#521426] disabled:opacity-60"
                >
                  {isSendingInvite ? 'Gerando link...' : 'Gerar link de convite'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Link de Convite Gerado */}
      {createdInvite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B090F]/60 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="invite-link-modal-title"
            className="w-full max-w-lg rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Link2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="invite-link-modal-title"
                  className="font-editorial text-xl font-semibold text-[#1F191C]"
                >
                  Link de convite pronto
                </h2>
                <p className="mt-1 text-sm text-[#5A4D52]">
                  Envie o link abaixo para{' '}
                  <strong className="font-semibold text-[#1F191C]">
                    {createdInvite.email}
                  </strong>{' '}
                  por WhatsApp ou e-mail. Ele é válido por{' '}
                  <strong>7 dias</strong> e de uso único.
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#E5DEC9] bg-[#FAF8F4] p-3">
              <code className="flex-1 break-all font-mono text-xs text-[#1F191C]">
                {createdInvite.inviteUrl}
              </code>
              <button
                type="button"
                onClick={() => void handleCopyInviteLink()}
                className="oitiva-focus oitiva-press inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#6B1D33] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#521426]"
              >
                {linkCopied ? (
                  <>
                    <Check
                      className="h-3.5 w-3.5 text-emerald-300"
                      aria-hidden="true"
                    />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copiar link
                  </>
                )}
              </button>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setCreatedInvite(null)}
                className="oitiva-focus oitiva-press cursor-pointer rounded-xl bg-[#6B1D33] px-4 py-2 text-sm font-semibold text-white hover:bg-[#521426]"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Confirmação de Remoção de Membro */}
      {removingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B090F]/60 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-member-title"
            className="w-full max-w-md rounded-2xl border border-[#E5DEC9] bg-white p-6 shadow-2xl"
          >
            <h2
              id="remove-member-title"
              className="font-editorial text-lg font-semibold text-[#1F191C]"
            >
              Remover &ldquo;{removingMember.name}&rdquo; do escritório?
            </h2>
            <p className="mt-2 text-sm text-[#5A4D52]">
              O acesso deste usuário aos processos e audiências será encerrado
              imediatamente.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={isRemovingMember}
                onClick={() => setRemovingMember(null)}
                className="oitiva-focus cursor-pointer rounded-xl border border-[#DDD5C7] px-4 py-2 text-sm font-medium text-[#5A4D52] hover:bg-[#F7F4EE]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isRemovingMember}
                onClick={() => void handleConfirmRemoveMember()}
                className="oitiva-focus oitiva-press cursor-pointer rounded-xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
              >
                {isRemovingMember ? 'Removendo...' : 'Confirmar remoção'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
