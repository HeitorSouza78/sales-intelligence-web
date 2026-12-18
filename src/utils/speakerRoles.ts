import type {
  EvidentiaryWeight,
  LegalArea,
  SpeakerLabelEntry,
  SpeakerLegalRole,
} from '../services/api';

export interface SpeakerRoleUiOption {
  role: SpeakerLegalRole;
  evidentiaryWeight: EvidentiaryWeight;
  labelTrabalhista: string;
  labelCivel: string;
  chipClass: string;
}

export const SPEAKER_ROLE_OPTIONS: SpeakerRoleUiOption[] = [
  {
    role: 'JUIZ',
    evidentiaryWeight: 'NEUTRAL',
    labelTrabalhista: 'Juiz / Magistrado',
    labelCivel: 'Juiz / Magistrado',
    chipClass: 'bg-slate-900 text-white ring-slate-800',
  },
  {
    role: 'ADVOGADO_AUTOR',
    evidentiaryWeight: 'NEUTRAL',
    labelTrabalhista: 'Advogado do Reclamante',
    labelCivel: 'Advogado do Autor',
    chipClass: 'bg-indigo-50 text-indigo-800 ring-indigo-600/20',
  },
  {
    role: 'ADVOGADO_REU',
    evidentiaryWeight: 'NEUTRAL',
    labelTrabalhista: 'Advogado da Reclamada',
    labelCivel: 'Advogado do Réu',
    chipClass: 'bg-sky-50 text-sky-800 ring-sky-600/20',
  },
  {
    role: 'RECLAMANTE_AUTOR',
    evidentiaryWeight: 'CONFESSION_CAPABLE',
    labelTrabalhista: 'Reclamante (Depoimento Pessoal)',
    labelCivel: 'Autor (Depoimento Pessoal)',
    chipClass: 'bg-rose-50 text-rose-800 ring-rose-600/25',
  },
  {
    role: 'PREPOSTO_REU',
    evidentiaryWeight: 'CONFESSION_CAPABLE',
    labelTrabalhista: 'Preposto da Reclamada',
    labelCivel: 'Réu / Representante Legal',
    chipClass: 'bg-rose-50 text-rose-800 ring-rose-600/25',
  },
  {
    role: 'TESTEMUNHA_AUTOR',
    evidentiaryWeight: 'STANDARD_WITNESS',
    labelTrabalhista: 'Testemunha do Reclamante',
    labelCivel: 'Testemunha do Autor',
    chipClass: 'bg-blue-50 text-blue-800 ring-blue-600/20',
  },
  {
    role: 'TESTEMUNHA_REU',
    evidentiaryWeight: 'STANDARD_WITNESS',
    labelTrabalhista: 'Testemunha da Reclamada',
    labelCivel: 'Testemunha do Réu',
    chipClass: 'bg-cyan-50 text-cyan-800 ring-cyan-600/20',
  },
  {
    role: 'INFORMANTE',
    evidentiaryWeight: 'REDUCED',
    labelTrabalhista: 'Informante / Contraditada',
    labelCivel: 'Informante / Contraditada',
    chipClass: 'bg-amber-50 text-amber-900 ring-amber-600/25',
  },
  {
    role: 'PERITO',
    evidentiaryWeight: 'TECHNICAL',
    labelTrabalhista: 'Perito / Assistente Técnico',
    labelCivel: 'Perito / Assistente Técnico',
    chipClass: 'bg-violet-50 text-violet-800 ring-violet-600/20',
  },
  {
    role: 'MINISTERIO_PUBLICO',
    evidentiaryWeight: 'NEUTRAL',
    labelTrabalhista: 'Ministério Público do Trabalho',
    labelCivel: 'Ministério Público',
    chipClass: 'bg-slate-100 text-slate-800 ring-slate-600/20',
  },
  {
    role: 'OUTRO',
    evidentiaryWeight: 'NEUTRAL',
    labelTrabalhista: 'Outro participante',
    labelCivel: 'Outro participante',
    chipClass: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  },
];

export const EVIDENTIARY_WEIGHT_META: Record<
  EvidentiaryWeight,
  { label: string; badgeClass: string }
> = {
  CONFESSION_CAPABLE: {
    label: 'Sujeito a Confissão',
    badgeClass: 'bg-rose-50 text-rose-800 ring-rose-600/25',
  },
  REDUCED: {
    label: 'Peso Reduzido (Informante)',
    badgeClass: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  },
  STANDARD_WITNESS: {
    label: 'Testemunha Compromissada',
    badgeClass: 'bg-blue-50 text-blue-800 ring-blue-600/20',
  },
  TECHNICAL: {
    label: 'Prova Técnica (Perito)',
    badgeClass: 'bg-violet-50 text-violet-800 ring-violet-600/20',
  },
  NEUTRAL: {
    label: 'Condução / Juízo',
    badgeClass: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  },
};

export function getSpeakerRoleMeta(
  role: SpeakerLegalRole | undefined,
): SpeakerRoleUiOption | undefined {
  if (!role) return undefined;
  return SPEAKER_ROLE_OPTIONS.find((opt) => opt.role === role);
}

export function getSpeakerRoleLabel(
  role: SpeakerLegalRole,
  area?: LegalArea | string | null,
): string {
  const opt = getSpeakerRoleMeta(role);
  if (!opt) return role;
  return area === 'CIVEL' ? opt.labelCivel : opt.labelTrabalhista;
}

export function getEvidentiaryWeightForRole(
  role: SpeakerLegalRole | undefined,
): EvidentiaryWeight {
  return getSpeakerRoleMeta(role)?.evidentiaryWeight ?? 'NEUTRAL';
}

export function formatSpeakerDisplay(
  speakerKey: string,
  label: SpeakerLabelEntry | undefined,
  area?: LegalArea | string | null,
): string {
  if (!label?.role) return speakerKey;
  const roleLabel = getSpeakerRoleLabel(label.role, area);
  return label.name ? `${roleLabel} · ${label.name}` : roleLabel;
}
