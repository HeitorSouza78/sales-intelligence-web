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
  type UserRole,
} from '../services/api';
import { formatPtBrDateTime } from '../utils/meetingLabels';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function TeamPage() {
  const { user, refreshProfile } = useAuth();

  const [organization, setOrganization] = useState<OrganizationSummary | null>(
    null,
  );
  const [members, setMembers] = useState<OrganizationMemberItem[]>([]);
  const [pendingInvites, setPendingInvites] = useState<PendingInviteItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Edição inline do nome da organização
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
      setError('O nome da organização deve ter entre 2 e 100 caracteres.');
      return;
    }

    setIsSavingOrg(true);
    setError(null);
    try {
      const updated = await updateOrganization(trimmed);
      setOrganization(updated);
      setIsEditingOrg(false);
      setNotice('Nome da organização atualizado com sucesso.');
      await refreshProfile();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível renomear a organização.',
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
      setInviteError('Informe um e-mail corporativo válido.');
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
      setNotice(
        `Papel de ${member.name} atualizado para ${nextRole === 'MANAGER' ? 'Gestor' : 'Vendedor'}.`,
      );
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
      setNotice(`${removingMember.name} foi removido da organização.`);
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
      {/* Cabeçalho + Edição inline do nome da organização */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          {isEditingOrg ? (
            <form
              onSubmit={handleSaveOrgName}
              className="flex flex-wrap items-center gap-2"
            >
              <input
                type="text"
                value={orgNameDraft}
                maxLength={100}
                disabled={isSavingOrg}
                onChange={(e) => setOrgNameDraft(e.target.value)}
                aria-label="Nome da organização"
                className="h-10 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-950 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSavingOrg}
                className="cursor-pointer rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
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
                className="cursor-pointer rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
                {organization?.name ?? 'Equipe & Workspace'}
              </h1>
              {organization && (
                <button
                  type="button"
                  onClick={() => setIsEditingOrg(true)}
                  aria-label="Renomear organização"
                  title="Renomear organização"
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              {organization && (
                <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/20">
                  Plano {organization.plan}
                </span>
              )}
            </div>
          )}
          <p className="mt-1 text-sm text-slate-600">
            Gerencie vendedores, gestores e convites de acesso ao seu workspace.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setInviteError(null);
            setIsInviteOpen(true);
          }}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_rgba(15,23,42,0.16)] transition hover:bg-slate-800"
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
          <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
      ) : (
        <>
          {/* Membros Ativos */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-950">
                  Membros Ativos
                </h2>
              </div>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {members.length}{' '}
                {members.length === 1 ? 'membro' : 'membros'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left text-sm">
                <thead className="bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Membro</th>
                    <th className="px-6 py-3">Papel</th>
                    <th className="px-6 py-3">Reuniões</th>
                    <th className="px-6 py-3">Entrada</th>
                    <th className="px-6 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {members.map((member) => {
                    const isSelf = member.id === user?.id;
                    const isUpdating = updatingRoleId === member.id;
                    return (
                      <tr key={member.id} className="hover:bg-slate-50/60">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-600/15">
                              {getInitials(member.name)}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-950">
                                {member.name}{' '}
                                {isSelf && (
                                  <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                    Você
                                  </span>
                                )}
                              </p>
                              <p className="truncate text-xs text-slate-500">
                                {member.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                              member.role === 'MANAGER'
                                ? 'bg-indigo-50 text-indigo-700 ring-indigo-600/20'
                                : 'bg-slate-100 text-slate-700 ring-slate-600/15'
                            }`}
                          >
                            <Shield className="h-3 w-3" aria-hidden="true" />
                            {member.role === 'MANAGER' ? 'Gestor' : 'Vendedor'}
                          </span>
                        </td>

                        <td className="px-6 py-4 font-mono text-xs tabular-nums text-slate-700">
                          {member.meetingsCount}
                        </td>

                        <td className="px-6 py-4 font-mono text-xs tabular-nums text-slate-500">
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
                              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <option value="SELLER">Vendedor</option>
                              <option value="MANAGER">Gestor</option>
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
                              className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-35"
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
          </section>

          {/* Convites Pendentes */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-950">
                  Convites Pendentes
                </h2>
              </div>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {pendingInvites.length}
              </span>
            </div>

            {pendingInvites.length === 0 ? (
              <p className="px-6 py-8 text-center text-xs text-slate-500">
                Nenhum convite pendente no momento. Clique em &ldquo;Convidar
                membro&rdquo; para gerar um link de entrada.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {pendingInvites.map((invite) => (
                  <li
                    key={invite.id}
                    className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {invite.email}
                        </p>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          {invite.role === 'MANAGER' ? 'Gestor' : 'Vendedor'}
                        </span>
                      </div>
                      <p className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-slate-500">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        Expira em {formatPtBrDateTime(invite.expiresAt)}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={revokingInviteId === invite.id}
                      onClick={() => void handleRevokeInvite(invite)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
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
          </section>
        </>
      )}

      {/* Modal Convidar Membro */}
      {isInviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="invite-modal-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2
                id="invite-modal-title"
                className="text-lg font-semibold tracking-tight text-slate-950"
              >
                Convidar Membro para a Equipe
              </h2>
              <button
                type="button"
                disabled={isSendingInvite}
                onClick={() => setIsInviteOpen(false)}
                aria-label="Fechar modal"
                className="cursor-pointer rounded-lg p-1 text-slate-500 hover:bg-slate-100"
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
                  className="block text-sm font-medium text-slate-700"
                >
                  E-mail do convidado
                </label>
                <input
                  id="invite-email"
                  type="email"
                  required
                  disabled={isSendingInvite}
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="vendedor@empresa.com"
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-950 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="invite-role"
                  className="block text-sm font-medium text-slate-700"
                >
                  Papel na organização
                </label>
                <select
                  id="invite-role"
                  disabled={isSendingInvite}
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-950 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                >
                  <option value="SELLER">
                    Vendedor — acessa apenas as próprias reuniões
                  </option>
                  <option value="MANAGER">
                    Gestor — visão completa do time, equipe e integrações
                  </option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSendingInvite}
                  onClick={() => setIsInviteOpen(false)}
                  className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSendingInvite}
                  className="cursor-pointer rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="invite-link-modal-title"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Link2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="invite-link-modal-title"
                  className="text-lg font-semibold text-slate-950"
                >
                  Link de convite pronto
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Envie o link abaixo para{' '}
                  <strong className="font-semibold text-slate-900">
                    {createdInvite.email}
                  </strong>{' '}
                  pelo Slack, WhatsApp ou e-mail. Ele é válido por{' '}
                  <strong>7 dias</strong> e de uso único.
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <code className="flex-1 break-all font-mono text-xs text-slate-900">
                {createdInvite.inviteUrl}
              </code>
              <button
                type="button"
                onClick={() => void handleCopyInviteLink()}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                {linkCopied ? (
                  <>
                    <Check
                      className="h-3.5 w-3.5 text-emerald-400"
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
                className="cursor-pointer rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Confirmação de Remoção de Membro */}
      {removingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-member-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h2
              id="remove-member-title"
              className="text-base font-semibold text-slate-950"
            >
              Remover &ldquo;{removingMember.name}&rdquo; da organização?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              O acesso deste usuário ao workspace será encerrado imediatamente.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={isRemovingMember}
                onClick={() => setRemovingMember(null)}
                className="cursor-pointer rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isRemovingMember}
                onClick={() => void handleConfirmRemoveMember()}
                className="cursor-pointer rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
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
