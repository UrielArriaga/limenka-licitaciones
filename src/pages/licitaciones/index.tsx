import React, { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { DashboardLayout } from '@/shared/components/DashboardLayout';
import { licitacionesService } from '@/domain/licitaciones/services/licitacionesService';
import {
  CreateLicitacionDto,
  Licitacion,
  LicitacionPending,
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
  ProjectPreviewPanel,
  getPhaseMeta,
  normalizePhaseKey,
} from '@/domain/licitaciones/components/ProjectPreviewPanel';
import { ProyectosTableView } from '@/domain/licitaciones/components/ProyectosTableView';
import {
  TenderDateAlert,
  getAlertStyle,
  getUrgentProjectAlerts,
} from '@/domain/licitaciones/utils/dateAlerts';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Briefcase,
  Calendar,
  Clock,
  DollarSign,
  FileSearch,
  FolderKanban,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { toast } from '@/lib/alerts';
import { useDebounce } from '@/shared/hooks/useDebounce';

type DashboardTab = 'tenders' | 'marketstudies' | 'todos';

export default function LicitacionesDashboardPage() {
  const [tenders, setTenders] = useState<LicitacionProject[]>([]);
  const [marketStudies, setMarketStudies] = useState<LicitacionProject[]>([]);
  const [pendings, setPendings] = useState<LicitacionPending[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filtros del listado principal
  const [activeTab, setActiveTab] = useState<DashboardTab>('tenders');
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 300);
  const [onlyAlertsFilter, setOnlyAlertsFilter] = useState(false);

  // Estado de Vista Previa a media pantalla
  const [previewProjectId, setPreviewProjectId] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewRefreshSignal, setPreviewRefreshSignal] = useState(0);

  // Estado de Modales
  const [selectedExpediente, setSelectedExpediente] =
    useState<Licitacion | null>(null);
  const [expedienteModalTab, setExpedienteModalTab] =
    useState<ExpedienteTab>('documentos');
  const [createModalSource, setCreateModalSource] =
    useState<ProjectSourceType | null>(null);

  const loadDashboardData = async (showToast = false) => {
    setIsRefreshing(true);
    try {
      const [tendersData, studiesData, pendingsData] = await Promise.all([
        licitacionesService.getTenders(),
        licitacionesService.getMarketStudies(),
        licitacionesService.getPendings().catch(() => []),
      ]);
      setTenders(tendersData);
      setMarketStudies(studiesData);
      setPendings(pendingsData);
      if (showToast) {
        toast.success('Dashboard actualizado correctamente');
      }
    } finally {
      setIsRefreshing(false);
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      licitacionesService.getTenders(),
      licitacionesService.getMarketStudies(),
      licitacionesService.getPendings().catch(() => []),
    ])
      .then(([tendersData, studiesData, pendingsData]) => {
        if (!isMounted) return;
        setTenders(tendersData);
        setMarketStudies(studiesData);
        setPendings(pendingsData);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const allRecords = useMemo(
    () => [...tenders, ...marketStudies],
    [tenders, marketStudies]
  );

  // Alertas consolidadas de fechas clave (Presentación, Fallo y Entrega)
  const allDateAlerts = useMemo<TenderDateAlert[]>(() => {
    const list = allRecords.flatMap((prj) => getUrgentProjectAlerts(prj));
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
  }, [allRecords]);

  const projectIdsWithAlerts = useMemo(
    () => new Set(allDateAlerts.map((a) => a.projectId)),
    [allDateAlerts]
  );

  const criticalAlertsCount = useMemo(
    () =>
      allDateAlerts.filter(
        (a) =>
          a.severity === 'today' ||
          a.severity === 'overdue' ||
          a.severity === 'critical'
      ).length,
    [allDateAlerts]
  );

  const upcomingAlertsCount = useMemo(
    () => allDateAlerts.filter((a) => a.severity === 'upcoming').length,
    [allDateAlerts]
  );

  const tendersAmount = useMemo(
    () => tenders.reduce((acc, item) => acc + item.amount, 0),
    [tenders]
  );
  const studiesAmount = useMemo(
    () => marketStudies.reduce((acc, item) => acc + item.amount, 0),
    [marketStudies]
  );
  const totalAmount = tendersAmount + studiesAmount;

  const currentTabRecords = useMemo(() => {
    if (activeTab === 'tenders') return tenders;
    if (activeTab === 'marketstudies') return marketStudies;
    return allRecords;
  }, [activeTab, tenders, marketStudies, allRecords]);

  const filteredRecords = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return currentTabRecords.filter((p) => {
      if (onlyAlertsFilter && !projectIdsWithAlerts.has(p.id)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.prospectName?.toLowerCase().includes(q) ||
        p.institution?.toLowerCase().includes(q) ||
        p.businessName?.toLowerCase().includes(q) ||
        p.number?.toLowerCase().includes(q) ||
        p.folio?.toLowerCase().includes(q) ||
        p.character?.toLowerCase().includes(q)
      );
    });
  }, [currentTabRecords, debouncedSearch, onlyAlertsFilter, projectIdsWithAlerts]);

  // Distribución por etapa para el resumen lateral
  const stageDistribution = useMemo(() => {
    const sourceList = activeTab === 'marketstudies' ? marketStudies : tenders;
    const basePhases =
      activeTab === 'marketstudies' ? MARKET_STUDY_PHASES : PROJECT_PHASES;

    const counts = new Map<string, number>();
    basePhases.forEach((ph) => counts.set(normalizePhaseKey(ph.id), 0));

    sourceList.forEach((item) => {
      const key = normalizePhaseKey(item.phaseName);
      counts.set(key, (counts.get(key) || 0) + 1);
    });

    const total = Math.max(sourceList.length, 1);
    return Array.from(counts.entries()).map(([key, count]) => {
      const matched = basePhases.find((p) => normalizePhaseKey(p.id) === key);
      const meta = matched || getPhaseMeta(key);
      return {
        id: meta.id,
        label: meta.label,
        dotClass: meta.dotClass,
        count,
        percent: Math.round((count / total) * 100),
      };
    });
  }, [activeTab, tenders, marketStudies]);

  const previewProject = useMemo(
    () => allRecords.find((p) => p.id === previewProjectId) || null,
    [allRecords, previewProjectId]
  );

  const previewIndex = useMemo(
    () =>
      previewProjectId
        ? filteredRecords.findIndex((p) => p.id === previewProjectId)
        : -1,
    [filteredRecords, previewProjectId]
  );

  const handleOpenPreview = (prj: LicitacionProject) => {
    setPreviewProjectId(prj.id);
    setIsPreviewOpen(true);
  };

  const handlePrevProject = () => {
    if (filteredRecords.length <= 1 || previewIndex < 0) return;
    const prevIdx =
      (previewIndex - 1 + filteredRecords.length) % filteredRecords.length;
    setPreviewProjectId(filteredRecords[prevIdx].id);
  };

  const handleNextProject = () => {
    if (filteredRecords.length <= 1 || previewIndex < 0) return;
    const nextIdx = (previewIndex + 1) % filteredRecords.length;
    setPreviewProjectId(filteredRecords[nextIdx].id);
  };

  const handleMovePhase = (projectId: string, currentPhase: string) => {
    const isStudy = marketStudies.some((s) => s.id === projectId);
    const phases = isStudy ? MARKET_STUDY_PHASES : PROJECT_PHASES;
    const currentIndex = phases.findIndex(
      (p) => normalizePhaseKey(p.id) === normalizePhaseKey(currentPhase)
    );
    const nextPhase = phases[(currentIndex + 1) % phases.length].id;

    if (isStudy) {
      setMarketStudies((prev) =>
        prev.map((item) =>
          item.id === projectId ? { ...item, phaseName: nextPhase } : item
        )
      );
    } else {
      setTenders((prev) =>
        prev.map((item) =>
          item.id === projectId ? { ...item, phaseName: nextPhase } : item
        )
      );
    }

    toast.info(`Movido a fase: ${nextPhase}`);
  };

  const openExpedienteModal = (
    prj: LicitacionProject,
    initialTab: ExpedienteTab = 'documentos'
  ) => {
    setExpedienteModalTab(initialTab);
    setSelectedExpediente({
      id: prj.oportunityId || prj.id,
      codigo: prj.folio || `PRJ-${prj.id}`,
      titulo: prj.name,
      descripcion: `Expediente inteligente vinculado a ${prj.folio || prj.id} en fase "${prj.phaseName}".`,
      entidad: prj.institution || prj.prospectName || 'Entidad Convocante',
      categoria: 'Salud',
      estado:
        normalizePhaseKey(prj.phaseName) === 'adjudicada'
          ? 'adjudicada'
          : 'en_evaluacion',
      presupuestoEstimado: prj.amount,
      moneda: 'MXN',
      fechaPublicacion: '2026-10-20',
      fechaCierre: prj.presentationDate || prj.expectedDate || '2026-11-28',
      propuestasCount: 0,
      documentosCount: 0,
    });
  };

  const handleCreateRecord = async (dto: CreateLicitacionDto) => {
    if (createModalSource === 'market_study') {
      const created = await licitacionesService.createMarketStudy(dto);
      setMarketStudies((prev) => [created, ...prev]);
      setActiveTab('marketstudies');
      setPreviewProjectId(created.id);
      setIsPreviewOpen(true);
      toast.success('Estudio de mercado registrado', {
        description: `Se creó exitosamente ${created.folio || created.name}.`,
      });
      return;
    }

    const created = await licitacionesService.createTender(dto);
    setTenders((prev) => [created, ...prev]);
    setActiveTab('tenders');
    setPreviewProjectId(created.id);
    setIsPreviewOpen(true);
    toast.success('Licitación registrada', {
      description: `Se creó exitosamente ${created.folio || created.name}.`,
    });
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(val);

  return (
    <DashboardLayout
      title="Dashboard de Licitaciones"
      allowedRoles={[
        'admin',
        'licitaciones',
        'licitador',
        'comprador',
        'evaluador',
      ]}
      onRefresh={() => loadDashboardData(true)}
      isRefreshing={isRefreshing || isLoading}
    >
      <Head>
        <title>Dashboard | Limenka Licitaciones</title>
      </Head>

      <div className="space-y-6">
        {/* Cabecera Principal */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
                /tenders
              </span>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                /marketstudies
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Dashboard de Licitaciones y Estudios de Mercado
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Control general de licitaciones, estudios de mercado, fechas clave y expedientes IA
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => loadDashboardData(true)}
              disabled={isRefreshing || isLoading}
              title="Actualizar datos del dashboard"
              className="inline-flex items-center gap-1.5 px-3 py-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold rounded-xl border border-slate-200 shadow-xs transition-all cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 text-blue-600 transition-transform ${
                  isRefreshing || isLoading ? 'animate-spin' : ''
                }`}
              />
              <span className="hidden sm:inline">Actualizar</span>
            </button>

            <Link
              href="/licitaciones/estudios-mercado"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs sm:text-sm font-semibold rounded-xl transition-all"
            >
              <FileSearch className="w-4 h-4" />
              <span>Estudios</span>
            </Link>

            <Link
              href="/licitaciones/proyectos"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-semibold rounded-xl transition-all"
            >
              <FolderKanban className="w-4 h-4" />
              <span>Licitaciones</span>
            </Link>

            <button
              type="button"
              onClick={() =>
                setCreateModalSource(
                  activeTab === 'marketstudies' ? 'market_study' : 'tender'
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-sm transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>
                {activeTab === 'marketstudies'
                  ? 'Nuevo Estudio'
                  : 'Nueva Licitación'}
              </span>
            </button>
          </div>
        </div>

        {/* Tarjetas de Métricas Principales */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Licitaciones
                </span>
                <Briefcase className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-2xl font-bold text-slate-900">
                {tenders.length}
              </p>
              <p className="text-xs text-blue-600 font-medium mt-1">
                {formatCurrency(tendersAmount)} en convocatorias
              </p>
            </div>
            <Link
              href="/licitaciones/proyectos"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-blue-600 mt-3"
            >
              <span>Ir a tablero</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-slate-500 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Estudios de Mercado
                </span>
                <FileSearch className="w-4 h-4 text-indigo-600" />
              </div>
              <p className="text-2xl font-bold text-slate-900">
                {marketStudies.length}
              </p>
              <p className="text-xs text-indigo-600 font-medium mt-1">
                {formatCurrency(studiesAmount)} estimados
              </p>
            </div>
            <Link
              href="/licitaciones/estudios-mercado"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-indigo-600 mt-3"
            >
              <span>Ir a estudios</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">
                Monto Consolidado
              </span>
              <DollarSign className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900">
              {formatCurrency(totalAmount)}
            </p>
            <p className="text-xs text-emerald-600 font-medium mt-1">
              {allRecords.length} procesos activos en total
            </p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">
                Alertas de Fechas
              </span>
              <AlertTriangle
                className={`w-4 h-4 ${
                  criticalAlertsCount > 0 ? 'text-rose-600' : 'text-amber-500'
                }`}
              />
            </div>
            <p
              className={`text-2xl font-bold ${
                criticalAlertsCount > 0 ? 'text-rose-600' : 'text-amber-600'
              }`}
            >
              {allDateAlerts.length}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {criticalAlertsCount} crítica{criticalAlertsCount === 1 ? '' : 's'}{' '}
              • {upcomingAlertsCount} próxima
              {upcomingAlertsCount === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        {/* Sección Dividida: Listado Principal + Alertas, Etapas y Pendientes */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Columna Izquierda: Selector de módulo, buscador y tabla */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
              {/* Pestañas Licitaciones / Estudios de Mercado / Todos */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80">
                  {(
                    [
                      {
                        id: 'tenders',
                        label: 'Licitaciones',
                        count: tenders.length,
                      },
                      {
                        id: 'marketstudies',
                        label: 'Estudios de Mercado',
                        count: marketStudies.length,
                      },
                      {
                        id: 'todos',
                        label: 'Todos',
                        count: allRecords.length,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                        activeTab === tab.id
                          ? 'bg-white text-blue-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                          activeTab === tab.id
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-slate-200/70 text-slate-600'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  ))}
                </div>

                {allDateAlerts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setOnlyAlertsFilter((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      onlyAlertsFilter
                        ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                        : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>Solo con alertas</span>
                  </button>
                )}
              </div>

              {/* Buscador */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por folio, número de procedimiento, institución o razón social..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 rounded-xl border border-slate-200 text-sm focus:bg-white focus:border-blue-600 outline-none transition-all"
                />
              </div>
            </div>

            {isLoading ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-slate-400">
                Cargando licitaciones y estudios de mercado...
              </div>
            ) : (
              <ProyectosTableView
                projects={filteredRecords}
                selectedProjectId={isPreviewOpen ? previewProjectId : null}
                onSelectProject={handleOpenPreview}
                onOpenExpedienteModal={(prj) =>
                  openExpedienteModal(prj, 'documentos')
                }
                onMovePhase={handleMovePhase}
              />
            )}
          </div>

          {/* Columna Derecha: Alertas de Fechas, Distribución por Etapa y Pendientes */}
          <div className="space-y-6">
            {/* Tarjeta 1: Alertas de Fechas Clave */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <h3 className="font-semibold text-sm text-slate-900">
                    Alertas de Fechas Clave
                  </h3>
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">
                  {allDateAlerts.length}
                </span>
              </div>

              {allDateAlerts.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  Sin fechas de presentación, fallo o entrega próximas en los siguientes 7 días.
                </div>
              ) : (
                <div className="space-y-2.5 mt-3 max-h-72 overflow-y-auto pr-0.5">
                  {allDateAlerts.slice(0, 8).map((alert) => {
                    const style = getAlertStyle(alert.severity);
                    return (
                      <button
                        key={`${alert.projectId}-${alert.milestone}`}
                        type="button"
                        onClick={() => {
                          const target = allRecords.find(
                            (p) => p.id === alert.projectId
                          );
                          if (target) handleOpenPreview(target);
                        }}
                        className={`w-full p-3 rounded-xl border text-left transition-all hover:shadow-xs cursor-pointer flex items-start justify-between gap-2 ${style.cardBorderClass}`}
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

            {/* Tarjeta 2: Distribución por Etapa */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="font-semibold text-sm text-slate-900">
                  Etapas •{' '}
                  {activeTab === 'marketstudies'
                    ? 'Estudios de Mercado'
                    : 'Licitaciones'}
                </h3>
                <Link
                  href={
                    activeTab === 'marketstudies'
                      ? '/licitaciones/estudios-mercado'
                      : '/licitaciones/proyectos'
                  }
                  className="text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  Ver Kanban
                </Link>
              </div>

              <div className="space-y-3 mt-3">
                {stageDistribution.map((stage) => (
                  <div key={stage.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-medium text-slate-700">
                        <span
                          className={`w-2 h-2 rounded-full ${stage.dotClass}`}
                        />
                        {stage.label}
                      </span>
                      <span className="font-bold text-slate-900">
                        {stage.count}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${stage.dotClass}`}
                        style={{ width: `${stage.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Tarjeta 3: Agenda de Pendientes */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-500" />
                  <h3 className="font-semibold text-sm text-slate-900">
                    Agenda de Pendientes
                  </h3>
                </div>
                <Link
                  href="/licitaciones/tableros"
                  className="text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  Ver todos
                </Link>
              </div>

              {pendings.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  Sin pendientes registrados.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 mt-2">
                  {pendings.slice(0, 5).map((pen) => (
                    <div key={pen.id} className="py-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-800 leading-snug">
                          {pen.subject}
                        </p>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-bold shrink-0">
                          {pen.priority}
                        </span>
                      </div>
                      {pen.description && (
                        <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                          {pen.description}
                        </p>
                      )}
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-1.5">
                        <Calendar className="w-3 h-3" />
                        <span>Límite: {pen.date_from || 'Sin fecha'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Vista Previa a media pantalla */}
        <ProjectPreviewPanel
          project={previewProject}
          isOpen={isPreviewOpen}
          refreshSignal={previewRefreshSignal}
          disableEscapeClose={Boolean(selectedExpediente)}
          currentIndex={previewIndex >= 0 ? previewIndex : undefined}
          totalProjects={filteredRecords.length}
          onPrevProject={handlePrevProject}
          onNextProject={handleNextProject}
          onClose={() => setIsPreviewOpen(false)}
          onMovePhase={handleMovePhase}
          onOpenExpedienteModal={(prj, tab) =>
            openExpedienteModal(prj, tab || 'documentos')
          }
        />

        {/* Modal de Creación (Licitación o Estudio de Mercado) */}
        <ModalNuevaLicitacion
          isOpen={createModalSource !== null}
          onClose={() => setCreateModalSource(null)}
          onSubmit={handleCreateRecord}
          modalTitle={
            createModalSource === 'market_study'
              ? 'Crear Estudio de Mercado'
              : 'Crear Nueva Licitación'
          }
          modalSubtitle={
            createModalSource === 'market_study'
              ? 'Registrar un nuevo estudio en /marketstudies'
              : 'Registrar un nuevo proceso en /tenders'
          }
          submitLabel={
            createModalSource === 'market_study'
              ? 'Crear Estudio'
              : 'Crear Licitación'
          }
        />

        {/* Modal de Expediente IA */}
        <LicitacionDetalleModal
          licitacion={selectedExpediente}
          initialTab={expedienteModalTab}
          onClose={() => {
            setSelectedExpediente(null);
            setPreviewRefreshSignal((prev) => prev + 1);
          }}
          onPendingCreated={() => loadDashboardData(false)}
        />
      </div>
    </DashboardLayout>
  );
}
