import { LicitacionProject } from '../types/licitacion.types';

export type DateMilestoneType = 'presentation' | 'fail' | 'delivery';

export type DateAlertSeverity =
  | 'overdue'
  | 'today'
  | 'critical' // 1 a 3 días
  | 'upcoming' // 4 a 7 días
  | 'scheduled'; // > 7 días

export interface TenderDateAlert {
  projectId: string;
  projectFolio: string;
  projectName: string;
  milestone: DateMilestoneType;
  milestoneLabel: string;
  date: string;
  daysRemaining: number;
  severity: DateAlertSeverity;
  relativeText: string;
  shortText: string;
}

const MILESTONE_LABELS: Record<DateMilestoneType, string> = {
  presentation: 'Presentación',
  fail: 'Fallo',
  delivery: 'Entrega',
};

const SEVERITY_PRIORITY: Record<DateAlertSeverity, number> = {
  today: 0,
  overdue: 1,
  critical: 2,
  upcoming: 3,
  scheduled: 4,
};

/**
 * Parsea una fecha YYYY-MM-DD (o ISO) como medianoche local para evitar desfases de zona horaria.
 */
function parseLocalDate(rawDate?: string): Date | null {
  if (!rawDate) return null;
  const datePart = String(rawDate).trim().split('T')[0];
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    return new Date(year, month, day);
  }
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

export function getDaysUntilDate(rawDate?: string): number | null {
  const target = parseLocalDate(rawDate);
  if (!target) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function classifySeverity(daysRemaining: number): DateAlertSeverity {
  if (daysRemaining < 0) return 'overdue';
  if (daysRemaining === 0) return 'today';
  if (daysRemaining <= 3) return 'critical';
  if (daysRemaining <= 7) return 'upcoming';
  return 'scheduled';
}

export function formatRelativeDays(daysRemaining: number): string {
  if (daysRemaining === 0) return 'Hoy';
  if (daysRemaining === 1) return 'Mañana';
  if (daysRemaining === -1) return 'Venció ayer';
  if (daysRemaining < -1) return `Venció hace ${Math.abs(daysRemaining)} días`;
  return `En ${daysRemaining} días`;
}

export function getAlertStyle(severity: DateAlertSeverity): {
  badgeClass: string;
  cardBorderClass: string;
  dotClass: string;
  label: string;
} {
  switch (severity) {
    case 'today':
      return {
        badgeClass: 'bg-rose-600 text-white border-rose-600',
        cardBorderClass: 'border-rose-300 bg-rose-50/70',
        dotClass: 'bg-rose-600 animate-pulse',
        label: 'Hoy',
      };
    case 'overdue':
      return {
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
        cardBorderClass: 'border-rose-200 bg-rose-50/60',
        dotClass: 'bg-rose-500',
        label: 'Vencida',
      };
    case 'critical':
      return {
        badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
        cardBorderClass: 'border-orange-200 bg-orange-50/60',
        dotClass: 'bg-orange-500 animate-pulse',
        label: 'Urgente',
      };
    case 'upcoming':
      return {
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
        cardBorderClass: 'border-amber-200 bg-amber-50/60',
        dotClass: 'bg-amber-500',
        label: 'Próxima',
      };
    default:
      return {
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
        cardBorderClass: 'border-slate-200 bg-slate-50',
        dotClass: 'bg-slate-400',
        label: 'Programada',
      };
  }
}

/**
 * Devuelve todas las fechas clave (Presentación, Fallo y Entrega) evaluadas para un proyecto.
 */
export function getProjectDateAlerts(
  project: LicitacionProject
): TenderDateAlert[] {
  const phaseKey = (project.phaseName || '').trim().toLowerCase();
  const isClosed =
    phaseKey === 'cerrado' ||
    phaseKey === 'entregado' ||
    phaseKey === 'cancelada';
  if (isClosed) return [];

  const entries: Array<{ milestone: DateMilestoneType; date?: string }> = [
    { milestone: 'presentation', date: project.presentationDate },
    { milestone: 'fail', date: project.failDate },
    { milestone: 'delivery', date: project.deliveryDate },
  ];

  const alerts: TenderDateAlert[] = [];

  for (const entry of entries) {
    if (!entry.date) continue;
    // Si ya está adjudicada, solo alertar sobre la entrega pendiente
    if (phaseKey === 'adjudicada' && entry.milestone !== 'delivery') continue;

    const daysRemaining = getDaysUntilDate(entry.date);
    if (daysRemaining === null) continue;

    const severity = classifySeverity(daysRemaining);
    const milestoneLabel = MILESTONE_LABELS[entry.milestone];
    const relativeText = formatRelativeDays(daysRemaining);

    alerts.push({
      projectId: project.id,
      projectFolio: project.folio || project.number || `PRJ-${project.id.slice(0, 6)}`,
      projectName: project.name,
      milestone: entry.milestone,
      milestoneLabel,
      date: entry.date,
      daysRemaining,
      severity,
      relativeText,
      shortText: `${milestoneLabel}: ${relativeText}`,
    });
  }

  return alerts.sort((a, b) => {
    const sevDiff = SEVERITY_PRIORITY[a.severity] - SEVERITY_PRIORITY[b.severity];
    if (sevDiff !== 0) return sevDiff;
    return a.daysRemaining - b.daysRemaining;
  });
}

/**
 * Devuelve únicamente las alertas activas (vencidas, hoy, ≤ 3 días o ≤ 7 días).
 */
export function getUrgentProjectAlerts(
  project: LicitacionProject
): TenderDateAlert[] {
  return getProjectDateAlerts(project).filter(
    (a) => a.severity !== 'scheduled'
  );
}

/**
 * Devuelve la alerta más urgente de un proyecto (o null si no tiene alertas activas).
 */
export function getMostUrgentAlert(
  project: LicitacionProject
): TenderDateAlert | null {
  const urgent = getUrgentProjectAlerts(project);
  return urgent[0] || null;
}

/**
 * Evalúa una sola fecha específica para mostrar su estado/cuenta regresiva en tarjetas de calendario.
 */
export function evaluateSingleDate(rawDate?: string): {
  daysRemaining: number;
  severity: DateAlertSeverity;
  relativeText: string;
} | null {
  const daysRemaining = getDaysUntilDate(rawDate);
  if (daysRemaining === null) return null;
  return {
    daysRemaining,
    severity: classifySeverity(daysRemaining),
    relativeText: formatRelativeDays(daysRemaining),
  };
}
