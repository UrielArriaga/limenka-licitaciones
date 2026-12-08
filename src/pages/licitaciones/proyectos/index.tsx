import React, { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import { DashboardLayout } from '@/shared/components/DashboardLayout';
import { licitacionesService } from '@/domain/licitaciones/services/licitacionesService';
import {
  CreateLicitacionDto,
  Licitacion,
  LicitacionProject,
} from '@/domain/licitaciones/types/licitacion.types';
import {
  ExpedienteTab,
  LicitacionDetalleModal,
} from '@/domain/licitaciones/components/LicitacionDetalleModal';
import { ModalNuevaLicitacion } from '@/domain/licitaciones/components/ModalNuevaLicitacion';
import {
  PROJECT_PHASES,
  ProjectPreviewPanel,
} from '@/domain/licitaciones/components/ProjectPreviewPanel';
import { ProyectosTableView } from '@/domain/licitaciones/components/ProyectosTableView';
import {
  Building,
  Columns3,
  DollarSign,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Table2,
  User,
} from 'lucide-react';
import { toast } from '@/lib/alerts';
import { useDebounce } from '@/shared/hooks/useDebounce';

type ViewMode = 'table' | 'kanban';

export default function LicitacionesProyectosPage() {
  const [projects, setProjects] = useState<LicitacionProject[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 300);
  const [phaseFilter, setPhaseFilter] = useState<string>('todas');
  const [viewMode, setViewMode] = useState<ViewMode>('kanban');
  const [isLoading, setIsLoading] = useState(true);

  // Estado del Panel de Vista Previa (Drawer a media pantalla con fondo oscurecido)
  const [previewProjectId, setPreviewProjectId] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);
  const [previewRefreshSignal, setPreviewRefreshSignal] = useState<number>(0);

  // Estado del Modal de Expediente IA (para agregar/gestionar documentos, requisitos, etc.)
  const [selectedProjectLicitacion, setSelectedProjectLicitacion] =
    useState<Licitacion | null>(null);
  const [expedienteModalTab, setExpedienteModalTab] =
    useState<ExpedienteTab>('documentos');

  // Estado del Modal para agregar Nuevo Proyecto
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);

  const openProjectDossierModal = (
    prj: LicitacionProject,
    initialTab: ExpedienteTab = 'documentos'
  ) => {
    setExpedienteModalTab(initialTab);
    setSelectedProjectLicitacion({
      id: prj.id,
      codigo: prj.folio || `PRJ-${prj.id}`,
      titulo: prj.name,
      descripcion: `Expediente inteligente vinculado al proyecto ${prj.folio || prj.id} en fase "${prj.phaseName}".`,
      entidad: prj.prospectName || 'Entidad Convocante',
      categoria: 'Salud',
      estado: prj.phaseName === 'Adjudicada' ? 'adjudicada' : 'en_evaluacion',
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

  const fetchProjects = async () => {
    setIsLoading(true);
    try {
      const data = await licitacionesService.getProjects();
      setProjects(data);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    licitacionesService
      .getProjects()
      .then((data) => {
        if (!isMounted) return;
        setProjects(data);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleCreateProject = async (dto: CreateLicitacionDto) => {
    const creada = await licitacionesService.create(dto);
    const createdProject: LicitacionProject = {
      id: creada.id || `prj-${Date.now()}`,
      folio: creada.codigo,
      name: creada.titulo,
      prospectName: creada.entidad,
      phaseName: 'Revisión de Bases',
      amount: creada.presupuestoEstimado,
      expectedDate: creada.fechaCierre,
      assignedTo: 'Responsable Licitaciones',
    };

    setProjects((prev) => {
      const exists = prev.some((p) => p.id === createdProject.id);
      return exists ? prev : [createdProject, ...prev];
    });
    setPreviewProjectId(createdProject.id);
    setIsPreviewOpen(true);

    toast.success('Proyecto registrado', {
      description: `Se creó exitosamente el proyecto ${createdProject.folio}.`,
    });
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const searchedProjects = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.prospectName?.toLowerCase().includes(q) ||
        p.folio?.toLowerCase().includes(q) ||
        p.assignedTo?.toLowerCase().includes(q)
    );
  }, [projects, debouncedSearch]);

  const filteredProjects = useMemo(() => {
    if (viewMode === 'kanban' || phaseFilter === 'todas') {
      return searchedProjects;
    }
    return searchedProjects.filter((p) => p.phaseName === phaseFilter);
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

  const handleMovePhase = (projectId: string, currentPhase: string) => {
    const currentIndex = PROJECT_PHASES.findIndex((p) => p.id === currentPhase);
    const nextIndex = (currentIndex + 1) % PROJECT_PHASES.length;
    const nextPhase = PROJECT_PHASES[nextIndex].id;

    setProjects((prev) =>
      prev.map((item) =>
        item.id === projectId ? { ...item, phaseName: nextPhase } : item
      )
    );

    toast.info(`Proyecto movido a fase: ${nextPhase}`);
  };

  return (
    <DashboardLayout
      title="Proyectos de Licitación"
      allowedRoles={['admin', 'licitaciones', 'licitador']}
      onRefresh={fetchProjects}
      isRefreshing={isLoading}
    >
      <Head>
        <title>Proyectos de Licitación | Limenka Licitaciones</title>
      </Head>

      <div className="space-y-5">
        {/* Cabecera */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
                Limenka 360 • /oportunities/refactor
              </span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Proyectos de Licitación
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Haz clic en cualquier proyecto para abrir su vista previa a media pantalla o gestiona su Expediente IA
            </p>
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
              onClick={fetchProjects}
              disabled={isLoading}
              title="Actualizar proyectos"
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
              <span>Nuevo Proyecto</span>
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
                placeholder="Buscar proyecto por folio (LIC-...), nombre, cliente o responsable..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 rounded-xl border border-slate-200 text-sm focus:bg-white focus:border-blue-600 outline-none transition-all"
              />
            </div>
            <span className="text-xs text-slate-500 font-medium whitespace-nowrap">
              <strong>{filteredProjects.length}</strong> proyectos en seguimiento
            </span>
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
              {PROJECT_PHASES.map((phase) => {
                const count = searchedProjects.filter(
                  (p) => p.phaseName === phase.id
                ).length;
                const isActive = phaseFilter === phase.id;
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

        {/* Contenido Principal a ancho completo: Tabla o Tablero Kanban */}
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400">
            Cargando proyectos desde el servidor...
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {PROJECT_PHASES.map((phase) => {
              const columnProjects = filteredProjects.filter(
                (p) => p.phaseName === phase.id
              );

              return (
                <div
                  key={phase.id}
                  className="bg-slate-100/70 p-4 rounded-2xl border border-slate-200/80 flex flex-col min-h-[500px]"
                >
                  {/* Encabezado de Columna */}
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${phase.dotClass}`} />
                      <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-800">
                        {phase.label}
                      </h3>
                    </div>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700">
                      {columnProjects.length}
                    </span>
                  </div>

                  {/* Tarjetas del Kanban */}
                  <div className="flex-1 space-y-3 overflow-y-auto">
                    {columnProjects.map((prj) => {
                      const isSelected =
                        isPreviewOpen && previewProjectId === prj.id;
                      return (
                        <div
                          key={prj.id}
                          onClick={() => handleSelectProjectForPreview(prj)}
                          className={`bg-white p-4 rounded-xl border transition-all cursor-pointer group ${
                            isSelected
                              ? 'border-blue-500 ring-2 ring-blue-100 shadow-sm'
                              : 'border-slate-200/90 shadow-xs hover:shadow-md hover:border-blue-300'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                                {prj.folio}
                              </span>
                              {isSelected && (
                                <Eye className="w-3.5 h-3.5 text-blue-600" />
                              )}
                            </div>
                            <span className="text-[11px] text-slate-400">
                              {prj.expectedDate}
                            </span>
                          </div>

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
                              <span className="truncate">{prj.prospectName}</span>
                            </div>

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
                        Sin proyectos en esta etapa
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

        {/* Modal para Crear Nuevo Proyecto */}
        <ModalNuevaLicitacion
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSubmit={handleCreateProject}
        />

        {/* Modal de Expediente IA (para agregar pliegos, extracciones, requisitos, RAG y auditoría) */}
        <LicitacionDetalleModal
          licitacion={selectedProjectLicitacion}
          initialTab={expedienteModalTab}
          onClose={handleCloseExpedienteModal}
        />
      </div>
    </DashboardLayout>
  );
}
