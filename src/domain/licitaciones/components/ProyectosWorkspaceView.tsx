import React, { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import { DashboardLayout } from '@/shared/components/DashboardLayout';
import { licitacionesService } from '@/domain/licitaciones/services/licitacionesService';
import {
  CreateLicitacionDto,
  Licitacion,
  LicitacionProject,
  ProjectSourceType,
} from '@/domain/licitaciones/types/licitacion.types';
import {
  ExpedienteTab,
  LicitacionDetalleModal,
} from '@/domain/licitaciones/components/LicitacionDetalleModal';
import { ModalNuevaLicitacion } from '@/domain/licitaciones/components/ModalNuevaLicitacion';
import {
  MARKET_STUDY_PHASES,
  PROJECT_PHASES,
  ProjectPhaseOption,
  ProjectPreviewPanel,
  getPhaseMeta,
  normalizePhaseKey,
} from '@/domain/licitaciones/components/ProjectPreviewPanel';
import { ProyectosTableView } from '@/domain/licitaciones/components/ProyectosTableView';
import {
  AlertTriangle,
  Bell,
  Building,
  Calendar,
  ChevronDown,
  ChevronUp,
  Columns3,
  DollarSign,
  Eye,
  FileText,
  GripVertical,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Table2,
  User,
} from 'lucide-react';
import {
  TenderDateAlert,
  getAlertStyle,
  getMostUrgentAlert,
  getUrgentProjectAlerts,
} from '@/domain/licitaciones/utils/dateAlerts';
import { toast } from '@/lib/alerts';
import { useDebounce } from '@/shared/hooks/useDebounce';

type ViewMode = 'table' | 'kanban';

interface WorkspaceConfig {
  endpointLabel: string;
  pageTitle: string;
  headTitle: string;
  heading: string;
  subtitle: string;
  createButtonLabel: string;
  modalTitle: string;
  modalSubtitle: string;
  modalSubmitLabel: string;
  searchPlaceholder: string;
  countLabel: string;
  emptyPhaseLabel: string;
  loadingLabel: string;
  createdToastTitle: string;
  defaultPhases: ProjectPhaseOption[];
}

const WORKSPACE_CONFIG: Record<ProjectSourceType, WorkspaceConfig> = {
  tender: {
    endpointLabel: 'Limenka 360 • /tenders',
    pageTitle: 'Licitaciones',
    headTitle: 'Licitaciones | Limenka Licitaciones',
    heading: 'Licitaciones',
    subtitle:
      'Haz clic en cualquier licitación para abrir su vista previa a media pantalla o gestiona su Expediente IA',
    createButtonLabel: 'Nueva Licitación',
    modalTitle: 'Crear Nueva Licitación',
    modalSubtitle: 'Registrar un nuevo proceso en /tenders',
    modalSubmitLabel: 'Crear Licitación',
    searchPlaceholder:
      'Buscar licitación por folio, nombre, cliente o responsable...',
    countLabel: 'licitaciones en seguimiento',
    emptyPhaseLabel: 'Sin licitaciones en esta etapa',
    loadingLabel: 'Cargando licitaciones desde el servidor...',
    createdToastTitle: 'Licitación registrada',
    defaultPhases: PROJECT_PHASES,
  },
  market_study: {
    endpointLabel: 'Limenka 360 • /marketstudies',
    pageTitle: 'Estudios de Mercado',
    headTitle: 'Estudios de Mercado | Limenka Licitaciones',
    heading: 'Estudios de Mercado',
    subtitle:
      'Seguimiento de estudios de mercado en Kanban o Tabla; haz clic en cualquier registro para abrir su vista previa',
    createButtonLabel: 'Nuevo Estudio',
    modalTitle: 'Crear Estudio de Mercado',
    modalSubtitle: 'Registrar un nuevo estudio en /marketstudies',
    modalSubmitLabel: 'Crear Estudio',
    searchPlaceholder:
      'Buscar estudio de mercado por folio, nombre, cliente o responsable...',
    countLabel: 'estudios de mercado en seguimiento',
    emptyPhaseLabel: 'Sin estudios en esta etapa',
    loadingLabel: 'Cargando estudios de mercado desde el servidor...',
    createdToastTitle: 'Estudio de mercado registrado',
    defaultPhases: MARKET_STUDY_PHASES,
  },
};

interface ProyectosWorkspaceViewProps {
  sourceType: ProjectSourceType;
}

export const ProyectosWorkspaceView: React.FC<ProyectosWorkspaceViewProps> = ({
  sourceType,
}) => {
  const config = WORKSPACE_CONFIG[sourceType];

  const [projects, setProjects] = useState<LicitacionProject[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 300);
  const [phaseFilter, setPhaseFilter] = useState<string>('todas');
  const [onlyAlertsFilter, setOnlyAlertsFilter] = useState<boolean>(false);
  const [isAlertsExpanded, setIsAlertsExpanded] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<ViewMode>('kanban');
  const [isLoading, setIsLoading] = useState(true);

  // Estado del Panel de Vista Previa (Drawer a media pantalla con fondo oscurecido)
  const [previewProjectId, setPreviewProjectId] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);
  const [previewRefreshSignal, setPreviewRefreshSignal] = useState<number>(0);

  // Estado del Modal de Expediente IA
  const [selectedProjectLicitacion, setSelectedProjectLicitacion] =
    useState<Licitacion | null>(null);
  const [expedienteModalTab, setExpedienteModalTab] =
    useState<ExpedienteTab>('documentos');

  // Estado del Modal para crear registro
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);

  // Estado de Drag & Drop para el tablero Kanban
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null);
  const [dragOverPhaseId, setDragOverPhaseId] = useState<string | null>(null);
  const [updatingPhaseProjectId, setUpdatingPhaseProjectId] = useState<
    string | null
  >(null);

  const openProjectDossierModal = (
    prj: LicitacionProject,
    initialTab: ExpedienteTab = 'documentos'
  ) => {
    setExpedienteModalTab(initialTab);
    setSelectedProjectLicitacion({
      id: prj.oportunityId || prj.id,
      codigo: prj.folio || `PRJ-${prj.id}`,
      titulo: prj.name,
      descripcion: `Expediente inteligente vinculado a ${prj.folio || prj.id} en fase "${prj.phaseName}".`,
      entidad: prj.prospectName || 'Entidad Convocante',
      categoria: 'Salud',
      estado:
        normalizePhaseKey(prj.phaseName) === 'ganada'
          ? 'adjudicada'
          : 'en_evaluacion',
      presupuestoEstimado: prj.amount,
      moneda: 'MXN',
      fechaPublicacion: '2026-10-20',
      fechaCierre: prj.expectedDate || '2026-11-28',
      propuestasCount: 4,
      documentosCount: 1,
    });
  };

  const handleCloseExpedienteModal = () => {
    setSelectedProjectLicitacion(null);
    setPreviewRefreshSignal((prev) => prev + 1);
  };

  const handleSelectProjectForPreview = (prj: LicitacionProject) => {
    setPreviewProjectId(prj.id);
    setIsPreviewOpen(true);
  };

  const fetchRecords = async () => {
    setIsLoading(true);
    try {
      const data =
        sourceType === 'market_study'
          ? await licitacionesService.getMarketStudies()
          : await licitacionesService.getTenders();
      setProjects(data);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    const loader =
      sourceType === 'market_study'
        ? licitacionesService.getMarketStudies()
        : licitacionesService.getTenders();

    loader
      .then((data) => {
        if (!isMounted) return;
        setProjects(data);

        // Notificar una sola vez al cargar si hay fechas críticas (vencidas, hoy o ≤ 3 días)
        const criticalAlerts = data
          .flatMap((prj) => getUrgentProjectAlerts(prj))
          .filter(
            (a) =>
              a.severity === 'today' ||
              a.severity === 'overdue' ||
              a.severity === 'critical'
          );
        if (criticalAlerts.length > 0) {
          const top = criticalAlerts[0];
          const extraCount = criticalAlerts.length - 1;
          toast.warning(
            `Tienes ${criticalAlerts.length} fecha${criticalAlerts.length === 1 ? '' : 's'} crítica${criticalAlerts.length === 1 ? '' : 's'}`,
            {
              description: `${top.projectFolio} • ${top.milestoneLabel}: ${top.relativeText} (${top.date})${
                extraCount > 0 ? ` y ${extraCount} más.` : ''
              }`,
              duration: 6000,
            }
          );
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [sourceType]);

  const handleCreateRecord = async (dto: CreateLicitacionDto) => {
    const createdProject =
      sourceType === 'market_study'
        ? await licitacionesService.createMarketStudy(dto)
        : await licitacionesService.createTender(dto);

    setProjects((prev) => {
      const exists = prev.some((p) => p.id === createdProject.id);
      return exists ? prev : [createdProject, ...prev];
    });
    setPreviewProjectId(createdProject.id);
    setIsPreviewOpen(true);

    toast.success(config.createdToastTitle, {
      description: `Se creó exitosamente ${createdProject.folio || createdProject.name}.`,
    });
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(val);

  // Construir las fases visibles (con "Nuevo" al inicio y sin duplicados por mayúsculas/minúsculas)
  const activePhases = useMemo<ProjectPhaseOption[]>(() => {
    const phasesMap = new Map<string, ProjectPhaseOption>();
    config.defaultPhases.forEach((p) =>
      phasesMap.set(normalizePhaseKey(p.id), p)
    );
    projects.forEach((prj) => {
      const key = normalizePhaseKey(prj.phaseName);
      if (key && !phasesMap.has(key)) {
        phasesMap.set(key, getPhaseMeta(prj.phaseName));
      }
    });
    return Array.from(phasesMap.values());
  }, [config.defaultPhases, projects]);

  // Alertas consolidadas de fechas de Presentación, Fallo y Entrega (≤ 7 días o vencidas)
  const allDateAlerts = useMemo<TenderDateAlert[]>(() => {
    const list = projects.flatMap((prj) => getUrgentProjectAlerts(prj));
    const priority: Record<TenderDateAlert['severity'], number> = {
      today: 0,
      overdue: 1,
      critical: 2,
      upcoming: 3,
      scheduled: 4,
    };
    return list.sort((a, b) => {
      const diff = priority[a.severity] - priority[b.severity];
      if (diff !== 0) return diff;
      return a.daysRemaining - b.daysRemaining;
    });
  }, [projects]);

  const projectIdsWithAlerts = useMemo(
    () => new Set(allDateAlerts.map((a) => a.projectId)),
    [allDateAlerts]
  );

  const overdueOrTodayCount = useMemo(
    () =>
      allDateAlerts.filter(
        (a) => a.severity === 'overdue' || a.severity === 'today'
      ).length,
    [allDateAlerts]
  );

  const criticalCount = useMemo(
    () => allDateAlerts.filter((a) => a.severity === 'critical').length,
    [allDateAlerts]
  );

  const upcomingCount = useMemo(
    () => allDateAlerts.filter((a) => a.severity === 'upcoming').length,
    [allDateAlerts]
  );

  const searchedProjects = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return projects.filter((p) => {
      if (onlyAlertsFilter && !projectIdsWithAlerts.has(p.id)) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.prospectName?.toLowerCase().includes(q) ||
        p.institution?.toLowerCase().includes(q) ||
        p.businessName?.toLowerCase().includes(q) ||
        p.number?.toLowerCase().includes(q) ||
        p.folio?.toLowerCase().includes(q) ||
        p.character?.toLowerCase().includes(q) ||
        p.notes?.toLowerCase().includes(q) ||
        p.assignedTo?.toLowerCase().includes(q)
      );
    });
  }, [projects, debouncedSearch, onlyAlertsFilter, projectIdsWithAlerts]);

  const filteredProjects = useMemo(() => {
    if (viewMode === 'kanban' || phaseFilter === 'todas') {
      return searchedProjects;
    }
    const targetKey = normalizePhaseKey(phaseFilter);
    return searchedProjects.filter(
      (p) => normalizePhaseKey(p.phaseName) === targetKey
    );
  }, [searchedProjects, phaseFilter, viewMode]);

  const previewProject = useMemo(
    () => projects.find((p) => p.id === previewProjectId) || null,
    [projects, previewProjectId]
  );

  const previewIndex = useMemo(
    () =>
      previewProjectId
        ? filteredProjects.findIndex((p) => p.id === previewProjectId)
        : -1,
    [filteredProjects, previewProjectId]
  );

  const handlePrevProject = () => {
    if (filteredProjects.length <= 1 || previewIndex < 0) return;
    const prevIdx =
      (previewIndex - 1 + filteredProjects.length) % filteredProjects.length;
    setPreviewProjectId(filteredProjects[prevIdx].id);
  };

  const handleNextProject = () => {
    if (filteredProjects.length <= 1 || previewIndex < 0) return;
    const nextIdx = (previewIndex + 1) % filteredProjects.length;
    setPreviewProjectId(filteredProjects[nextIdx].id);
  };

  const handleChangePhase = async (projectId: string, targetPhase: string) => {
    const project = projects.find((item) => item.id === projectId);
    if (!project) return;
    if (normalizePhaseKey(project.phaseName) === normalizePhaseKey(targetPhase)) {
      return;
    }

    const previousPhase = project.phaseName;
    setUpdatingPhaseProjectId(projectId);

    setProjects((prev) =>
      prev.map((item) =>
        item.id === projectId ? { ...item, phaseName: targetPhase } : item
      )
    );

    try {
      await licitacionesService.updateProjectPhase(
        projectId,
        sourceType,
        targetPhase
      );
      toast.success(`Movido a fase: ${getPhaseMeta(targetPhase).label}`);
    } catch {
      setProjects((prev) =>
        prev.map((item) =>
          item.id === projectId ? { ...item, phaseName: previousPhase } : item
        )
      );
      toast.error('No se pudo guardar el cambio de fase', {
        description:
          'El servidor rechazó la actualización. Se restauró la fase anterior.',
      });
    } finally {
      setUpdatingPhaseProjectId((current) =>
        current === projectId ? null : current
      );
    }
  };

  const handleMovePhase = (projectId: string, currentPhase: string) => {
    if (activePhases.length === 0) return;
    const currentIndex = activePhases.findIndex(
      (p) => normalizePhaseKey(p.id) === normalizePhaseKey(currentPhase)
    );
    const nextIndex = (currentIndex + 1) % activePhases.length;
    const nextPhase = activePhases[nextIndex].id;

    void handleChangePhase(projectId, nextPhase);
  };

  return (
    <DashboardLayout
      title={config.pageTitle}
      allowedRoles={['admin', 'licitaciones', 'licitador']}
      onRefresh={fetchRecords}
      isRefreshing={isLoading}
    >
      <Head>
        <title>{config.headTitle}</title>
      </Head>

      <div className="space-y-5">
        {/* Cabecera */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
                {config.endpointLabel}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {config.heading}
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">{config.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Selector de modo de vista: Kanban / Tabla */}
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80">
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'kanban'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span>Kanban</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>Tabla</span>
              </button>
            </div>

            <button
              type="button"
              onClick={fetchRecords}
              disabled={isLoading}
              title="Actualizar listado"
              className="inline-flex items-center gap-1.5 px-3 py-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold rounded-xl border border-slate-200 shadow-xs transition-all cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 text-blue-600 transition-transform ${
                  isLoading ? 'animate-spin' : ''
                }`}
              />
              <span className="hidden sm:inline">Actualizar</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-sm transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{config.createButtonLabel}</span>
            </button>
          </div>
        </div>

        {/* Buscador y filtros rápidos por etapa */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={config.searchPlaceholder}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 rounded-xl border border-slate-200 text-sm focus:bg-white focus:border-blue-600 outline-none transition-all"
              />
            </div>
            <span className="text-xs text-slate-500 font-medium whitespace-nowrap">
              <strong>{filteredProjects.length}</strong> {config.countLabel}
            </span>

            {allDateAlerts.length > 0 && (
              <button
                type="button"
                onClick={() => setOnlyAlertsFilter((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                  onlyAlertsFilter
                    ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                    : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Solo con alertas ({projectIdsWithAlerts.size})</span>
              </button>
            )}
          </div>

          {viewMode === 'table' && (
            <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPhaseFilter('todas')}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  phaseFilter === 'todas'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Todas ({searchedProjects.length})
              </button>
              {activePhases.map((phase) => {
                const count = searchedProjects.filter(
                  (p) =>
                    normalizePhaseKey(p.phaseName) ===
                    normalizePhaseKey(phase.id)
                ).length;
                const isActive =
                  normalizePhaseKey(phaseFilter) ===
                  normalizePhaseKey(phase.id);
                return (
                  <button
                    key={phase.id}
                    type="button"
                    onClick={() => setPhaseFilter(phase.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      isActive
                        ? phase.badgeClass
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${phase.dotClass}`} />
                    <span>{phase.label}</span>
                    <span className="opacity-75">({count})</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Panel de Alertas de Fechas Clave (Presentación, Fallo y Entrega) */}
        {!isLoading && allDateAlerts.length > 0 && (
          <div className="bg-white rounded-2xl border border-amber-200/90 shadow-xs overflow-hidden">
            <div className="px-4 py-3 bg-gradient-to-r from-amber-50/90 via-orange-50/50 to-white flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                    Alertas de Fechas Clave (Presentación, Fallo y Entrega)
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    {overdueOrTodayCount > 0 && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                        {overdueOrTodayCount} hoy / vencida
                        {overdueOrTodayCount === 1 ? '' : 's'}
                      </span>
                    )}
                    {criticalCount > 0 && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">
                        {criticalCount} urgente{criticalCount === 1 ? '' : 's'} (≤ 3 días)
                      </span>
                    )}
                    {upcomingCount > 0 && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        {upcomingCount} próxima{upcomingCount === 1 ? '' : 's'} (≤ 7 días)
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsAlertsExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                <span>{isAlertsExpanded ? 'Ocultar' : 'Ver alertas'}</span>
                {isAlertsExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {isAlertsExpanded && (
              <div className="p-3 bg-slate-50/40 border-t border-amber-100 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto">
                {allDateAlerts.map((alert) => {
                  const style = getAlertStyle(alert.severity);
                  return (
                    <button
                      key={`${alert.projectId}-${alert.milestone}`}
                      type="button"
                      onClick={() => {
                        const target = projects.find(
                          (p) => p.id === alert.projectId
                        );
                        if (target) handleSelectProjectForPreview(target);
                      }}
                      className={`p-3 rounded-xl border text-left transition-all hover:shadow-xs cursor-pointer flex items-start justify-between gap-2.5 ${style.cardBorderClass}`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${style.dotClass}`}
                          />
                          <span className="font-mono text-[11px] font-bold text-slate-800 truncate">
                            {alert.projectFolio}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-900 truncate mt-0.5">
                          {alert.projectName}
                        </p>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          <strong>{alert.milestoneLabel}</strong> • {alert.date}
                        </p>
                      </div>

                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${style.badgeClass}`}
                      >
                        {alert.relativeText}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Contenido Principal a ancho completo: Kanban o Tabla */}
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400">
            {config.loadingLabel}
          </div>
        ) : viewMode === 'table' ? (
          <ProyectosTableView
            projects={filteredProjects}
            selectedProjectId={isPreviewOpen ? previewProjectId : null}
            onSelectProject={handleSelectProjectForPreview}
            onOpenExpedienteModal={(prj) =>
              openProjectDossierModal(prj, 'documentos')
            }
            onMovePhase={handleMovePhase}
          />
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2 items-stretch">
            {activePhases.map((phase) => {
              const columnProjects = filteredProjects.filter(
                (p) =>
                  normalizePhaseKey(p.phaseName) ===
                  normalizePhaseKey(phase.id)
              );
              const isDropTarget = dragOverPhaseId === phase.id;

              return (
                <div
                  key={phase.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverPhaseId !== phase.id) {
                      setDragOverPhaseId(phase.id);
                    }
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                      setDragOverPhaseId((current) =>
                        current === phase.id ? null : current
                      );
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const projectId =
                      e.dataTransfer.getData('text/plain') || draggedProjectId;
                    setDraggedProjectId(null);
                    setDragOverPhaseId(null);
                    if (projectId) {
                      void handleChangePhase(projectId, phase.id);
                    }
                  }}
                  className={`flex-1 min-w-[240px] p-4 rounded-2xl border flex flex-col min-h-[500px] transition-colors ${
                    isDropTarget
                      ? 'bg-blue-50/80 border-blue-400 ring-2 ring-blue-200/80'
                      : 'bg-slate-100/70 border-slate-200/80'
                  }`}
                >
                  {/* Encabezado de Columna */}
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${phase.dotClass}`}
                      />
                      <h3
                        className="font-semibold text-xs uppercase tracking-wider text-slate-800 truncate"
                        title={phase.label}
                      >
                        {phase.label}
                      </h3>
                    </div>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 shrink-0">
                      {columnProjects.length}
                    </span>
                  </div>

                  {/* Tarjetas del Kanban */}
                  <div className="flex-1 space-y-3 overflow-y-auto">
                    {columnProjects.map((prj) => {
                      const isSelected =
                        isPreviewOpen && previewProjectId === prj.id;
                      const isDragging = draggedProjectId === prj.id;
                      const isUpdatingPhase = updatingPhaseProjectId === prj.id;
                      const topAlert = getMostUrgentAlert(prj);
                      const topAlertStyle = topAlert
                        ? getAlertStyle(topAlert.severity)
                        : null;
                      return (
                        <div
                          key={prj.id}
                          draggable={!isUpdatingPhase}
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', prj.id);
                            e.dataTransfer.effectAllowed = 'move';
                            setDraggedProjectId(prj.id);
                          }}
                          onDragEnd={() => {
                            setDraggedProjectId(null);
                            setDragOverPhaseId(null);
                          }}
                          onClick={() => handleSelectProjectForPreview(prj)}
                          className={`bg-white p-4 rounded-xl border transition-all cursor-grab active:cursor-grabbing group ${
                            isDragging
                              ? 'opacity-50 scale-[0.98] border-blue-400 shadow-md'
                              : isSelected
                                ? 'border-blue-500 ring-2 ring-blue-100 shadow-sm'
                                : topAlert?.severity === 'today' ||
                                    topAlert?.severity === 'overdue'
                                  ? 'border-rose-300 shadow-xs hover:shadow-md'
                                  : 'border-slate-200/90 shadow-xs hover:shadow-md hover:border-blue-300'
                          } ${isUpdatingPhase ? 'opacity-70 pointer-events-none' : ''}`}
                        >
                          {topAlert && topAlertStyle && (
                            <div
                              className={`mb-2.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-between gap-2 ${topAlertStyle.badgeClass}`}
                            >
                              <span className="inline-flex items-center gap-1.5 truncate">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  {topAlert.milestoneLabel}
                                </span>
                              </span>
                              <span className="font-bold whitespace-nowrap shrink-0">
                                {topAlert.relativeText}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <GripVertical
                                className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 shrink-0 transition-colors"
                                aria-hidden="true"
                              />
                              <span
                                className="font-mono font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded truncate"
                                title={prj.folio}
                              >
                                {prj.folio}
                              </span>
                              {isSelected && (
                                <Eye className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                              )}
                            </div>
                            <span className="text-[11px] text-slate-400 shrink-0">
                              {prj.presentationDate || prj.expectedDate}
                            </span>
                          </div>

                          {(prj.numberType || prj.character) && (
                            <div className="flex flex-wrap items-center gap-1 mb-1.5">
                              {prj.numberType && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 capitalize">
                                  {prj.numberType}
                                </span>
                              )}
                              {prj.character && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 capitalize">
                                  {prj.character}
                                </span>
                              )}
                              {prj.requiredDocuments &&
                                prj.requiredDocuments.length > 0 && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-50/70 text-blue-700">
                                    <FileText className="w-2.5 h-2.5" />
                                    {prj.requiredDocuments.length}
                                  </span>
                                )}
                            </div>
                          )}

                          <h4
                            className={`font-semibold text-sm transition-colors leading-snug line-clamp-2 ${
                              isSelected
                                ? 'text-blue-700'
                                : 'text-slate-900 group-hover:text-blue-600'
                            }`}
                          >
                            {prj.name}
                          </h4>

                          <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                            <div className="flex items-center gap-1.5">
                              <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span
                                className="truncate"
                                title={prj.institution || prj.prospectName}
                              >
                                {prj.institution || prj.prospectName}
                              </span>
                            </div>

                            {prj.businessName &&
                              prj.businessName !== prj.institution && (
                                <p
                                  className="text-[11px] text-slate-500 truncate pl-5"
                                  title={prj.businessName}
                                >
                                  {prj.businessName}
                                </p>
                              )}

                            {(prj.presentationDate || prj.failDate) && (
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500">
                                {prj.presentationDate && (
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar className="w-3 h-3 text-blue-500 shrink-0" />
                                    Pres: {prj.presentationDate}
                                  </span>
                                )}
                                {prj.failDate && (
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar className="w-3 h-3 text-amber-500 shrink-0" />
                                    Fallo: {prj.failDate}
                                  </span>
                                )}
                              </div>
                            )}

                            <div className="flex items-center gap-1.5 font-bold text-slate-900">
                              <DollarSign className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>{formatCurrency(prj.amount)}</span>
                            </div>

                            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                              <span className="flex items-center gap-1">
                                <User className="w-3 h-3 text-slate-400" />
                                <span className="truncate max-w-[95px]">
                                  {prj.assignedTo}
                                </span>
                              </span>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openProjectDossierModal(prj, 'documentos');
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold text-[10px] cursor-pointer"
                                >
                                  <Sparkles className="w-2.5 h-2.5" />
                                  <span>Expediente IA</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMovePhase(prj.id, prj.phaseName);
                                  }}
                                  className="text-blue-600 hover:text-blue-800 font-semibold text-[10px] hover:underline cursor-pointer"
                                >
                                  Avanzar →
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {columnProjects.length === 0 && (
                      <div className="text-center py-10 text-xs text-slate-400">
                        {config.emptyPhaseLabel}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Vista Previa deslizable a media pantalla con fondo oscurecido */}
        <ProjectPreviewPanel
          project={previewProject}
          isOpen={isPreviewOpen}
          refreshSignal={previewRefreshSignal}
          disableEscapeClose={Boolean(selectedProjectLicitacion)}
          currentIndex={previewIndex >= 0 ? previewIndex : undefined}
          totalProjects={filteredProjects.length}
          onPrevProject={handlePrevProject}
          onNextProject={handleNextProject}
          onClose={() => setIsPreviewOpen(false)}
          onMovePhase={handleMovePhase}
          onOpenExpedienteModal={(prj, tab) =>
            openProjectDossierModal(prj, tab || 'documentos')
          }
        />

        {/* Modal para Crear Registro */}
        <ModalNuevaLicitacion
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSubmit={handleCreateRecord}
          modalTitle={config.modalTitle}
          modalSubtitle={config.modalSubtitle}
          submitLabel={config.modalSubmitLabel}
        />

        {/* Modal de Expediente IA */}
        <LicitacionDetalleModal
          licitacion={selectedProjectLicitacion}
          initialTab={expedienteModalTab}
          onClose={handleCloseExpedienteModal}
        />
      </div>
    </DashboardLayout>
  );
};
