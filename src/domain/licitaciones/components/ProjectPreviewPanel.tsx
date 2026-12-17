import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Cpu,
  DollarSign,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  History,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Package,
  Paperclip,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  StickyNote,
  Upload,
  User,
  X,
} from 'lucide-react';
import { buildSpaceFileUrl } from '@/config/constants';
import { notifyApiError, toast } from '@/lib/alerts';
import {
  CatalogOptionItem,
  ExtractionCategory,
  LicitacionProject,
  OportunityDocumentItem,
  OportunityProductItem,
  ProspectTrackingItem,
} from '../types/licitacion.types';
import { licitacionesService } from '../services/licitacionesService';
import { useExpedienteInteligente } from '../hooks/useExpedienteInteligente';
import { StatusBadge } from './StatusBadge';
import { ExpedienteTab } from './LicitacionDetalleModal';
import { PurchaseRequestsSection } from './PurchaseRequestsSection';
import {
  evaluateSingleDate,
  getAlertStyle,
  getUrgentProjectAlerts,
} from '../utils/dateAlerts';

export interface ProjectPhaseOption {
  id: string;
  label: string;
  dotClass: string;
  badgeClass: string;
}

export const PROJECT_PHASES: ProjectPhaseOption[] = [
  {
    id: 'nuevo',
    label: 'Nuevo',
    dotClass: 'bg-purple-500',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  {
    id: 'en_proceso',
    label: 'En Proceso',
    dotClass: 'bg-blue-500',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    id: 'presentada',
    label: 'Presentada',
    dotClass: 'bg-indigo-500',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    id: 'ganada',
    label: 'Ganada',
    dotClass: 'bg-emerald-500',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    id: 'perdida',
    label: 'Perdida',
    dotClass: 'bg-amber-500',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    id: 'cancelada',
    label: 'Cancelada',
    dotClass: 'bg-rose-500',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
];

export const MARKET_STUDY_PHASES: ProjectPhaseOption[] = [
  {
    id: 'Nuevo',
    label: 'Nuevo',
    dotClass: 'bg-purple-500',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  {
    id: 'Solicitud',
    label: 'Solicitud',
    dotClass: 'bg-sky-500',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    id: 'Cotización',
    label: 'Cotización',
    dotClass: 'bg-violet-500',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  {
    id: 'Análisis',
    label: 'Análisis',
    dotClass: 'bg-amber-500',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    id: 'Entregado',
    label: 'Entregado',
    dotClass: 'bg-emerald-500',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
];

const EXTRA_PHASE_STYLES = [
  { dotClass: 'bg-cyan-500', badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  { dotClass: 'bg-purple-500', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
  { dotClass: 'bg-rose-500', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
  { dotClass: 'bg-teal-500', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200' },
];

export function normalizePhaseKey(phaseName?: string): string {
  const clean = (phaseName || '').trim().toLowerCase();
  if (clean === 'nueva') return 'nuevo';
  return clean;
}

export function getPhaseMeta(phaseName?: string): ProjectPhaseOption {
  const targetKey = normalizePhaseKey(phaseName);
  const allKnown = [...PROJECT_PHASES, ...MARKET_STUDY_PHASES];
  const found = allKnown.find((p) => normalizePhaseKey(p.id) === targetKey);
  if (found) return found;

  if (phaseName?.trim()) {
    let hash = 0;
    for (let i = 0; i < phaseName.length; i += 1) {
      hash = (hash + phaseName.charCodeAt(i)) % EXTRA_PHASE_STYLES.length;
    }
    const style = EXTRA_PHASE_STYLES[hash];
    return {
      id: phaseName.trim(),
      label: phaseName.trim(),
      dotClass: style.dotClass,
      badgeClass: style.badgeClass,
    };
  }

  return {
    id: 'Sin fase',
    label: 'Sin fase',
    dotClass: 'bg-slate-400',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  };
}

const EXTRACTION_CATEGORY_LABELS: Record<
  ExtractionCategory,
  { label: string; badgeClass: string }
> = {
  identificacion: {
    label: 'Identificación',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  calendario: {
    label: 'Calendario',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  economico: {
    label: 'Económico',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  riesgos: {
    label: 'Riesgos',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  otros: {
    label: 'Otros',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

function formatPreviewValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return 'No especificado';
  if (Array.isArray(val)) {
    if (val.length === 0) return 'Sin registros';
    return val
      .map((item) =>
        typeof item === 'object' && item !== null ? JSON.stringify(item) : String(item)
      )
      .join(', ');
  }
  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>).filter(
      ([k, v]) => k !== 'source_page' && v !== null && v !== undefined && v !== ''
    );
    if (entries.length === 0) return 'No especificado';
    return entries
      .slice(0, 4)
      .map(
        ([k, v]) =>
          `${k.replace(/_/g, ' ')}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`
      )
      .join(' • ');
  }
  return String(val);
}

function isImageUrl(url: string): boolean {
  return /\.(png|jpe?g|gif|webp|bmp|svg)(\?.*)?$/i.test(url);
}

function formatFileSize(bytes?: number): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(2)} MB`;
}

function formatSlugLabel(raw: string): string {
  return raw
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatDateTime(rawDate?: string): string {
  if (!rawDate) return 'Sin fecha';
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return rawDate;
  return parsed.toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

type PreviewSection =
  | 'resumen'
  | 'cotizacion'
  | 'productos'
  | 'docsOportunidad'
  | 'seguimientos'
  | 'compras'
  | 'expediente';

type ExpedienteSubSection = 'documentos' | 'extracciones' | 'requisitos';

interface ProjectPreviewPanelProps {
  project: LicitacionProject | null;
  isOpen: boolean;
  refreshSignal?: number;
  disableEscapeClose?: boolean;
  currentIndex?: number;
  totalProjects?: number;
  onPrevProject?: () => void;
  onNextProject?: () => void;
  onClose: () => void;
  onMovePhase: (projectId: string, currentPhase: string) => void;
  onOpenExpedienteModal: (
    project: LicitacionProject,
    initialTab?: ExpedienteTab
  ) => void;
}

export const ProjectPreviewPanel: React.FC<ProjectPreviewPanelProps> = ({
  project,
  isOpen,
  refreshSignal = 0,
  disableEscapeClose = false,
  currentIndex,
  totalProjects,
  onPrevProject,
  onNextProject,
  onClose,
  onMovePhase,
  onOpenExpedienteModal,
}) => {
  const [activeSection, setActiveSection] = useState<PreviewSection>('resumen');

  useEffect(() => {
    if (!isOpen || !project || disableEscapeClose) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, project, disableEscapeClose, onClose]);

  if (!isOpen || !project) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-40 bg-slate-900/55 backdrop-blur-xs flex justify-end animate-fadeIn"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full md:w-[68vw] lg:w-[54vw] xl:w-[50vw] max-w-4xl h-full bg-white shadow-2xl border-l border-slate-200 flex flex-col animate-slideLeft"
      >
        <ProjectPreviewContent
          key={project.id}
          project={project}
          activeSection={activeSection}
          onChangeSection={setActiveSection}
          refreshSignal={refreshSignal}
          currentIndex={currentIndex}
          totalProjects={totalProjects}
          onPrevProject={onPrevProject}
          onNextProject={onNextProject}
          onClose={onClose}
          onMovePhase={onMovePhase}
          onOpenExpedienteModal={onOpenExpedienteModal}
        />
      </div>
    </div>
  );
};

interface ProjectPreviewContentProps {
  project: LicitacionProject;
  activeSection: PreviewSection;
  onChangeSection: (section: PreviewSection) => void;
  refreshSignal: number;
  currentIndex?: number;
  totalProjects?: number;
  onPrevProject?: () => void;
  onNextProject?: () => void;
  onClose: () => void;
  onMovePhase: (projectId: string, currentPhase: string) => void;
  onOpenExpedienteModal: (
    project: LicitacionProject,
    initialTab?: ExpedienteTab
  ) => void;
}

const ProjectPreviewContent: React.FC<ProjectPreviewContentProps> = ({
  project,
  activeSection,
  onChangeSection,
  refreshSignal,
  currentIndex,
  totalProjects,
  onPrevProject,
  onNextProject,
  onClose,
  onMovePhase,
  onOpenExpedienteModal,
}) => {
  // Subpestaña interna de la pestaña unificada "Expediente"
  const [expedienteSubSection, setExpedienteSubSection] =
    useState<ExpedienteSubSection>('documentos');

  const openExpedienteSubSection = (sub: ExpedienteSubSection) => {
    setExpedienteSubSection(sub);
    onChangeSection('expediente');
  };

  const linkedOportunityId = project.oportunityId || '';

  // Estado para productos cotizados (productsoportunities) con paginación
  const [oportunityProducts, setOportunityProducts] = useState<
    OportunityProductItem[]
  >([]);
  const [productsTotal, setProductsTotal] = useState<number>(0);
  const [productsPage, setProductsPage] = useState<number>(1);
  const [productsLimit, setProductsLimit] = useState<number>(10);
  const [isLoadingProducts, setIsLoadingProducts] = useState<boolean>(
    Boolean(linkedOportunityId)
  );
  const [productsReloadTick, setProductsReloadTick] = useState<number>(0);

  // Estado para documentos de la oportunidad (/documents?where={"oportunityId":...})
  const [oportunityDocs, setOportunityDocs] = useState<OportunityDocumentItem[]>(
    []
  );
  const [oportunityDocsTotal, setOportunityDocsTotal] = useState<number>(0);
  const [oportunityDocsPage, setOportunityDocsPage] = useState<number>(1);
  const [oportunityDocsLimit, setOportunityDocsLimit] = useState<number>(10);
  const [isLoadingOportunityDocs, setIsLoadingOportunityDocs] =
    useState<boolean>(Boolean(linkedOportunityId));
  const [oportunityDocsReloadTick, setOportunityDocsReloadTick] =
    useState<number>(0);
  const [previewingDocId, setPreviewingDocId] = useState<string | null>(null);

  // Estado para seguimientos de la oportunidad (/trackings?where={"oportunityId":...})
  const [trackings, setTrackings] = useState<ProspectTrackingItem[]>([]);
  const [trackingsTotal, setTrackingsTotal] = useState<number>(0);
  const [trackingsPage, setTrackingsPage] = useState<number>(1);
  const [trackingsLimit, setTrackingsLimit] = useState<number>(5);
  const [isLoadingTrackings, setIsLoadingTrackings] = useState<boolean>(
    Boolean(linkedOportunityId)
  );
  const [trackingsReloadTick, setTrackingsReloadTick] = useState<number>(0);

  // Estado para formulario de agregar Documento de Oportunidad (arrastrar -> nombre y tipo)
  const docFileInputRef = useRef<HTMLInputElement | null>(null);
  const [showAddDocForm, setShowAddDocForm] = useState<boolean>(false);
  const [isDraggingDoc, setIsDraggingDoc] = useState<boolean>(false);
  const [docName, setDocName] = useState<string>('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docFileTypeId, setDocFileTypeId] = useState<string>('');
  const [fileTypesCatalog, setFileTypesCatalog] = useState<CatalogOptionItem[]>(
    []
  );
  const [isSubmittingDoc, setIsSubmittingDoc] = useState<boolean>(false);

  // Estado para formulario de agregar Seguimiento
  const [showAddTrackingForm, setShowAddTrackingForm] = useState<boolean>(false);
  const [trackingActionId, setTrackingActionId] = useState<string>('');
  const [trackingReason, setTrackingReason] = useState<string>('');
  const [trackingObservations, setTrackingObservations] = useState<string>('');
  const [actionsCatalog, setActionsCatalog] = useState<CatalogOptionItem[]>([]);
  const [isSubmittingTracking, setIsSubmittingTracking] =
    useState<boolean>(false);

  const {
    dossier,
    documents,
    activeJob,
    extractions,
    requirements,
    questions,
    auditLogs,
    isLoading,
    refreshAnalysis,
  } = useExpedienteInteligente({
    projectId: linkedOportunityId || project.id,
    initialTitle: project.name,
    initialTenderCode: project.folio,
    initialIssuingEntity: project.prospectName,
  });

  // Cargar productos vinculados a la oportunidad (paginados)
  useEffect(() => {
    if (!linkedOportunityId) return;
    let isMounted = true;
    licitacionesService
      .getProductsByOportunityId({
        oportunityId: linkedOportunityId,
        page: productsPage,
        limit: productsLimit,
      })
      .then((res) => {
        if (!isMounted) return;
        setOportunityProducts(res.results);
        setProductsTotal(res.total);
      })
      .catch(() => {
        if (!isMounted) return;
        setOportunityProducts([]);
        setProductsTotal(0);
      })
      .finally(() => {
        if (isMounted) setIsLoadingProducts(false);
      });

    return () => {
      isMounted = false;
    };
  }, [linkedOportunityId, productsPage, productsLimit, productsReloadTick]);

  // Cargar documentos vinculados a la oportunidad (/documents?where={"oportunityId":...})
  useEffect(() => {
    if (!linkedOportunityId) return;
    let isMounted = true;
    licitacionesService
      .getDocumentsByOportunityId({
        oportunityId: linkedOportunityId,
        page: oportunityDocsPage,
        limit: oportunityDocsLimit,
      })
      .then((res) => {
        if (!isMounted) return;
        setOportunityDocs(res.results);
        setOportunityDocsTotal(res.total);
      })
      .catch(() => {
        if (!isMounted) return;
        setOportunityDocs([]);
        setOportunityDocsTotal(0);
      })
      .finally(() => {
        if (isMounted) setIsLoadingOportunityDocs(false);
      });

    return () => {
      isMounted = false;
    };
  }, [
    linkedOportunityId,
    oportunityDocsPage,
    oportunityDocsLimit,
    oportunityDocsReloadTick,
  ]);

  // Cargar seguimientos de la oportunidad (/trackings?where={"oportunityId":...})
  useEffect(() => {
    if (!linkedOportunityId) return;
    let isMounted = true;
    licitacionesService
      .getTrackingsByOportunityId({
        oportunityId: linkedOportunityId,
        prospectId: project.prospectId,
        page: trackingsPage,
        limit: trackingsLimit,
      })
      .then((res) => {
        if (!isMounted) return;
        setTrackings(res.results);
        setTrackingsTotal(res.total);
      })
      .catch(() => {
        if (!isMounted) return;
        setTrackings([]);
        setTrackingsTotal(0);
      })
      .finally(() => {
        if (isMounted) setIsLoadingTrackings(false);
      });

    return () => {
      isMounted = false;
    };
  }, [
    linkedOportunityId,
    project.prospectId,
    trackingsPage,
    trackingsLimit,
    trackingsReloadTick,
  ]);

  // Refrescar la vista previa automáticamente al cerrar el modal de Expediente IA
  useEffect(() => {
    if (refreshSignal > 0) {
      refreshAnalysis();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal]);

  const handleChangeProductsPage = (nextPage: number) => {
    setIsLoadingProducts(true);
    setProductsPage(nextPage);
  };

  const handleChangeProductsLimit = (nextLimit: number) => {
    setIsLoadingProducts(true);
    setProductsLimit(nextLimit);
    setProductsPage(1);
  };

  const handleChangeOportunityDocsPage = (nextPage: number) => {
    setIsLoadingOportunityDocs(true);
    setOportunityDocsPage(nextPage);
    setPreviewingDocId(null);
  };

  const handleChangeOportunityDocsLimit = (nextLimit: number) => {
    setIsLoadingOportunityDocs(true);
    setOportunityDocsLimit(nextLimit);
    setOportunityDocsPage(1);
    setPreviewingDocId(null);
  };

  const handleChangeTrackingsPage = (nextPage: number) => {
    setIsLoadingTrackings(true);
    setTrackingsPage(nextPage);
  };

  const handleChangeTrackingsLimit = (nextLimit: number) => {
    setIsLoadingTrackings(true);
    setTrackingsLimit(nextLimit);
    setTrackingsPage(1);
  };

  const handleRefreshAll = () => {
    refreshAnalysis();
    if (linkedOportunityId) {
      setIsLoadingProducts(true);
      setProductsReloadTick((prev) => prev + 1);
      setIsLoadingOportunityDocs(true);
      setOportunityDocsReloadTick((prev) => prev + 1);
      setIsLoadingTrackings(true);
      setTrackingsReloadTick((prev) => prev + 1);
    }
  };

  const resetDocForm = () => {
    setDocName('');
    setDocFile(null);
    setDocFileTypeId('');
    setIsDraggingDoc(false);
    if (docFileInputRef.current) {
      docFileInputRef.current.value = '';
    }
  };

  const handleToggleAddDocForm = async () => {
    const nextOpen = !showAddDocForm;
    setShowAddDocForm(nextOpen);
    if (!nextOpen) {
      resetDocForm();
      return;
    }
    if (fileTypesCatalog.length === 0) {
      const types = await licitacionesService.getFileTypes();
      setFileTypesCatalog(types);
    }
  };

  const applySelectedDocFile = (file: File | null) => {
    setDocFile(file);
    if (file) {
      setDocName(file.name);
    }
  };

  const handleDocFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    applySelectedDocFile(file);
  };

  const handleDocDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingDoc) setIsDraggingDoc(true);
  };

  const handleDocDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingDoc(false);
  };

  const handleDocDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingDoc(false);
    const droppedFile = e.dataTransfer.files?.[0] || null;
    if (droppedFile) {
      applySelectedDocFile(droppedFile);
    }
  };

  const handleSubmitNewDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkedOportunityId) {
      toast.error('Este registro no tiene una oportunidad vinculada');
      return;
    }
    if (!docFile) {
      toast.error('Arrastra o selecciona un archivo primero');
      return;
    }
    if (!docName.trim()) {
      toast.error('Ingresa un nombre para el documento');
      return;
    }

    setIsSubmittingDoc(true);
    try {
      const uploadResult = await licitacionesService.uploadOportunityFile({
        file: docFile,
        name: docName.trim(),
        oportunityId: linkedOportunityId,
        prospectId: project.prospectId || undefined,
        filestypesId: docFileTypeId || undefined,
        ejecutiveId: project.ejecutiveId || undefined,
        company: project.companyId || undefined,
      });

      if (!uploadResult.documentCreated) {
        await licitacionesService.createOportunityDocument({
          oportunityId: linkedOportunityId,
          prospectId: project.prospectId || undefined,
          name: docName.trim(),
          url: uploadResult.url,
          filestypesId: docFileTypeId || undefined,
        });
      }

      toast.success('Documento agregado correctamente');
      resetDocForm();
      setShowAddDocForm(false);
      setIsLoadingOportunityDocs(true);
      setOportunityDocsPage(1);
      setOportunityDocsReloadTick((prev) => prev + 1);
    } catch (err: unknown) {
      notifyApiError(err, 'guardar el documento');
    } finally {
      setIsSubmittingDoc(false);
    }
  };

  const handleToggleAddTrackingForm = async () => {
    const nextOpen = !showAddTrackingForm;
    setShowAddTrackingForm(nextOpen);
    if (nextOpen && actionsCatalog.length === 0) {
      const actions = await licitacionesService.getTrackingActions();
      setActionsCatalog(actions);
    }
  };

  const handleSubmitNewTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project.prospectId) {
      toast.error('Esta oportunidad no tiene un prospecto vinculado');
      return;
    }
    if (!trackingReason.trim() && !trackingObservations.trim()) {
      toast.error('Ingresa un motivo u observaciones para el seguimiento');
      return;
    }

    setIsSubmittingTracking(true);
    try {
      const selectedActionName =
        actionsCatalog.find((a) => a.id === trackingActionId)?.name ||
        'Seguimiento';

      await licitacionesService.createTracking({
        prospectId: project.prospectId,
        oportunityId: linkedOportunityId,
        actionId: trackingActionId || undefined,
        companyId: project.companyId || undefined,
        createdbyId: project.ejecutiveId || undefined,
        phaseId: project.phaseId || undefined,
        reason: trackingReason.trim() || selectedActionName,
        observations: trackingObservations.trim(),
      });

      toast.success('Seguimiento registrado correctamente');
      setTrackingActionId('');
      setTrackingReason('');
      setTrackingObservations('');
      setShowAddTrackingForm(false);
      setIsLoadingTrackings(true);
      setTrackingsPage(1);
      setTrackingsReloadTick((prev) => prev + 1);
    } catch (err: unknown) {
      notifyApiError(err, 'registrar el seguimiento');
    } finally {
      setIsSubmittingTracking(false);
    }
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 2,
    }).format(val);

  const formatCurrencyRounded = (val: number) =>
    new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(val);

  const resolvedQuoteUrl = buildSpaceFileUrl(project.quoteurl);
  const projectUrgentAlerts = getUrgentProjectAlerts(project);
  const resolvedBasesUrl = project.basesUrl
    ? /^https?:\/\//i.test(project.basesUrl)
      ? project.basesUrl
      : buildSpaceFileUrl(project.basesUrl)
    : null;
  const hasTenderDetails = Boolean(
    project.number ||
      project.numberType ||
      project.character ||
      project.institution ||
      project.businessName ||
      resolvedBasesUrl ||
      project.presentationDate ||
      project.failDate ||
      project.deliveryDate ||
      project.warranty ||
      project.notes ||
      (project.requiredDocuments && project.requiredDocuments.length > 0) ||
      typeof project.requiresDocs === 'boolean' ||
      typeof project.wantsDatasheets === 'boolean' ||
      typeof project.wantsDatasheetsLink === 'boolean' ||
      typeof project.wantsReferences === 'boolean'
  );
  const progressPhases =
    project.sourceType === 'market_study'
      ? MARKET_STUDY_PHASES
      : PROJECT_PHASES;
  const phaseMeta = getPhaseMeta(project.phaseName);
  const currentPhaseIndex = progressPhases.findIndex(
    (p) => normalizePhaseKey(p.id) === normalizePhaseKey(project.phaseName)
  );
  const confirmedExtractionsCount = extractions.filter(
    (e) => e.status === 'confirmado'
  ).length;
  const compliedRequirementsCount = requirements.filter(
    (r) => r.status === 'cumple'
  ).length;
  const riskRequirementsCount = requirements.filter(
    (r) => r.status === 'riesgo' || r.status === 'no_cumple'
  ).length;
  const compliancePercent =
    requirements.length > 0
      ? Math.round((compliedRequirementsCount / requirements.length) * 100)
      : 0;

  const totalProductsPages = Math.max(1, Math.ceil(productsTotal / productsLimit));
  const productsStartItem =
    productsTotal === 0 ? 0 : (productsPage - 1) * productsLimit + 1;
  const productsEndItem = Math.min(productsPage * productsLimit, productsTotal);
  const pageProductsSubtotal = oportunityProducts.reduce(
    (acc, item) => acc + item.total,
    0
  );

  const totalOportunityDocsPages = Math.max(
    1,
    Math.ceil(oportunityDocsTotal / oportunityDocsLimit)
  );
  const oportunityDocsStartItem =
    oportunityDocsTotal === 0
      ? 0
      : (oportunityDocsPage - 1) * oportunityDocsLimit + 1;
  const oportunityDocsEndItem = Math.min(
    oportunityDocsPage * oportunityDocsLimit,
    oportunityDocsTotal
  );

  const totalTrackingsPages = Math.max(
    1,
    Math.ceil(trackingsTotal / trackingsLimit)
  );
  const trackingsStartItem =
    trackingsTotal === 0 ? 0 : (trackingsPage - 1) * trackingsLimit + 1;
  const trackingsEndItem = Math.min(
    trackingsPage * trackingsLimit,
    trackingsTotal
  );

  const hasNavigation =
    typeof currentIndex === 'number' &&
    typeof totalProjects === 'number' &&
    totalProjects > 1;

  return (
    <>
      {/* Barra superior de navegación y título */}
      <div className="px-6 py-4 bg-slate-50/90 border-b border-slate-200/80 shrink-0 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <Eye className="w-3.5 h-3.5 text-blue-600" />
                Vista Previa
              </span>
              <span className="text-slate-300">•</span>
              <span className="inline-flex items-center font-mono text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200/70 px-2.5 py-0.5 rounded-md">
                {project.folio || `PRJ-${project.id.slice(0, 6)}`}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${phaseMeta.badgeClass}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${phaseMeta.dotClass}`} />
                {phaseMeta.label}
              </span>
              {dossier && <StatusBadge estado={dossier.status} />}
              {project.character && (
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 capitalize">
                  {project.character}
                </span>
              )}
              {project.numberType && (
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 capitalize">
                  {project.numberType}
                </span>
              )}
              {resolvedBasesUrl && (
                <a
                  href={resolvedBasesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 transition-colors"
                  title="Abrir URL de bases"
                >
                  <FileText className="w-3 h-3" />
                  <span>Bases</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              )}
              {resolvedQuoteUrl && (
                <a
                  href={resolvedQuoteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                  title="Abrir cotización en nueva pestaña"
                >
                  <FileSpreadsheet className="w-3 h-3" />
                  <span>Ver Cotización</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
              {project.name}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Navegación rápida entre proyectos */}
            {hasNavigation && (
              <div className="inline-flex items-center gap-1 mr-1 bg-white border border-slate-200 rounded-xl px-1.5 py-1">
                <button
                  type="button"
                  onClick={onPrevProject}
                  disabled={!onPrevProject}
                  title="Proyecto anterior"
                  className="p-1 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-[11px] font-semibold text-slate-500 px-1 tabular-nums">
                  {currentIndex + 1} / {totalProjects}
                </span>
                <button
                  type="button"
                  onClick={onNextProject}
                  disabled={!onNextProject}
                  title="Siguiente proyecto"
                  className="p-1 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleRefreshAll}
              disabled={
                isLoading ||
                isLoadingProducts ||
                isLoadingOportunityDocs ||
                isLoadingTrackings
              }
              title="Actualizar vista previa"
              className="p-2 text-slate-500 hover:text-blue-600 hover:bg-white rounded-xl border border-transparent hover:border-slate-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-4 h-4 ${
                  isLoading ||
                  isLoadingProducts ||
                  isLoadingOportunityDocs ||
                  isLoadingTrackings
                    ? 'animate-spin'
                    : ''
                }`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Cerrar vista previa (Esc)"
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-white rounded-xl border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Resumen ejecutivo en 4 columnas */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-slate-200/80 px-3.5 py-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <Building className="w-3 h-3" />
              Entidad / Cliente
            </span>
            <p
              className="text-xs font-semibold text-slate-800 truncate mt-1"
              title={project.prospectName}
            >
              {project.prospectName || 'Entidad Pública'}
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200/80 px-3.5 py-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <DollarSign className="w-3 h-3 text-emerald-600" />
              Presupuesto
            </span>
            <p className="text-sm font-bold text-slate-900 mt-0.5">
              {formatCurrencyRounded(project.amount)}
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200/80 px-3.5 py-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-amber-500" />
              Fecha Estimada
            </span>
            <p className="text-xs font-semibold text-slate-800 mt-1">
              {project.expectedDate || 'Sin fecha'}
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200/80 px-3.5 py-2.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <User className="w-3 h-3 text-indigo-500" />
              Responsable
            </span>
            <p
              className="text-xs font-semibold text-slate-800 truncate mt-1"
              title={project.assignedTo}
            >
              {project.assignedTo || 'Responsable Licitaciones'}
            </p>
          </div>
        </div>
      </div>

      {/* Pestañas de la Vista Previa */}
      <div className="px-6 bg-white border-b border-slate-200/80 flex items-center gap-1 overflow-x-auto shrink-0">
        {(
          [
            { id: 'resumen', label: 'Resumen', icon: Eye, count: null },
            {
              id: 'cotizacion',
              label: 'Cotización',
              icon: FileSpreadsheet,
              count: resolvedQuoteUrl ? 1 : 0,
            },
            {
              id: 'productos',
              label: 'Productos',
              icon: Package,
              count: productsTotal,
            },
            {
              id: 'docsOportunidad',
              label: 'Documentos',
              icon: Paperclip,
              count: oportunityDocsTotal,
            },
            {
              id: 'seguimientos',
              label: 'Seguimientos',
              icon: Clock,
              count: trackingsTotal,
            },
            ...(project.sourceType !== 'market_study'
              ? [
                  {
                    id: 'compras' as const,
                    label: 'Compras',
                    icon: ShoppingCart,
                    count: null,
                  },
                ]
              : []),
            {
              id: 'expediente',
              label: 'Expediente',
              icon: Sparkles,
              count:
                documents.length + extractions.length + requirements.length,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeSection(tab.id)}
              className={`flex items-center gap-1.5 px-2.5 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Contenido deslizable de la Vista Previa */}
      <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-slate-50/40">
        {/* Indicador de Pipeline IA en curso */}
        {activeJob && (
          <div className="p-4 rounded-2xl bg-indigo-950 text-white border border-indigo-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-2 font-semibold text-indigo-200">
                <Cpu className="w-4 h-4 animate-spin" />
                Procesamiento IA en curso...
              </span>
              <span className="font-mono font-bold text-indigo-100">
                {activeJob.progressPercentage}%
              </span>
            </div>
            <p className="text-xs text-indigo-200">{activeJob.currentStep}</p>
            <div className="w-full h-2 bg-indigo-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-400 to-emerald-400 transition-all duration-500"
                style={{ width: `${activeJob.progressPercentage}%` }}
              />
            </div>
          </div>
        )}

        {/* SECCIÓN: COTIZACIÓN (quoteurl) */}
        {activeSection === 'cotizacion' && (
          <div className="space-y-4">
            {resolvedQuoteUrl ? (
              <>
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">
                        Documento de Cotización
                      </p>
                      <p className="text-xs text-slate-500">
                        Archivo de cotización disponible
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={resolvedQuoteUrl}
                      download
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Descargar</span>
                    </a>
                    <a
                      href={resolvedQuoteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir en nueva pestaña</span>
                    </a>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
                  <iframe
                    src={resolvedQuoteUrl}
                    title={`Cotización ${project.folio || project.name}`}
                    className="w-full h-[540px] bg-slate-50"
                  />
                </div>
                <p className="text-[11px] text-slate-400 text-center">
                  Si el documento no se visualiza dentro del visor por políticas del servidor de archivos, utiliza el botón &ldquo;Abrir en nueva pestaña&rdquo;.
                </p>
              </>
            ) : (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2.5">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <FileSpreadsheet className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">
                  Sin cotización vinculada
                </h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Esta oportunidad no cuenta actualmente con un archivo en{' '}
                  <code className="font-mono bg-slate-100 px-1 py-0.5 rounded text-slate-700">
                    quoteurl
                  </code>
                  .
                </p>
              </div>
            )}
          </div>
        )}

        {/* SECCIÓN: PRODUCTOS COTIZADOS (productsoportunities paginados) */}
        {activeSection === 'productos' && (
          <div className="space-y-4">
            {/* Cabecera de la pestaña Productos */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Package className="w-4 h-4 text-blue-600" />
                  <span>Productos de la Oportunidad</span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {productsTotal > 0
                    ? `Mostrando ${productsStartItem}–${productsEndItem} de ${productsTotal} producto(s)`
                    : 'Detalle de partidas vinculadas en productsoportunities'}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <label className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
                  <span>Por página:</span>
                  <select
                    value={productsLimit}
                    onChange={(e) =>
                      handleChangeProductsLimit(Number(e.target.value))
                    }
                    className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 outline-none focus:border-blue-600 cursor-pointer"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                  </select>
                </label>
              </div>
            </div>

            {isLoadingProducts ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center space-y-2">
                <RefreshCw className="w-5 h-5 text-blue-600 animate-spin mx-auto" />
                <p className="text-xs text-slate-500 font-medium">
                  Cargando productos de la oportunidad...
                </p>
              </div>
            ) : oportunityProducts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-2">
                <Package className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">
                  Sin productos registrados
                </p>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  No se encontraron registros en{' '}
                  <code className="font-mono bg-slate-100 px-1 py-0.5 rounded text-slate-600">
                    productsoportunities
                  </code>{' '}
                  para esta oportunidad.
                </p>
              </div>
            ) : (
              <>
                <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-600">
                      <thead className="bg-slate-50/90 text-[10px] uppercase tracking-wider text-slate-500 font-semibold border-b border-slate-200/80">
                        <tr>
                          <th className="py-3 px-4">Código / Producto</th>
                          <th className="py-3 px-3 text-center">Cant.</th>
                          <th className="py-3 px-3 text-right">P. Unitario</th>
                          <th className="py-3 px-4 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {oportunityProducts.map((item) => (
                          <tr
                            key={item.id}
                            className="hover:bg-slate-50/70 transition-colors"
                          >
                            <td className="py-3 px-4">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                                    {item.code}
                                  </span>
                                  {item.brandName && (
                                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                      {item.brandName}
                                    </span>
                                  )}
                                  {item.deliveryTime && (
                                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-50 text-amber-700">
                                      Entrega: {item.deliveryTime}
                                    </span>
                                  )}
                                </div>
                                <p className="font-semibold text-slate-900 leading-snug">
                                  {item.name}
                                </p>
                                {(item.note || item.description) && (
                                  <p className="text-[11px] text-slate-400 line-clamp-2">
                                    {item.note || item.description}
                                  </p>
                                )}
                              </div>
                            </td>

                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-slate-100 font-bold text-slate-800">
                                {item.quantity}
                              </span>
                              {item.unit && (
                                <span className="block text-[10px] text-slate-400 mt-0.5">
                                  {item.unit}
                                </span>
                              )}
                            </td>

                            <td className="py-3 px-3 text-right whitespace-nowrap font-medium text-slate-700">
                              {formatCurrency(item.unitPrice)}
                            </td>

                            <td className="py-3 px-4 text-right whitespace-nowrap font-bold text-slate-900">
                              {formatCurrency(item.total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-slate-50/80 border-t border-slate-200/80">
                        <tr>
                          <td
                            colSpan={3}
                            className="py-2.5 px-4 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                          >
                            Subtotal de esta página
                          </td>
                          <td className="py-2.5 px-4 text-right text-xs font-bold text-emerald-700 whitespace-nowrap">
                            {formatCurrency(pageProductsSubtotal)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {/* Controles de Paginación */}
                <div className="bg-white rounded-2xl border border-slate-200/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Página{' '}
                    <strong className="text-slate-900">{productsPage}</strong> de{' '}
                    <strong className="text-slate-900">{totalProductsPages}</strong>
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleChangeProductsPage(Math.max(1, productsPage - 1))
                      }
                      disabled={productsPage <= 1 || isLoadingProducts}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Anterior</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleChangeProductsPage(
                          Math.min(totalProductsPages, productsPage + 1)
                        )
                      }
                      disabled={
                        productsPage >= totalProductsPages || isLoadingProducts
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <span>Siguiente</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* SECCIÓN: DOCUMENTOS DE LA OPORTUNIDAD (/documents?where={"oportunityId":...}) */}
        {activeSection === 'docsOportunidad' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Paperclip className="w-4 h-4 text-blue-600" />
                  <span>Documentos de la Oportunidad</span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {oportunityDocsTotal > 0
                    ? `Mostrando ${oportunityDocsStartItem}–${oportunityDocsEndItem} de ${oportunityDocsTotal} documento(s)`
                    : 'Archivos registrados en /documents para esta oportunidad'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
                  <span>Por página:</span>
                  <select
                    value={oportunityDocsLimit}
                    onChange={(e) =>
                      handleChangeOportunityDocsLimit(Number(e.target.value))
                    }
                    className="px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 outline-none focus:border-blue-600 cursor-pointer"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                  </select>
                </label>

                <button
                  type="button"
                  onClick={handleToggleAddDocForm}
                  disabled={!linkedOportunityId}
                  title={
                    !linkedOportunityId
                      ? 'Este registro no tiene oportunidad vinculada'
                      : 'Agregar documento a la oportunidad'
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {showAddDocForm ? (
                    <>
                      <X className="w-3.5 h-3.5" />
                      <span>Cancelar</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Agregar documento</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {showAddDocForm && (
              <form
                onSubmit={handleSubmitNewDocument}
                className="bg-white rounded-2xl border border-blue-200 shadow-sm p-4 space-y-4 animate-fadeIn"
              >
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-900">
                    {docFile
                      ? 'Paso 2: Completa el nombre y tipo del documento'
                      : 'Paso 1: Arrastra tu documento'}
                  </span>
                  <span className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                    {docFile ? '2 / 2' : '1 / 2'}
                  </span>
                </div>

                <input
                  ref={docFileInputRef}
                  type="file"
                  onChange={handleDocFileSelected}
                  className="hidden"
                />

                {!docFile ? (
                  <div
                    onDragOver={handleDocDragOver}
                    onDragEnter={handleDocDragOver}
                    onDragLeave={handleDocDragLeave}
                    onDrop={handleDocDrop}
                    onClick={() => docFileInputRef.current?.click()}
                    className={`rounded-2xl border-2 border-dashed p-8 text-center transition-all cursor-pointer select-none ${
                      isDraggingDoc
                        ? 'border-blue-500 bg-blue-50 ring-4 ring-blue-100'
                        : 'border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-blue-50/30'
                    }`}
                  >
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3 transition-colors ${
                        isDraggingDoc
                          ? 'bg-blue-600 text-white'
                          : 'bg-blue-50 text-blue-600'
                      }`}
                    >
                      <Upload className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-bold text-slate-800">
                      {isDraggingDoc
                        ? 'Suelta el archivo aquí'
                        : 'Arrastra y suelta tu documento aquí'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      o haz clic en esta área para seleccionarlo desde tu equipo
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3.5 animate-fadeIn">
                    {/* Archivo cargado */}
                    <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-blue-50/60 border border-blue-200/80">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p
                            className="text-xs font-bold text-slate-900 truncate"
                            title={docFile.name}
                          >
                            {docFile.name}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {formatFileSize(docFile.size) || 'Archivo listo'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={resetDocForm}
                        disabled={isSubmittingDoc}
                        className="text-xs font-semibold text-blue-700 hover:text-blue-900 px-2.5 py-1 rounded-lg hover:bg-blue-100/70 transition-colors cursor-pointer shrink-0"
                      >
                        Cambiar archivo
                      </button>
                    </div>

                    {/* Nombre y Tipo (se muestran solo después de arrastrar/seleccionar) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Nombre del documento *
                        </label>
                        <input
                          type="text"
                          required
                          autoFocus
                          placeholder="Ej. Anexo técnico firmado.pdf"
                          value={docName}
                          onChange={(e) => setDocName(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Tipo de documento *
                        </label>
                        <select
                          value={docFileTypeId}
                          onChange={(e) => setDocFileTypeId(e.target.value)}
                          required={fileTypesCatalog.length > 0}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:border-blue-600 outline-none cursor-pointer"
                        >
                          <option value="">
                            {fileTypesCatalog.length > 0
                              ? 'Seleccionar tipo...'
                              : 'Sin tipos disponibles'}
                          </option>
                          {fileTypesCatalog.map((ft) => (
                            <option key={ft.id} value={ft.id}>
                              {ft.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          resetDocForm();
                          setShowAddDocForm(false);
                        }}
                        disabled={isSubmittingDoc}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmittingDoc}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {isSubmittingDoc ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Subiendo y guardando...</span>
                          </>
                        ) : (
                          <>
                            <Upload className="w-3.5 h-3.5" />
                            <span>Guardar documento</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </form>
            )}

            {isLoadingOportunityDocs ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center space-y-2">
                <RefreshCw className="w-5 h-5 text-blue-600 animate-spin mx-auto" />
                <p className="text-xs text-slate-500 font-medium">
                  Cargando documentos de la oportunidad...
                </p>
              </div>
            ) : oportunityDocs.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-2">
                <FolderOpen className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">
                  Sin documentos adjuntos
                </p>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  No se encontraron registros en{' '}
                  <code className="font-mono bg-slate-100 px-1 py-0.5 rounded text-slate-600">
                    /documents
                  </code>{' '}
                  vinculados a esta oportunidad.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {oportunityDocs.map((doc) => {
                    const resolvedDocUrl = buildSpaceFileUrl(doc.url);
                    const isImg = resolvedDocUrl
                      ? isImageUrl(resolvedDocUrl)
                      : false;
                    const sizeLabel = formatFileSize(doc.size);
                    const isExpanded = previewingDocId === doc.id;

                    return (
                      <div
                        key={doc.id}
                        className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs"
                      >
                        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                                isImg
                                  ? 'bg-indigo-50 text-indigo-600'
                                  : 'bg-blue-50 text-blue-600'
                              }`}
                            >
                              {isImg ? (
                                <ImageIcon className="w-4 h-4" />
                              ) : (
                                <FileText className="w-4 h-4" />
                              )}
                            </div>

                            <div className="min-w-0">
                              <p
                                className="text-sm font-semibold text-slate-900 truncate"
                                title={doc.name}
                              >
                                {doc.name}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-400">
                                {doc.fileType && (
                                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold uppercase text-[10px]">
                                    {doc.fileType}
                                  </span>
                                )}
                                {doc.createdAt && (
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar className="w-3 h-3" />
                                    {doc.createdAt}
                                  </span>
                                )}
                                {sizeLabel && <span>• {sizeLabel}</span>}
                                {doc.uploadedBy && (
                                  <span>• {doc.uploadedBy}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          {resolvedDocUrl ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewingDocId((prev) =>
                                    prev === doc.id ? null : doc.id
                                  )
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                                  isExpanded
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-blue-50 hover:bg-blue-100 text-blue-700'
                                }`}
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>{isExpanded ? 'Ocultar' : 'Ver'}</span>
                              </button>
                              <a
                                href={resolvedDocUrl}
                                download={doc.name}
                                title="Descargar documento"
                                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </a>
                              <a
                                href={resolvedDocUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Abrir en nueva pestaña"
                                className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition-colors"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">
                              Sin enlace
                            </span>
                          )}
                        </div>

                        {isExpanded && resolvedDocUrl && (
                          <div className="border-t border-slate-200/80 bg-slate-50 p-3">
                            {isImg ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={resolvedDocUrl}
                                alt={doc.name}
                                className="max-h-[420px] mx-auto rounded-xl border border-slate-200 bg-white object-contain"
                              />
                            ) : (
                              <iframe
                                src={resolvedDocUrl}
                                title={doc.name}
                                className="w-full h-[440px] rounded-xl border border-slate-200 bg-white"
                              />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Controles de Paginación */}
                <div className="bg-white rounded-2xl border border-slate-200/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Página{' '}
                    <strong className="text-slate-900">
                      {oportunityDocsPage}
                    </strong>{' '}
                    de{' '}
                    <strong className="text-slate-900">
                      {totalOportunityDocsPages}
                    </strong>
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleChangeOportunityDocsPage(
                          Math.max(1, oportunityDocsPage - 1)
                        )
                      }
                      disabled={
                        oportunityDocsPage <= 1 || isLoadingOportunityDocs
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Anterior</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleChangeOportunityDocsPage(
                          Math.min(
                            totalOportunityDocsPages,
                            oportunityDocsPage + 1
                          )
                        )
                      }
                      disabled={
                        oportunityDocsPage >= totalOportunityDocsPages ||
                        isLoadingOportunityDocs
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <span>Siguiente</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* SECCIÓN: SEGUIMIENTOS DEL PROSPECTO (/trackings) */}
        {activeSection === 'seguimientos' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  <span>Historial de Seguimientos</span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {trackingsTotal > 0
                    ? `Mostrando ${trackingsStartItem}–${trackingsEndItem} de ${trackingsTotal} seguimiento(s)`
                    : 'Bitácora cronológica de seguimientos registrados en /trackings'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
                  <span>Por página:</span>
                  <select
                    value={trackingsLimit}
                    onChange={(e) =>
                      handleChangeTrackingsLimit(Number(e.target.value))
                    }
                    className="px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 outline-none focus:border-blue-600 cursor-pointer"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                  </select>
                </label>

                <button
                  type="button"
                  onClick={handleToggleAddTrackingForm}
                  disabled={!linkedOportunityId || !project.prospectId}
                  title={
                    !linkedOportunityId
                      ? 'Este registro no tiene oportunidad vinculada'
                      : !project.prospectId
                        ? 'Esta oportunidad no tiene prospecto vinculado'
                        : 'Registrar nuevo seguimiento de la oportunidad'
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {showAddTrackingForm ? (
                    <>
                      <X className="w-3.5 h-3.5" />
                      <span>Cancelar</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Agregar seguimiento</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {showAddTrackingForm && project.prospectId && (
              <form
                onSubmit={handleSubmitNewTracking}
                className="bg-white rounded-2xl border border-blue-200 shadow-sm p-4 space-y-3.5 animate-fadeIn"
              >
                <div className="pb-2 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-900">
                    Nuevo Seguimiento
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Acción
                    </label>
                    <select
                      value={trackingActionId}
                      onChange={(e) => setTrackingActionId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:border-blue-600 outline-none cursor-pointer"
                    >
                      <option value="">Seleccionar acción (opcional)</option>
                      {actionsCatalog.map((act) => (
                        <option key={act.id} value={act.id}>
                          {act.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Motivo / Asunto *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej. Llamada de seguimiento de bases"
                      value={trackingReason}
                      onChange={(e) => setTrackingReason(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Observaciones *
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Detalle del avance, acuerdos o próximos pasos..."
                    value={trackingObservations}
                    onChange={(e) => setTrackingObservations(e.target.value)}
                    className="w-full p-3 rounded-xl border border-slate-200 text-xs focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowAddTrackingForm(false)}
                    disabled={isSubmittingTracking}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingTracking}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {isSubmittingTracking ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Guardando...</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Guardar seguimiento</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {!linkedOportunityId ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
                <Clock className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">
                  Sin oportunidad vinculada
                </p>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Este registro no contiene un{' '}
                  <code className="font-mono bg-slate-100 px-1 py-0.5 rounded text-slate-600">
                    oportunityId
                  </code>{' '}
                  para consultar los seguimientos de la oportunidad.
                </p>
              </div>
            ) : isLoadingTrackings ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center space-y-2">
                <RefreshCw className="w-5 h-5 text-blue-600 animate-spin mx-auto" />
                <p className="text-xs text-slate-500 font-medium">
                  Cargando seguimientos de la oportunidad...
                </p>
              </div>
            ) : trackings.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-2">
                <Clock className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">
                  Sin seguimientos registrados
                </p>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  No se encontraron registros en{' '}
                  <code className="font-mono bg-slate-100 px-1 py-0.5 rounded text-slate-600">
                    /trackings
                  </code>{' '}
                  para esta oportunidad.
                </p>
              </div>
            ) : (
              <>
                <div className="relative pl-5 space-y-3 before:content-[''] before:absolute before:left-2 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200">
                  {trackings.map((trk) => (
                    <div
                      key={trk.id}
                      className="relative bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-2"
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-600 ring-4 ring-blue-50 absolute -left-[17px] top-5" />

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/80">
                          {trk.actionName}
                        </span>
                        <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDateTime(trk.createdAt)}
                        </span>
                      </div>

                      <p className="text-sm font-semibold text-slate-900 leading-snug">
                        {trk.reason}
                      </p>

                      {trk.observations && (
                        <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line bg-slate-50/80 rounded-xl p-3 border border-slate-100">
                          {trk.observations}
                        </p>
                      )}

                      {trk.createdByName && (
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 pt-1">
                          <User className="w-3 h-3" />
                          <span>Registrado por {trk.createdByName}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Controles de Paginación */}
                <div className="bg-white rounded-2xl border border-slate-200/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    Página{' '}
                    <strong className="text-slate-900">{trackingsPage}</strong>{' '}
                    de{' '}
                    <strong className="text-slate-900">
                      {totalTrackingsPages}
                    </strong>
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleChangeTrackingsPage(
                          Math.max(1, trackingsPage - 1)
                        )
                      }
                      disabled={trackingsPage <= 1 || isLoadingTrackings}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Anterior</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleChangeTrackingsPage(
                          Math.min(totalTrackingsPages, trackingsPage + 1)
                        )
                      }
                      disabled={
                        trackingsPage >= totalTrackingsPages ||
                        isLoadingTrackings
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <span>Siguiente</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* SECCIÓN: SOLICITUDES A COMPRAS VINCULADAS A LA LICITACIÓN */}
        {activeSection === 'compras' && (
          <PurchaseRequestsSection project={project} />
        )}

        {/* SECCIONES DE EXPEDIENTE IA (Resumen, Pliegos, Extracciones, Matriz) */}
        {activeSection !== 'cotizacion' &&
          activeSection !== 'productos' &&
          activeSection !== 'docsOportunidad' &&
          activeSection !== 'seguimientos' &&
          activeSection !== 'compras' && (
          <>
            {isLoading &&
            documents.length === 0 &&
            extractions.length === 0 &&
            requirements.length === 0 ? (
              <div className="py-16 text-center space-y-2.5">
                <RefreshCw className="w-6 h-6 text-blue-600 animate-spin mx-auto" />
                <p className="text-sm text-slate-500 font-medium">
                  Cargando vista previa del expediente...
                </p>
              </div>
            ) : (
              <>
                {/* SECCIÓN 1: RESUMEN GENERAL */}
                {activeSection === 'resumen' && (
                  <div className="space-y-5">
                    {/* Alertas de fechas próximas o vencidas para este proyecto */}
                    {projectUrgentAlerts.length > 0 && (
                      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>
                            Atención: {projectUrgentAlerts.length} fecha
                            {projectUrgentAlerts.length === 1 ? '' : 's'} clave
                            requiere
                            {projectUrgentAlerts.length === 1 ? '' : 'n'}{' '}
                            seguimiento
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {projectUrgentAlerts.map((alert) => {
                            const style = getAlertStyle(alert.severity);
                            return (
                              <span
                                key={alert.milestone}
                                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-xl border ${style.badgeClass}`}
                              >
                                <Calendar className="w-3 h-3 shrink-0" />
                                <span>
                                  {alert.milestoneLabel}: {alert.date} (
                                  {alert.relativeText})
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Tarjeta rápida de Cotización (quoteurl) */}
                    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            resolvedQuoteUrl
                              ? 'bg-emerald-50 text-emerald-600'
                              : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          <FileSpreadsheet className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900">
                            Cotización de la Oportunidad
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {resolvedQuoteUrl
                              ? 'Archivo de cotización disponible'
                              : 'No se encontró archivo de cotización vinculado'}
                          </p>
                        </div>
                      </div>

                      {resolvedQuoteUrl && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onChangeSection('cotizacion')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Previsualizar</span>
                          </button>
                          <a
                            href={resolvedQuoteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Abrir</span>
                          </a>
                        </div>
                      )}
                    </div>

                    {/* Detalles del Tender / Procedimiento */}
                    {hasTenderDetails && (
                      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Datos del Procedimiento
                          </span>
                          {resolvedBasesUrl && (
                            <a
                              href={resolvedBasesUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                            >
                              <span>Ver Bases / Convocatoria</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>

                        {/* Institución, Razón Social, Número, Tipo y Carácter */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          {project.institution && (
                            <div className="p-2.5 rounded-xl bg-slate-50/80 border border-slate-100">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                                Institución Convocante
                              </span>
                              <p className="font-semibold text-slate-900 mt-0.5">
                                {project.institution}
                              </p>
                            </div>
                          )}

                          {project.businessName && (
                            <div className="p-2.5 rounded-xl bg-slate-50/80 border border-slate-100">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                                Razón Social Participante
                              </span>
                              <p className="font-semibold text-slate-900 mt-0.5">
                                {project.businessName}
                              </p>
                            </div>
                          )}

                          {project.number && (
                            <div className="p-2.5 rounded-xl bg-slate-50/80 border border-slate-100">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                                Número de Procedimiento
                              </span>
                              <p className="font-mono font-bold text-blue-700 mt-0.5">
                                {project.number}
                              </p>
                            </div>
                          )}

                          {(project.numberType || project.character) && (
                            <div className="p-2.5 rounded-xl bg-slate-50/80 border border-slate-100">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                                Tipo y Carácter
                              </span>
                              <p className="font-semibold text-slate-900 mt-0.5 capitalize">
                                {[project.numberType, project.character]
                                  .filter(Boolean)
                                  .join(' • ')}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Fechas Clave: Presentación, Fallo y Entrega con cuenta regresiva */}
                        {(project.presentationDate ||
                          project.failDate ||
                          project.deliveryDate) && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            {(
                              [
                                {
                                  label: 'Presentación',
                                  date: project.presentationDate,
                                  baseClass: 'bg-blue-50/60 border-blue-100',
                                  labelClass: 'text-blue-600',
                                },
                                {
                                  label: 'Fallo',
                                  date: project.failDate,
                                  baseClass: 'bg-amber-50/60 border-amber-100',
                                  labelClass: 'text-amber-700',
                                },
                                {
                                  label: 'Entrega',
                                  date: project.deliveryDate,
                                  baseClass:
                                    'bg-emerald-50/60 border-emerald-100',
                                  labelClass: 'text-emerald-700',
                                },
                              ] as const
                            ).map((item) => {
                              const evalInfo = evaluateSingleDate(item.date);
                              const alertStyle = evalInfo
                                ? getAlertStyle(evalInfo.severity)
                                : null;
                              const isUrgent =
                                evalInfo && evalInfo.severity !== 'scheduled';
                              return (
                                <div
                                  key={item.label}
                                  className={`p-2.5 rounded-xl border ${
                                    isUrgent && alertStyle
                                      ? alertStyle.cardBorderClass
                                      : item.baseClass
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span
                                      className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${item.labelClass}`}
                                    >
                                      <Calendar className="w-3 h-3" />
                                      {item.label}
                                    </span>
                                    {evalInfo && alertStyle && (
                                      <span
                                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${alertStyle.badgeClass}`}
                                      >
                                        {evalInfo.relativeText}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs font-bold text-slate-900 mt-1.5">
                                    {item.date || 'Sin fecha'}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Garantía y Notas */}
                        {(project.warranty || project.notes) && (
                          <div className="grid grid-cols-1 gap-2.5">
                            {project.warranty && (
                              <div className="p-3 rounded-xl bg-emerald-50/40 border border-emerald-200/60 flex items-start gap-2.5">
                                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                <div className="text-xs">
                                  <span className="font-bold text-emerald-900 block">
                                    Garantía
                                  </span>
                                  <p className="text-slate-700 mt-0.5">
                                    {project.warranty}
                                  </p>
                                </div>
                              </div>
                            )}

                            {project.notes && (
                              <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200/70 flex items-start gap-2.5">
                                <StickyNote className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                <div className="text-xs">
                                  <span className="font-bold text-amber-900 block">
                                    Notas / Observaciones
                                  </span>
                                  <p className="text-slate-700 mt-0.5 whitespace-pre-line">
                                    {project.notes}
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Documentación solicitada e indicadores */}
                        {((project.requiredDocuments &&
                          project.requiredDocuments.length > 0) ||
                          typeof project.requiresDocs === 'boolean' ||
                          typeof project.wantsDatasheets === 'boolean' ||
                          typeof project.wantsDatasheetsLink === 'boolean' ||
                          typeof project.wantsReferences === 'boolean') && (
                          <div className="space-y-2.5 pt-2 border-t border-slate-100">
                            {project.requiredDocuments &&
                              project.requiredDocuments.length > 0 && (
                                <div>
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                                    Documentos Solicitados ({project.requiredDocuments.length})
                                  </span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {project.requiredDocuments.map((docKey) => (
                                      <span
                                        key={docKey}
                                        className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-100"
                                      >
                                        <FileText className="w-3 h-3" />
                                        {formatSlugLabel(docKey)}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {[
                                {
                                  label: 'Requiere Docs',
                                  value: project.requiresDocs,
                                },
                                {
                                  label: 'Fichas Técnicas',
                                  value: project.wantsDatasheets,
                                },
                                {
                                  label: 'Link Fichas',
                                  value: project.wantsDatasheetsLink,
                                },
                                {
                                  label: 'Referencias',
                                  value: project.wantsReferences,
                                },
                              ]
                                .filter((flag) => typeof flag.value === 'boolean')
                                .map((flag) => (
                                  <div
                                    key={flag.label}
                                    className={`px-2.5 py-2 rounded-xl border text-[11px] flex items-center justify-between gap-1.5 ${
                                      flag.value
                                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                                        : 'bg-slate-50 border-slate-200/80 text-slate-500'
                                    }`}
                                  >
                                    <span className="font-medium truncate">
                                      {flag.label}
                                    </span>
                                    <span className="font-bold shrink-0">
                                      {flag.value ? 'Sí' : 'No'}
                                    </span>
                                  </div>
                                ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Avance de Etapas */}
                    <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Progreso de Etapa del Proyecto
                        </span>
                        <span className="text-xs font-semibold text-blue-600">
                          {currentPhaseIndex >= 0
                            ? `Etapa ${currentPhaseIndex + 1} de ${progressPhases.length}`
                            : project.phaseName}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-2">
                        {progressPhases.map((phase, idx) => {
                          const isReached =
                            currentPhaseIndex >= 0 && idx <= currentPhaseIndex;
                          const isCurrent = idx === currentPhaseIndex;
                          return (
                            <div key={phase.id} className="space-y-1.5">
                              <div
                                className={`h-2 rounded-full transition-colors ${
                                  isReached ? phase.dotClass : 'bg-slate-200'
                                }`}
                              />
                              <p
                                className={`text-xs leading-tight truncate ${
                                  isCurrent
                                    ? 'font-bold text-slate-900'
                                    : 'text-slate-400'
                                }`}
                                title={phase.label}
                              >
                                {phase.label}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Indicadores rápidos */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <button
                        type="button"
                        onClick={() => onChangeSection('productos')}
                        className="bg-white hover:border-blue-300 hover:shadow-xs transition-all rounded-2xl border border-slate-200/80 p-3.5 text-left cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-slate-400 mb-1.5">
                          <span className="text-[11px] font-semibold uppercase">
                            Productos
                          </span>
                          <Package className="w-4 h-4 text-blue-600" />
                        </div>
                        <p className="text-2xl font-bold text-slate-900">
                          {isLoadingProducts ? '…' : productsTotal}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Partidas cotizadas
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => onChangeSection('docsOportunidad')}
                        className="bg-white hover:border-blue-300 hover:shadow-xs transition-all rounded-2xl border border-slate-200/80 p-3.5 text-left cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-slate-400 mb-1.5">
                          <span className="text-[11px] font-semibold uppercase">
                            Documentos
                          </span>
                          <Paperclip className="w-4 h-4 text-sky-600" />
                        </div>
                        <p className="text-2xl font-bold text-slate-900">
                          {isLoadingOportunityDocs ? '…' : oportunityDocsTotal}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Adjuntos oportunidad
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => openExpedienteSubSection('extracciones')}
                        className="bg-white hover:border-indigo-300 hover:shadow-xs transition-all rounded-2xl border border-slate-200/80 p-3.5 text-left cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-slate-400 mb-1.5">
                          <span className="text-[11px] font-semibold uppercase">
                            Hallazgos IA
                          </span>
                          <Sparkles className="w-4 h-4 text-indigo-600" />
                        </div>
                        <p className="text-2xl font-bold text-slate-900">
                          {extractions.length}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {confirmedExtractionsCount} confirmadas
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => openExpedienteSubSection('requisitos')}
                        className="bg-white hover:border-emerald-300 hover:shadow-xs transition-all rounded-2xl border border-slate-200/80 p-3.5 text-left cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-slate-400 mb-1.5">
                          <span className="text-[11px] font-semibold uppercase">
                            Cumplimiento
                          </span>
                          <ClipboardCheck className="w-4 h-4 text-emerald-600" />
                        </div>
                        <p className="text-2xl font-bold text-slate-900">
                          {compliedRequirementsCount}/{requirements.length}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {requirements.length > 0
                            ? `${compliancePercent}% cumplido`
                            : 'Sin requisitos'}
                        </p>
                      </button>
                    </div>

                    {/* Alerta de requisitos en riesgo */}
                    {riskRequirementsCount > 0 && (
                      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div className="text-xs text-amber-900 leading-relaxed">
                          <span className="font-bold">
                            {riskRequirementsCount} requisito(s) en riesgo o pendientes críticos.
                          </span>{' '}
                          Revisa la pestaña Matriz o abre el Expediente IA para gestionarlos.
                        </div>
                      </div>
                    )}

                    {/* Resumen de actividad y documentos recientes */}
                    {documents.length === 0 && extractions.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 text-center space-y-3">
                        <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                          <Upload className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-800">
                            Este proyecto aún no tiene pliegos cargados
                          </p>
                          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                            Abre el modal de Expediente IA para cargar las bases en PDF, ejecutar el análisis automático y generar la matriz de cumplimiento.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenExpedienteModal(project, 'documentos')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Subir Pliego (PDF)</span>
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-4">
                        {documents.length > 0 && (
                          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Documentos Recientes
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  openExpedienteSubSection('documentos')
                                }
                                className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                              >
                                Ver todos ({documents.length})
                              </button>
                            </div>
                            <div className="space-y-2">
                              {documents.slice(0, 3).map((doc) => (
                                <div
                                  key={doc.id}
                                  className="flex items-center justify-between gap-3 text-xs py-2 px-3 rounded-xl bg-slate-50 border border-slate-100"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                                    <span className="font-semibold text-slate-800 truncate">
                                      {doc.filename || doc.fileName}
                                    </span>
                                  </div>
                                  <StatusBadge
                                    estado={
                                      doc.processingStatus || doc.status || 'cargado'
                                    }
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {extractions.length > 0 && (
                          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Principales Extracciones IA
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  openExpedienteSubSection('extracciones')
                                }
                                className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                              >
                                Ver todas ({extractions.length})
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {extractions.slice(0, 4).map((ext) => {
                                const catMeta =
                                  EXTRACTION_CATEGORY_LABELS[ext.category] ||
                                  EXTRACTION_CATEGORY_LABELS.otros;
                                const displayVal =
                                  ext.userEditedValue !== undefined &&
                                  ext.userEditedValue !== null
                                    ? ext.userEditedValue
                                    : ext.value !== undefined
                                      ? ext.value
                                      : ext.valueJson;
                                return (
                                  <div
                                    key={ext.id}
                                    className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 space-y-1"
                                  >
                                    <span
                                      className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded border ${catMeta.badgeClass}`}
                                    >
                                      {catMeta.label}
                                    </span>
                                    <p className="text-xs font-bold text-slate-800 capitalize">
                                      {ext.fieldKey.replace(/_/g, ' ')}
                                    </p>
                                    <p className="text-xs text-slate-600 line-clamp-2">
                                      {formatPreviewValue(displayVal)}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Trazabilidad resumida */}
                    <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-white border border-slate-200/70 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          <strong className="text-slate-800">{auditLogs.length}</strong> eventos en auditoría
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          <strong className="text-slate-800">{questions.length}</strong> consultas RAG
                        </span>
                      </span>
                    </div>
                  </div>
                )}

                {/* SECCIÓN UNIFICADA: EXPEDIENTE (Pliegos IA, Extracciones IA y Matriz) */}
                {activeSection === 'expediente' && (
                  <div className="space-y-4">
                    {/* Selector interno del Expediente */}
                    <div className="bg-white rounded-2xl border border-slate-200/80 p-2 flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          {
                            id: 'documentos',
                            label: 'Pliegos',
                            icon: FileText,
                            count: documents.length,
                          },
                          {
                            id: 'extracciones',
                            label: 'Extracciones IA',
                            icon: Sparkles,
                            count: extractions.length,
                          },
                          {
                            id: 'requisitos',
                            label: 'Matriz de Cumplimiento',
                            icon: ClipboardCheck,
                            count: requirements.length,
                          },
                        ] as const
                      ).map((sub) => {
                        const SubIcon = sub.icon;
                        const isSubActive = expedienteSubSection === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => setExpedienteSubSection(sub.id)}
                            className={`flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                              isSubActive
                                ? 'bg-indigo-600 text-white shadow-xs'
                                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                            }`}
                          >
                            <SubIcon className="w-3.5 h-3.5" />
                            <span>{sub.label}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                                isSubActive
                                  ? 'bg-indigo-500 text-white'
                                  : 'bg-slate-200/80 text-slate-700'
                              }`}
                            >
                              {sub.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* SUBSECCIÓN 1: PLIEGOS */}
                    {expedienteSubSection === 'documentos' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-800">
                            Pliegos registrados ({documents.length})
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenExpedienteModal(project, 'documentos')
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Agregar PDF</span>
                          </button>
                        </div>

                        {documents.length === 0 ? (
                          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
                            <FolderOpen className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                            <p className="text-sm font-semibold text-slate-700">
                              Sin pliegos cargados
                            </p>
                            <p className="text-xs text-slate-400 mt-1">
                              Haz clic en &ldquo;Agregar PDF&rdquo; para cargar bases o anexos técnicos.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            {documents.map((doc) => (
                              <div
                                key={doc.id}
                                className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="flex items-start gap-2.5 min-w-0">
                                    <FileText className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                                    <div className="min-w-0">
                                      <p className="text-sm font-semibold text-slate-900 truncate">
                                        {doc.filename || doc.fileName}
                                      </p>
                                      <p className="text-xs text-slate-400 mt-0.5">
                                        Tipo:{' '}
                                        <span className="uppercase font-medium">
                                          {doc.fileType}
                                        </span>{' '}
                                        • Versión v{doc.version}
                                      </p>
                                    </div>
                                  </div>
                                  <StatusBadge
                                    estado={
                                      doc.processingStatus ||
                                      doc.status ||
                                      'cargado'
                                    }
                                  />
                                </div>
                                {doc.checksum && (
                                  <p className="text-[11px] font-mono text-slate-400 truncate bg-slate-50 px-2.5 py-1.5 rounded-lg">
                                    SHA-256: {doc.checksum}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* SUBSECCIÓN 2: EXTRACCIONES IA */}
                    {expedienteSubSection === 'extracciones' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-800">
                            Hallazgos IA ({extractions.length})
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenExpedienteModal(project, 'extracciones')
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Editar / Confirmar en Expediente</span>
                          </button>
                        </div>

                        {extractions.length === 0 ? (
                          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
                            <Sparkles className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                            <p className="text-sm font-semibold text-slate-700">
                              Sin extracciones IA
                            </p>
                            <p className="text-xs text-slate-400 mt-1">
                              Carga y procesa un pliego PDF para visualizar los hallazgos extraídos automáticamente.
                            </p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {extractions.map((ext) => {
                              const catMeta =
                                EXTRACTION_CATEGORY_LABELS[ext.category] ||
                                EXTRACTION_CATEGORY_LABELS.otros;
                              const displayVal =
                                ext.userEditedValue !== undefined &&
                                ext.userEditedValue !== null
                                  ? ext.userEditedValue
                                  : ext.value !== undefined
                                    ? ext.value
                                    : ext.valueJson;
                              const confPct =
                                ext.confidence <= 1
                                  ? Math.round(ext.confidence * 100)
                                  : Math.round(ext.confidence);

                              return (
                                <div
                                  key={ext.id}
                                  className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`text-[10px] font-bold px-2 py-0.5 rounded border ${catMeta.badgeClass}`}
                                    >
                                      {catMeta.label}
                                    </span>
                                    <StatusBadge estado={ext.status} />
                                  </div>
                                  <p className="text-xs font-bold text-slate-900 capitalize">
                                    {ext.fieldKey.replace(/_/g, ' ')}
                                  </p>
                                  <p className="text-xs text-slate-600 leading-relaxed">
                                    {formatPreviewValue(displayVal)}
                                  </p>
                                  <div className="text-[11px] font-mono text-slate-400 pt-1 border-t border-slate-100">
                                    Pág. {ext.sourcePage || 1} • Confianza{' '}
                                    {confPct}%
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* SUBSECCIÓN 3: MATRIZ DE CUMPLIMIENTO */}
                    {expedienteSubSection === 'requisitos' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-800">
                            Matriz de cumplimiento ({requirements.length})
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenExpedienteModal(project, 'requisitos')
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Agregar Requisito</span>
                          </button>
                        </div>

                        {requirements.length === 0 ? (
                          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
                            <ClipboardCheck className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                            <p className="text-sm font-semibold text-slate-700">
                              Sin requisitos registrados
                            </p>
                            <p className="text-xs text-slate-400 mt-1">
                              Agrega requisitos desde el Expediente IA o envíalos desde las extracciones.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            {requirements.map((req) => (
                              <div
                                key={req.id}
                                className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 mb-1">
                                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                                        {req.category}
                                      </span>
                                      {req.isMandatory && (
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-700">
                                          Obligatorio
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-sm font-semibold text-slate-900 leading-snug">
                                      {req.title}
                                    </p>
                                  </div>
                                  <StatusBadge estado={req.status} />
                                </div>
                                {req.description && (
                                  <p className="text-xs text-slate-500 leading-relaxed">
                                    {req.description}
                                  </p>
                                )}
                                <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-100">
                                  <span>
                                    Fecha límite: {req.dueDate || 'Sin fecha'}
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                    {req.evidence?.length || 0} evidencia(s)
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>

      {/* Barra inferior de acciones */}
      <div className="px-6 py-4 bg-white border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={() => onMovePhase(project.id, project.phaseName)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
        >
          <span>Avanzar etapa</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => onOpenExpedienteModal(project, 'documentos')}
          className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-all cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Gestionar / Agregar Expediente IA</span>
        </button>
      </div>
    </>
  );
};
