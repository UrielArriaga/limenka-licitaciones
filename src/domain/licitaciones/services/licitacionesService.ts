import { apiClient } from '@/lib/apiClient';
import { useAuthStore } from '@/store/useAuthStore';
import {
  Licitacion,
  CreateLicitacionDto,
  LicitacionesFilterOptions,
  LicitacionProject,
  ProjectSourceType,
  LicitacionOrder,
  LicitacionPending,
  LicitacionProduct,
  ProductsFetchParams,
  ProductsFetchResult,
  OportunityProductItem,
  OportunityProductsFetchParams,
  OportunityProductsFetchResult,
  OportunityDocumentItem,
  OportunityDocumentsFetchParams,
  OportunityDocumentsFetchResult,
  ProspectTrackingItem,
  ProspectTrackingsFetchParams,
  ProspectTrackingsFetchResult,
  CatalogOptionItem,
  CreateTrackingDto,
  CreateOportunityDocumentDto,
  UploadOportunityFileParams,
  UploadOportunityFileResult,
  TenderDossier,
  CreateTenderDossierDto,
  TenderDocument,
  CreateTenderDocumentDto,
  ProcessingJob,
  CreateProcessingJobDto,
  TenderExtraction,
  ExtractionStatus,
  TenderRequirement,
  RequirementStatus,
  CreateTenderRequirementDto,
  RequirementEvidence,
  CreateRequirementEvidenceDto,
  CreatePendingFromRequirementDto,
  CreatePendingFromRequirementResponse,
  TenderQuestion,
  QuestionCitation,
  TenderAuditLog,
  CreateTenderAuditLogDto,
  DossierAnalysisConsolidado,
} from '../types/licitacion.types';

/**
 * Calcula el hash SHA-256 de un archivo local utilizando Web Crypto API
 */
export async function calculateFileChecksum(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Helper interno para consultar /tenders o /marketstudies en una sola petición
 * incluyendo `oportunity` (para obtener quoteurl, monto y concepto).
 */
async function fetchEndpointCollection(
  endpoint: '/tenders' | '/marketstudies',
  limit = 50
): Promise<any[]> {
  try {
    const response = await apiClient.get(endpoint, {
      params: {
        limit,
        count: 1,
        include: 'oportunity',
      },
    });
    const list =
      response.data?.results ||
      response.data?.data ||
      (Array.isArray(response.data) ? response.data : []);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function normalizeProjectRecord(
  item: any,
  sourceType: ProjectSourceType
): LicitacionProject {
  const op = item.oportunity || {};
  const prospect = item.prospect || op.prospect || {};
  const phase = item.phase || op.phase || {};
  const recordId = String(item.id || item._id || '');
  const linkedOportunityId = String(
    item.oportunityId || item.oportunityid || op.id || op._id || ''
  ).trim();
  const defaultPrefix = sourceType === 'market_study' ? 'EST' : 'LIC';
  const defaultName =
    sourceType === 'market_study'
      ? 'Estudio de Mercado'
      : 'Proyecto de Licitación';
  const defaultPhase = 'nuevo';

  const formatDateOnly = (raw?: any): string =>
    raw ? String(raw).split('T')[0] : '';

  const tenderNumber = String(item.number || '').trim();
  const institution = String(
    item.institution || item.entity || item.entidad || ''
  ).trim();
  const businessName = String(item.businessName || '').trim();
  const presentationDate = formatDateOnly(item.presentationDate);
  const failDate = formatDateOnly(item.failDate);
  const deliveryDate = formatDateOnly(item.deliveryDate);

  const requiredDocuments = Array.isArray(item.documents)
    ? item.documents.map((d: any) => String(d)).filter(Boolean)
    : [];

  return {
    id: recordId,
    oportunityId: linkedOportunityId || undefined,
    sourceType,
    folio:
      tenderNumber ||
      item.folio ||
      item.code ||
      op.folio ||
      item.concept ||
      `${defaultPrefix}-${recordId.substring(0, 6)}`,
    name:
      item.name ||
      item.title ||
      op.concept ||
      op.name ||
      institution ||
      businessName ||
      tenderNumber ||
      defaultName,
    prospectId: String(
      item.prospectId ||
        item.prospectid ||
        prospect.id ||
        prospect._id ||
        op.prospectId ||
        ''
    ),
    prospectName:
      institution ||
      prospect.name ||
      prospect.companyname ||
      businessName ||
      'Entidad Pública',
    ejecutiveId: String(
      item.ejecutiveId ||
        op.ejecutiveId ||
        prospect.ejecutiveId ||
        prospect.ejecutive?.id ||
        item.soldbyId ||
        item.soldby?.id ||
        ''
    ),
    companyId: String(
      item.companyId ||
        op.companyId ||
        item.company?.id ||
        prospect.companyId ||
        prospect.company?.id ||
        ''
    ),
    groupId: String(item.groupId || op.groupId || ''),
    phaseId: String(item.phaseId || op.phaseId || phase.id || ''),
    phaseName:
      phase.name ||
      item.phaseName ||
      item.status ||
      defaultPhase,
    amount: Number(
      item.amount ??
        item.total ??
        item.budget ??
        op.amount ??
        op.total ??
        0
    ),
    expectedDate:
      presentationDate ||
      failDate ||
      formatDateOnly(item.estimatedclossing) ||
      formatDateOnly(item.expected_close_date) ||
      formatDateOnly(item.deadline) ||
      formatDateOnly(op.estimatedclossing) ||
      formatDateOnly(item.createdAt),
    assignedTo:
      prospect.ejecutive?.name ||
      item.ejecutive?.name ||
      op.ejecutive?.name ||
      item.soldby?.name ||
      businessName ||
      'Responsable Licitaciones',
    quoteurl:
      item.quoteurl ||
      item.quoteUrl ||
      op.quoteurl ||
      op.quoteUrl ||
      '',
    number: tenderNumber || undefined,
    numberType: item.numberType ? String(item.numberType) : undefined,
    character: item.character ? String(item.character) : undefined,
    institution: institution || undefined,
    businessName: businessName || undefined,
    basesUrl: item.basesUrl ? String(item.basesUrl).trim() : undefined,
    presentationDate: presentationDate || undefined,
    failDate: failDate || undefined,
    deliveryDate: deliveryDate || undefined,
    warranty: item.warranty ? String(item.warranty).trim() : undefined,
    notes: item.notes ? String(item.notes).trim() : undefined,
    requiredDocuments,
    requiresDocs:
      typeof item.requiresDocs === 'boolean' ? item.requiresDocs : undefined,
    wantsDatasheets:
      typeof item.wantsDatasheets === 'boolean'
        ? item.wantsDatasheets
        : undefined,
    wantsDatasheetsLink:
      typeof item.wantsDatasheetsLink === 'boolean'
        ? item.wantsDatasheetsLink
        : undefined,
    wantsReferences:
      typeof item.wantsReferences === 'boolean'
        ? item.wantsReferences
        : undefined,
  };
}

/**
 * Helper interno para consultar oportunidades reales desde el backend de Limenka
 * probando tanto /oportunities como /oportunities/refactor y leyendo results.
 */
async function fetchBackendOpportunities(limit = 30): Promise<any[]> {
  try {
    const response = await apiClient.get('/oportunities', {
      params: { limit, count: 1, include: 'prospect,phase' },
      skipGlobalErrorAlert: true,
    });
    const list =
      response.data?.results ||
      response.data?.data ||
      (Array.isArray(response.data) ? response.data : []);
    if (Array.isArray(list) && list.length > 0) {
      return list;
    }
  } catch {
    // Continuar con /oportunities/refactor si /oportunities requiere otros parámetros
  }

  try {
    const response = await apiClient.get('/oportunities/refactor', {
      params: { limit, count: 1 },
      skipGlobalErrorAlert: true,
    });
    const list =
      response.data?.results ||
      response.data?.data ||
      (Array.isArray(response.data) ? response.data : []);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export const licitacionesService = {
  // Licitaciones base conectadas a las oportunidades reales del backend (IDs reales de 24 caracteres)
  async getAll(filters?: LicitacionesFilterOptions): Promise<Licitacion[]> {
    const list = await fetchBackendOpportunities(40);

    let result: Licitacion[] = list.map((item: any) => {
      const realId = String(item.id || item._id || '');
      const phaseName = String(item.phase?.name || '').toLowerCase();

      let estado: Licitacion['estado'] = 'publicada';
      if (
        item.iscloseout ||
        phaseName.includes('adjudica') ||
        phaseName.includes('ganad')
      ) {
        estado = 'adjudicada';
      } else if (
        phaseName.includes('eval') ||
        phaseName.includes('propuesta') ||
        phaseName.includes('fallo') ||
        phaseName.includes('revisi')
      ) {
        estado = 'en_evaluacion';
      } else if (
        phaseName.includes('desiert') ||
        phaseName.includes('perdid') ||
        phaseName.includes('cancel')
      ) {
        estado = 'cancelada';
      }

      const entityName =
        item.prospect?.name ||
        item.prospect?.companyname ||
        item.oportunity?.prospect?.name ||
        'Entidad Convocante';

      const title =
        item.concept ||
        item.name ||
        item.oportunity?.name ||
        item.oportunity?.concept ||
        `Licitación ${item.folio || realId.slice(0, 8)}`;

      return {
        id: realId,
        codigo: item.folio || item.concept || `LIC-${realId.slice(0, 6)}`,
        titulo: title,
        descripcion:
          item.observations ||
          item.description ||
          `Expediente vinculado al proyecto ${realId}`,
        entidad: entityName,
        categoria: item.category?.name || 'Salud',
        estado,
        presupuestoEstimado: Number(item.amount || item.total || 0),
        moneda: 'MXN',
        fechaPublicacion: item.createdAt ? String(item.createdAt).split('T')[0] : '',
        fechaCierre: item.estimatedclossing
          ? String(item.estimatedclossing).split('T')[0]
          : item.expected_close_date
            ? String(item.expected_close_date).split('T')[0]
            : '',
        propuestasCount: Number(item.quantity || 0),
        documentosCount: 0,
      };
    });

    if (filters?.search) {
      const q = filters.search.toLowerCase();
      result = result.filter(
        (l) =>
          l.titulo.toLowerCase().includes(q) ||
          l.codigo.toLowerCase().includes(q) ||
          l.entidad.toLowerCase().includes(q) ||
          l.id.toLowerCase().includes(q)
      );
    }

    if (filters?.estado && filters.estado !== 'todas') {
      result = result.filter((l) => l.estado === filters.estado);
    }

    if (filters?.categoria && filters.categoria !== 'todas') {
      result = result.filter((l) => l.categoria === filters.categoria);
    }

    return result;
  },

  async create(dto: CreateLicitacionDto): Promise<Licitacion> {
    const response = await apiClient.post('/oportunities', {
      concept: dto.titulo,
      amount: dto.presupuestoEstimado,
      estimatedclossing: dto.fechaCierre,
      observations: dto.descripcion,
    });
    const created =
      response.data?.results?.[0] ||
      response.data?.oportunity ||
      response.data?.data ||
      response.data;

    const realId = String(created?.id || created?._id || '');
    return {
      id: realId,
      codigo: created?.folio || dto.titulo.slice(0, 12).toUpperCase(),
      titulo: dto.titulo,
      descripcion: dto.descripcion,
      entidad: dto.entidad,
      categoria: dto.categoria,
      presupuestoEstimado: dto.presupuestoEstimado,
      moneda: dto.moneda,
      fechaPublicacion: new Date().toISOString().split('T')[0],
      fechaCierre: dto.fechaCierre,
      estado: 'publicada',
      propuestasCount: 0,
      documentosCount: 0,
    };
  },

  // 1. Licitaciones (/tenders) y Estudios de Mercado (/marketstudies)
  async getTenders(limit = 50): Promise<LicitacionProject[]> {
    const list = await fetchEndpointCollection('/tenders', limit);
    return list.map((item: any) => normalizeProjectRecord(item, 'tender'));
  },

  async createTender(dto: CreateLicitacionDto): Promise<LicitacionProject> {
    const ctx = await this.resolveSessionAndProjectContext({});
    const body: Record<string, any> = {
      name: dto.titulo,
      concept: dto.titulo,
      amount: dto.presupuestoEstimado,
      estimatedclossing: dto.fechaCierre,
      observations: dto.descripcion,
      entity: dto.entidad,
    };
    if (ctx.companyId) body.companyId = ctx.companyId;
    if (ctx.ejecutiveId) body.ejecutiveId = ctx.ejecutiveId;

    const response = await apiClient.post('/tenders', body);
    const created =
      response.data?.results?.[0] ||
      response.data?.tender ||
      response.data?.data ||
      response.data ||
      {};

    const normalized = normalizeProjectRecord(
      {
        ...created,
        name: created.name || created.concept || dto.titulo,
        amount: created.amount ?? dto.presupuestoEstimado,
        estimatedclossing: created.estimatedclossing || dto.fechaCierre,
        entity: created.entity || dto.entidad,
      },
      'tender'
    );

    return {
      ...normalized,
      id: normalized.id || `tender-${Date.now()}`,
      prospectName:
        normalized.prospectName && normalized.prospectName !== 'Entidad Pública'
          ? normalized.prospectName
          : dto.entidad,
    };
  },

  async getMarketStudies(limit = 50): Promise<LicitacionProject[]> {
    const list = await fetchEndpointCollection('/marketstudies', limit);
    return list.map((item: any) =>
      normalizeProjectRecord(item, 'market_study')
    );
  },

  async createMarketStudy(
    dto: CreateLicitacionDto
  ): Promise<LicitacionProject> {
    const ctx = await this.resolveSessionAndProjectContext({});
    const body: Record<string, any> = {
      name: dto.titulo,
      concept: dto.titulo,
      amount: dto.presupuestoEstimado,
      estimatedclossing: dto.fechaCierre,
      observations: dto.descripcion,
      entity: dto.entidad,
    };
    if (ctx.companyId) body.companyId = ctx.companyId;
    if (ctx.ejecutiveId) body.ejecutiveId = ctx.ejecutiveId;

    const response = await apiClient.post('/marketstudies', body);
    const created =
      response.data?.results?.[0] ||
      response.data?.marketstudy ||
      response.data?.data ||
      response.data ||
      {};

    const normalized = normalizeProjectRecord(
      {
        ...created,
        name: created.name || created.concept || dto.titulo,
        amount: created.amount ?? dto.presupuestoEstimado,
        estimatedclossing: created.estimatedclossing || dto.fechaCierre,
        entity: created.entity || dto.entidad,
      },
      'market_study'
    );

    return {
      ...normalized,
      id: normalized.id || `study-${Date.now()}`,
      prospectName:
        normalized.prospectName && normalized.prospectName !== 'Entidad Pública'
          ? normalized.prospectName
          : dto.entidad,
    };
  },

  // Compatibilidad con llamadas previas
  async getProjects(): Promise<LicitacionProject[]> {
    return this.getTenders();
  },

  async updateProjectPhase(
    projectId: string,
    sourceType: ProjectSourceType,
    phaseName: string
  ): Promise<void> {
    const endpoint =
      sourceType === 'market_study' ? '/marketstudies' : '/tenders';
    const url = `${endpoint}/${projectId}`;
    const normalizedStatus = phaseName.trim().toLowerCase();

    const attempts: Array<() => Promise<unknown>> = [
      () =>
        apiClient.put(
          url,
          { status: normalizedStatus },
          { skipGlobalErrorAlert: true }
        ),
      () =>
        apiClient.patch(
          url,
          { status: normalizedStatus },
          { skipGlobalErrorAlert: true }
        ),
    ];

    let lastError: unknown;
    for (const attempt of attempts) {
      try {
        await attempt();
        return;
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError;
  },

  // 1.1 Productos vinculados a una oportunidad (/productsoportunities) con paginación
  async getProductsByOportunityId(
    params: OportunityProductsFetchParams
  ): Promise<OportunityProductsFetchResult> {
    const { oportunityId, page = 1, limit = 10 } = params;
    if (!oportunityId) return { results: [], total: 0 };

    const attempts: Array<{ where: Record<string, string>; include?: string }> = [
      { where: { oportunityid: oportunityId }, include: 'product' },
      { where: { oportunityId: oportunityId }, include: 'product' },
      { where: { oportunityid: oportunityId } },
      { where: { oportunityId: oportunityId } },
    ];

    let rawResults: any[] = [];
    let totalCount = 0;

    for (const attempt of attempts) {
      try {
        const queryParams: Record<string, any> = {
          limit,
          skip: page,
          count: 1,
          where: JSON.stringify(attempt.where),
        };
        if (attempt.include) {
          queryParams.include = attempt.include;
        }

        const response = await apiClient.get('/productsoportunities', {
          params: queryParams,
          skipGlobalErrorAlert: true,
        });

        const list =
          response.data?.results ||
          response.data?.data ||
          (Array.isArray(response.data) ? response.data : []);

        if (Array.isArray(list)) {
          rawResults = list;
          totalCount = Number(
            response.data?.count ?? response.data?.total ?? list.length
          );
          if (list.length > 0 || response.data?.count !== undefined) {
            break;
          }
        }
      } catch {
        // Probar siguiente combinación de campo/include si el backend rechaza el parámetro
      }
    }

    // Fallback de paginación local si el backend devolvió el listado sin recortar
    const paginatedRaw =
      rawResults.length > limit
        ? rawResults.slice((page - 1) * limit, page * limit)
        : rawResults;

    const normalized: OportunityProductItem[] = paginatedRaw.map((item: any) => {
      const prod = item.product || {};
      const quantity = Number(item.quantity ?? 1) || 1;
      const unitPrice = Number(
        item.newprice ??
          item.unitprice ??
          item.price ??
          item.amount ??
          prod.callamount ??
          prod.amount ??
          prod.storeamount ??
          0
      );
      const computedTotal = Number(
        item.total ?? item.totalamount ?? quantity * unitPrice
      );

      return {
        id: String(item.id || item._id || `${oportunityId}-${Math.random()}`),
        oportunityId: String(
          item.oportunityid || item.oportunityId || oportunityId
        ),
        productId: item.productid || item.productId || prod.id || prod._id,
        code: String(prod.code || item.code || 'SKU-000'),
        name: String(
          prod.name || item.name || item.description || 'Producto cotizado'
        ),
        description: prod.description || item.description || '',
        quantity,
        unitPrice,
        discount: Number(item.discount ?? item.discountp ?? 0) || 0,
        iva: Number(item.iva ?? 0) || 0,
        total: computedTotal,
        deliveryTime: item.deliverytime || item.deliveryTime || '',
        note: item.note || item.observations || '',
        brandName: prod.brand?.name || item.brandName || '',
        categoryName: prod.category?.name || item.categoryName || '',
        unit: prod.unit || item.unit || 'Pza',
      };
    });

    return {
      results: normalized,
      total: Math.max(totalCount, normalized.length),
    };
  },

  // 1.2 Documentos vinculados a la oportunidad (/documents?where={"oportunityId":...})
  async getDocumentsByOportunityId(
    params: OportunityDocumentsFetchParams
  ): Promise<OportunityDocumentsFetchResult> {
    const { oportunityId, page = 1, limit = 10 } = params;
    if (!oportunityId) return { results: [], total: 0 };

    let rawResults: any[] = [];
    let totalCount = 0;

    try {
      const response = await apiClient.get('/documents', {
        params: {
          limit,
          skip: page,
          count: 1,
          where: JSON.stringify({ oportunityId }),
        },
        skipGlobalErrorAlert: true,
      });

      const list =
        response.data?.results ||
        response.data?.data ||
        (Array.isArray(response.data) ? response.data : []);

      if (Array.isArray(list)) {
        rawResults = list;
        totalCount = Number(
          response.data?.count ?? response.data?.total ?? list.length
        );
      }
    } catch {
      return { results: [], total: 0 };
    }

    const paginatedRaw =
      rawResults.length > limit
        ? rawResults.slice((page - 1) * limit, page * limit)
        : rawResults;

    const normalized: OportunityDocumentItem[] = paginatedRaw.map((doc: any) => {
      const rawUrl = String(
        doc.url || doc.fileurl || doc.fileUrl || doc.path || ''
      ).trim();
      const rawName = String(
        doc.name ||
          doc.filename ||
          doc.fileName ||
          (rawUrl ? rawUrl.split('/').pop() : '') ||
          'Documento'
      );

      return {
        id: String(doc.id || doc._id || `${oportunityId}-${rawName}`),
        oportunityId: String(
          doc.oportunityId || doc.oportunityid || oportunityId
        ),
        name: rawName,
        url: rawUrl,
        fileType:
          doc.filetype?.name ||
          doc.filestype?.name ||
          (typeof doc.filetype === 'string' ? doc.filetype : '') ||
          doc.fileType ||
          doc.type ||
          doc.mimetype ||
          '',
        size: Number(doc.size || doc.filesize || 0) || undefined,
        createdAt: doc.createdAt ? String(doc.createdAt).split('T')[0] : '',
        uploadedBy:
          doc.uploadedby?.name ||
          doc.createdby?.name ||
          doc.user?.name ||
          '',
      };
    });

    return {
      results: normalized,
      total: Math.max(totalCount, normalized.length),
    };
  },

  async getFileTypes(): Promise<CatalogOptionItem[]> {
    try {
      const response = await apiClient.get('/filetypes', {
        params: { all: 1, order: 'name' },
        skipGlobalErrorAlert: true,
      });
      const list =
        response.data?.results ||
        response.data?.data ||
        (Array.isArray(response.data) ? response.data : []);
      if (!Array.isArray(list)) return [];
      return list
        .map((item: any) => ({
          id: String(item.id || item._id || ''),
          name: String(item.name || item.title || '').trim(),
        }))
        .filter((item) => item.id && item.name);
    } catch {
      return [];
    }
  },

  async resolveSessionAndProjectContext(params: {
    oportunityId?: string;
    prospectId?: string;
    ejecutiveId?: string;
    companyId?: string;
    phaseId?: string;
  }): Promise<{
    ejecutiveId: string;
    companyId: string;
    prospectId: string;
    phaseId: string;
  }> {
    const { user, tokenSession } = useAuthStore.getState();
    let jwtPayload: Record<string, any> = {};
    if (tokenSession && typeof window !== 'undefined') {
      try {
        const parts = tokenSession.split('.');
        if (parts.length === 3) {
          jwtPayload = JSON.parse(atob(parts[1])) || {};
        }
      } catch {
        // Ignorar si el JWT no es decodificable
      }
    }

    let ejecutiveId = String(
      user?.id ||
        user?._id ||
        jwtPayload?.id ||
        jwtPayload?._id ||
        params.ejecutiveId ||
        ''
    ).trim();

    let companyId = String(
      user?.companyId ||
        (typeof user?.company === 'string'
          ? user.company
          : user?.company?.id) ||
        jwtPayload?.companyId ||
        jwtPayload?.company ||
        params.companyId ||
        ''
    ).trim();

    let prospectId = String(params.prospectId || '').trim();
    let phaseId = String(params.phaseId || '').trim();

    if (params.oportunityId && (!companyId || !ejecutiveId || !prospectId || !phaseId)) {
      try {
        const opRes = await apiClient.get(`/oportunities/${params.oportunityId}`, {
          params: { include: 'prospect' },
          skipGlobalErrorAlert: true,
        });
        const opData =
          opRes.data?.results?.[0] ||
          opRes.data?.data ||
          opRes.data ||
          {};
        if (!prospectId) {
          prospectId = String(
            opData.prospectId || opData.prospect?.id || ''
          ).trim();
        }
        if (!ejecutiveId) {
          ejecutiveId = String(
            opData.ejecutiveId ||
              opData.prospect?.ejecutiveId ||
              opData.soldbyId ||
              ''
          ).trim();
        }
        if (!companyId) {
          companyId = String(
            opData.companyId ||
              opData.company?.id ||
              opData.prospect?.companyId ||
              ''
          ).trim();
        }
        if (!phaseId) {
          phaseId = String(opData.phaseId || opData.phase?.id || '').trim();
        }
      } catch {
        // Continuar con fallback de usuario si /oportunities/:id falla
      }
    }

    if (!companyId && ejecutiveId) {
      try {
        const execRes = await apiClient.get(`/ejecutives/${ejecutiveId}`, {
          skipGlobalErrorAlert: true,
        });
        const execData =
          execRes.data?.results?.[0] ||
          execRes.data?.data ||
          execRes.data ||
          {};
        companyId = String(
          execData.companyId ||
            (typeof execData.company === 'string'
              ? execData.company
              : execData.company?.id) ||
            ''
        ).trim();
      } catch {
        // Ignorar si /ejecutives/:id no está disponible
      }
    }

    return { ejecutiveId, companyId, prospectId, phaseId };
  },

  async uploadOportunityFile(
    params: UploadOportunityFileParams
  ): Promise<UploadOportunityFileResult> {
    const { file, name, oportunityId, filestypesId } = params;

    const { ejecutiveId, companyId: company, prospectId } =
      await this.resolveSessionAndProjectContext({
        oportunityId,
        prospectId: params.prospectId,
        ejecutiveId: params.ejecutiveId,
        companyId: params.company,
      });

    const formData = new FormData();
    formData.append('file', file);
    if (name.trim()) formData.append('name', name.trim());
    if (ejecutiveId) formData.append('ejecutiveId', ejecutiveId);
    if (company) formData.append('company', company);
    if (filestypesId) formData.append('filestypesId', filestypesId);
    formData.append('oportunityId', oportunityId);
    if (prospectId) formData.append('prospectId', prospectId);

    const response = await apiClient.post(
      `/files/fileuploaddataoportunity/${encodeURIComponent(oportunityId)}`,
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
      }
    );

    if (typeof response.data === 'string' && response.data.trim()) {
      return {
        url: response.data.trim(),
        documentCreated: false,
      };
    }

    const data =
      response.data?.results?.[0] ||
      response.data?.results ||
      response.data?.document ||
      response.data?.data ||
      response.data?.file ||
      response.data ||
      {};

    const resolvedUrl = String(
      data?.url ||
        data?.fileurl ||
        data?.fileUrl ||
        data?.location ||
        data?.path ||
        data?.name ||
        ''
    ).trim();

    // Si el endpoint ya devolvió el registro creado en documents (id + oportunityId/filestypesId), evitar duplicarlo
    const alreadyCreatedDoc = Boolean(
      (data?.id || data?._id) &&
        (data?.oportunityId || data?.filestypesId || response.data?.document)
    );

    if (alreadyCreatedDoc) {
      return {
        url: resolvedUrl,
        documentCreated: true,
        document: {
          id: String(data.id || data._id),
          oportunityId: String(data.oportunityId || oportunityId),
          name: String(data.name || name),
          url: resolvedUrl,
          fileType:
            data.filetype?.name ||
            data.filestype?.name ||
            data.fileType ||
            '',
          createdAt: data.createdAt
            ? String(data.createdAt).split('T')[0]
            : new Date().toISOString().split('T')[0],
        },
      };
    }

    if (!resolvedUrl) {
      throw new Error(
        'El servidor subió el archivo pero no devolvió una URL válida.'
      );
    }

    return {
      url: resolvedUrl,
      documentCreated: false,
    };
  },

  async createOportunityDocument(
    payload: CreateOportunityDocumentDto
  ): Promise<OportunityDocumentItem> {
    const body: Record<string, any> = {
      name: payload.name.trim(),
      url: payload.url.trim(),
      oportunityId: payload.oportunityId,
    };
    if (payload.prospectId) {
      body.prospectId = payload.prospectId;
    }
    if (payload.filestypesId) {
      body.filestypesId = payload.filestypesId;
    }

    const response = await apiClient.post('/documents', body);
    const created =
      response.data?.results?.[0] ||
      response.data?.document ||
      response.data?.data ||
      response.data;

    return {
      id: String(created?.id || created?._id || `doc-${Date.now()}`),
      oportunityId: String(created?.oportunityId || payload.oportunityId),
      name: String(created?.name || payload.name),
      url: String(created?.url || payload.url),
      fileType:
        created?.filetype?.name ||
        created?.filestype?.name ||
        created?.fileType ||
        '',
      createdAt: created?.createdAt
        ? String(created.createdAt).split('T')[0]
        : new Date().toISOString().split('T')[0],
    };
  },

  // 1.3 Seguimientos de la oportunidad (/trackings?limit=5&skip=1&include=action&order=-createdAt&where={"oportunityId":...}&count=1)
  async getTrackingsByOportunityId(
    params: ProspectTrackingsFetchParams
  ): Promise<ProspectTrackingsFetchResult> {
    const { oportunityId, prospectId, page = 1, limit = 5 } = params;
    if (!oportunityId) return { results: [], total: 0 };

    let rawResults: any[] = [];
    let totalCount = 0;

    try {
      const response = await apiClient.get('/trackings', {
        params: {
          limit,
          skip: page,
          include: 'action',
          order: '-createdAt',
          where: JSON.stringify({ oportunityId }),
          count: 1,
        },
        skipGlobalErrorAlert: true,
      });

      const list =
        response.data?.results ||
        response.data?.data ||
        (Array.isArray(response.data) ? response.data : []);

      if (Array.isArray(list)) {
        rawResults = list;
        totalCount = Number(
          response.data?.count ?? response.data?.total ?? list.length
        );
      }
    } catch {
      return { results: [], total: 0 };
    }

    const paginatedRaw =
      rawResults.length > limit
        ? rawResults.slice((page - 1) * limit, page * limit)
        : rawResults;

    const normalized: ProspectTrackingItem[] = paginatedRaw.map((trk: any) => ({
      id: String(
        trk.id || trk._id || `${oportunityId}-${trk.createdAt || Math.random()}`
      ),
      prospectId: String(trk.prospectId || trk.prospectid || prospectId || ''),
      oportunityId: String(trk.oportunityId || trk.oportunityid || oportunityId),
      reason: String(
        trk.reason ||
          trk.action?.name ||
          trk.subject ||
          'Seguimiento registrado'
      ),
      observations: String(
        trk.observations ||
          trk.observation ||
          trk.comments ||
          trk.description ||
          ''
      ).trim(),
      actionName: String(
        trk.action?.name ||
          trk.actionName ||
          trk.type ||
          'Seguimiento'
      ),
      createdAt: String(trk.createdAt || trk.date_from || trk.updatedAt || ''),
      createdByName:
        trk.createdby?.name ||
        trk.ejecutive?.name ||
        trk.user?.name ||
        trk.createdBy?.name ||
        '',
    }));

    return {
      results: normalized,
      total: Math.max(totalCount, normalized.length),
    };
  },

  async getTrackingActions(): Promise<CatalogOptionItem[]> {
    try {
      const response = await apiClient.get('/actions', {
        params: { limit: 100, order: 'name' },
        skipGlobalErrorAlert: true,
      });
      const list =
        response.data?.results ||
        response.data?.data ||
        (Array.isArray(response.data) ? response.data : []);
      if (!Array.isArray(list)) return [];
      return list
        .map((item: any) => ({
          id: String(item.id || item._id || ''),
          name: String(item.name || item.title || '').trim(),
        }))
        .filter((item) => item.id && item.name);
    } catch {
      return [];
    }
  },

  async createTracking(
    payload: CreateTrackingDto
  ): Promise<ProspectTrackingItem> {
    const ctx = await this.resolveSessionAndProjectContext({
      oportunityId: payload.oportunityId,
      prospectId: payload.prospectId,
      ejecutiveId: payload.createdbyId,
      companyId: payload.companyId,
      phaseId: payload.phaseId,
    });

    const body: Record<string, any> = {
      prospectId: ctx.prospectId || payload.prospectId,
      reason: payload.reason.trim(),
      observations: payload.observations.trim(),
      status: '2',
    };
    if (payload.oportunityId) {
      body.oportunityId = payload.oportunityId;
    }
    if (payload.actionId) {
      body.actionId = payload.actionId;
    }
    if (ctx.companyId) {
      body.companyId = ctx.companyId;
    }
    if (ctx.ejecutiveId) {
      body.createdbyId = ctx.ejecutiveId;
    }
    if (ctx.phaseId) {
      body.phaseId = ctx.phaseId;
    }

    const response = await apiClient.post('/trackings', body);
    const created =
      response.data?.results?.[0] ||
      response.data?.tracking ||
      response.data?.data ||
      response.data;

    return {
      id: String(created?.id || created?._id || `trk-${Date.now()}`),
      prospectId: String(created?.prospectId || payload.prospectId),
      oportunityId: created?.oportunityId || payload.oportunityId,
      reason: String(created?.reason || payload.reason),
      observations: String(created?.observations || payload.observations),
      actionName: String(created?.action?.name || 'Seguimiento'),
      createdAt: String(created?.createdAt || new Date().toISOString()),
    };
  },
  async getOrders(): Promise<LicitacionOrder[]> {
    const response = await apiClient.get('/orders', {
      params: { limit: 15, count: 1 },
    });
    const list =
      response.data?.results ||
      response.data?.data ||
      (Array.isArray(response.data) ? response.data : []);

    if (!Array.isArray(list)) return [];

    return list.map((item: any) => ({
      id: String(item.id || item._id || ''),
      folio: item.folio || `ORD-${String(item.id || '').substring(0, 6)}`,
      total: Number(item.total || 0),
      status: item.orderstatus?.name || 'Recibido',
      prospectName: item.oportunity?.prospect?.name || 'Cliente Institucional',
      createdAt: item.createdAt ? String(item.createdAt).split('T')[0] : '',
      exitstatus: item.exitstatus || 'En proceso',
    }));
  },

  // 3. Pendientes y Calendario (/pendings)
  async getPendings(): Promise<LicitacionPending[]> {
    const response = await apiClient.get('/pendings', {
      params: { count: 1, limit: 15 },
    });
    const list =
      response.data?.results ||
      response.data?.data ||
      (Array.isArray(response.data) ? response.data : []);

    if (!Array.isArray(list)) return [];

    return list.map((p: any) => ({
      id: String(p.id || p._id || ''),
      subject: p.subject || 'Actividad de Licitación',
      description: p.description || '',
      date_from: p.date_from ? String(p.date_from).split('T')[0] : '',
      priority: p.priority || 'alta',
      isdone: Boolean(p.isdone),
    }));
  },

  // 4. Catálogo de Productos (/products)
  async getProducts(params?: ProductsFetchParams): Promise<ProductsFetchResult> {
    const page = params?.page ?? 1;
    const limit = params?.limit ?? 20;
    const orderBy = params?.orderBy ?? '-stock';
    const search = params?.search?.trim() ?? '';
    const category = params?.category?.trim() ?? '';

    const query: Record<string, any> = {
      isactive: true,
    };

    if (search.length > 0) {
      query.$or = [
        { code: { $iRegexp: search } },
        { name: { $iRegexp: search } },
      ];
    }

    if (category && category !== 'todas') {
      query['category.name'] = category;
    }

    const response = await apiClient.get('/products', {
      params: {
        include: 'category,brand,provider',
        limit,
        skip: page,
        count: 1,
        order: orderBy,
        where: JSON.stringify(query),
      },
    });

    const results =
      response.data?.results ||
      response.data?.data ||
      (Array.isArray(response.data) ? response.data : []);

    const totalCount =
      response.data?.count ??
      response.data?.total ??
      (Array.isArray(results) ? results.length : 0);

    if (!Array.isArray(results)) {
      return { results: [], total: 0 };
    }

    const normalized: LicitacionProduct[] = results.map((prod: any) => ({
      id: String(prod.id || prod._id || ''),
      code: prod.code || 'SKU-000',
      name: prod.name || 'Producto',
      stock: Math.max(0, Number(prod.stock) || 0),
      stockapart: Math.max(0, Number(prod.stockapart) || 0),
      stockassigned: Math.max(0, Number(prod.stockassigned) || 0),
      stockrepair: Math.max(0, Number(prod.stockrepair) || 0),
      amount: Number(prod.callamount || prod.amount || prod.storeamount || 0),
      providerName:
        prod.provider?.name || prod.provider?.companyname || 'Proveedor',
      categoryName: prod.category?.name || 'General',
      brandName: prod.brand?.name || 'Genérico',
      unit: prod.unit || 'Pza',
      description: prod.description || '',
    }));

    return { results: normalized, total: totalCount };
  },

  // ============================================================================
  // SPEC-TENDER-LIFECYCLE-02: Expediente Inteligente de Licitaciones (100% API)
  // ============================================================================

  calculateFileChecksum,

  // 1. Expediente y Documentos
  async getDossierByProjectId(projectId: string): Promise<TenderDossier | null> {
    if (!projectId) return null;
    try {
      const response = await apiClient.get('/tender_dossiers', {
        params: {
          limit: 50,
        },
        skipGlobalErrorAlert: true,
      });
      const list =
        response.data?.results ||
        response.data?.data ||
        (Array.isArray(response.data) ? response.data : []);
      if (Array.isArray(list) && list.length > 0) {
        const match = list.find(
          (d: any) => d.projectId === projectId || d.id === projectId
        );
        return match || null;
      }
      return null;
    } catch {
      return null;
    }
  },

  async createDossier(payload: CreateTenderDossierDto): Promise<TenderDossier> {
    const cleanBody = {
      projectId: payload.projectId,
      status: payload.status || 'creado',
      currentVersion: payload.currentVersion ?? 1,
      createdById: payload.createdById || (payload as any).createdBy,
    };
    const response = await apiClient.post('/tender_dossiers', cleanBody);
    const data =
      response.data?.results?.[0] ||
      response.data?.dossier ||
      response.data?.data ||
      response.data;

    if (data?.id) {
      return data;
    }

    const fetched = await this.getDossierByProjectId(payload.projectId);
    return fetched || data;
  },

  async deleteDossier(dossierId: string): Promise<any> {
    const response = await apiClient.delete(`/tender_dossiers/${dossierId}`);
    return response.data?.results?.[0] || response.data?.data || response.data;
  },

  /**
   * Obtiene un fileId real de 24 caracteres existente en el backend (/files o /tender_documents)
   * cuando no se cuenta aún con un ID de archivo devuelto por el servicio de storage.
   */
  async resolveBackendFileId(providedFileId?: string): Promise<string> {
    if (
      providedFileId &&
      !providedFileId.startsWith('FILE_DOC_') &&
      providedFileId.length >= 20
    ) {
      return providedFileId;
    }

    try {
      const filesRes = await apiClient.get('/files', {
        params: { limit: 1 },
        skipGlobalErrorAlert: true,
      });
      const filesList =
        filesRes.data?.results ||
        filesRes.data?.data ||
        (Array.isArray(filesRes.data) ? filesRes.data : []);
      const firstFileId = filesList?.[0]?.id || filesList?.[0]?._id;
      if (firstFileId) {
        return String(firstFileId);
      }
    } catch {
      // Continuar con /tender_documents si /files no está disponible
    }

    try {
      const docsRes = await apiClient.get('/tender_documents', {
        params: { limit: 5 },
        skipGlobalErrorAlert: true,
      });
      const docsList =
        docsRes.data?.results ||
        docsRes.data?.data ||
        (Array.isArray(docsRes.data) ? docsRes.data : []);
      const existingFileId = docsList?.find((d: any) => d?.fileId)?.fileId;
      if (existingFileId) {
        return String(existingFileId);
      }
    } catch {
      // Ignorar error de consulta previa
    }

    return providedFileId || '';
  },

  async getDocumentsByDossierId(dossierId: string): Promise<TenderDocument[]> {
    if (!dossierId) return [];
    try {
      const response = await apiClient.get('/tender_documents', {
        params: { limit: 50 },
        skipGlobalErrorAlert: true,
      });
      const list =
        response.data?.results ||
        response.data?.data ||
        (Array.isArray(response.data) ? response.data : []);
      if (!Array.isArray(list)) return [];
      return list.filter((doc: any) => doc.dossierId === dossierId);
    } catch {
      return [];
    }
  },

  async registerDocument(payload: CreateTenderDocumentDto): Promise<TenderDocument> {
    const validFileId = await this.resolveBackendFileId(payload.fileId);

    const cleanBody = {
      dossierId: String(payload.dossierId).trim(),
      fileId: validFileId,
      filename: String(payload.filename).trim(),
      fileType: payload.fileType || 'pliego',
      checksum: String(payload.checksum).trim(),
      version: Number(payload.version ?? 1),
      processingStatus: payload.processingStatus || 'cargado',
      errorMessage: payload.errorMessage ?? '',
    };

    const response = await apiClient.post('/tender_documents', cleanBody);
    const created =
      response.data?.results?.[0] ||
      response.data?.document ||
      response.data?.data ||
      response.data;

    if (created?.id) {
      return created;
    }

    const docs = await this.getDocumentsByDossierId(cleanBody.dossierId);
    return (
      docs.find((d) => d.checksum === cleanBody.checksum || d.filename === cleanBody.filename) ||
      docs[0] ||
      created
    );
  },

  async deleteDocument(documentId: string): Promise<any> {
    const response = await apiClient.delete(`/tender_documents/${documentId}`);
    return response.data?.results?.[0] || response.data?.data || response.data;
  },

  // 2. Disparo Asíncrono y Monitoreo (processing_jobs)
  async getProcessingJobsByDossierId(dossierId: string): Promise<ProcessingJob[]> {
    if (!dossierId) return [];
    try {
      const response = await apiClient.get('/processing_jobs', {
        params: { limit: 50 },
        skipGlobalErrorAlert: true,
      });
      const list =
        response.data?.results ||
        response.data?.data ||
        (Array.isArray(response.data) ? response.data : []);
      if (!Array.isArray(list)) return [];
      return list.filter((job: any) => job.dossierId === dossierId);
    } catch {
      return [];
    }
  },

  async processDocument(
    documentId: string,
    dossierId?: string
  ): Promise<ProcessingJob> {
    const response = await apiClient.post(`/tender_analysis/process/${documentId}`, {});
    const raw =
      response.data?.results?.[0] ||
      response.data?.job ||
      response.data?.data ||
      response.data;

    // El endpoint POST /tender_analysis/process/:documentId devuelve:
    // { documentId, jobId, message, status: "queued" }
    const resolvedJobId = String(raw?.jobId || raw?.id || raw?.job?.id || '');
    return {
      id: resolvedJobId,
      dossierId: String(raw?.dossierId || dossierId || ''),
      documentId: String(raw?.documentId || documentId),
      jobType: raw?.jobType || 'ocr_extraction_rag',
      status: raw?.status || 'queued',
      progressPercentage: Number(raw?.progressPercentage ?? 5),
      currentStep:
        raw?.currentStep || raw?.message || 'Documento encolado para procesamiento',
      errorLog: raw?.errorLog ?? '',
      attempts: Number(raw?.attempts ?? 0),
    };
  },

  async createProcessingJob(payload: CreateProcessingJobDto): Promise<ProcessingJob> {
    const cleanBody = {
      dossierId: String(payload.dossierId).trim(),
      documentId: String(payload.documentId).trim(),
      jobType: payload.jobType || 'ocr_extraction_rag',
      status: payload.status || 'queued',
      progressPercentage: Number(payload.progressPercentage ?? 0),
      currentStep: payload.currentStep ?? '',
      errorLog: payload.errorLog ?? '',
      attempts: Number(payload.attempts ?? 0),
    };

    const response = await apiClient.post('/processing_jobs', cleanBody);
    const created =
      response.data?.results?.[0] ||
      response.data?.job ||
      response.data?.data ||
      response.data;

    if (created?.id) {
      return created;
    }

    const jobs = await this.getProcessingJobsByDossierId(cleanBody.dossierId);
    return (
      jobs.find((j) => j.documentId === cleanBody.documentId) ||
      jobs[0] ||
      created
    );
  },

  async getProcessingJob(
    jobId: string,
    dossierId?: string,
    documentId?: string
  ): Promise<ProcessingJob> {
    let found: any = null;

    if (jobId) {
      try {
        const response = await apiClient.get(`/processing_jobs/${jobId}`, {
          skipGlobalErrorAlert: true,
        });
        const resultsList = response.data?.results;
        if (Array.isArray(resultsList)) {
          found =
            resultsList.find((j: any) => j.id === jobId || j.jobId === jobId) ||
            resultsList[0];
        } else {
          found =
            response.data?.job ||
            response.data?.data ||
            response.data;
        }
      } catch {
        // Fallback al listado /processing_jobs si /:jobId falla
      }
    }

    if (!found || !found.status) {
      try {
        const listRes = await apiClient.get('/processing_jobs', {
          params: { limit: 50 },
          skipGlobalErrorAlert: true,
        });
        const list =
          listRes.data?.results ||
          listRes.data?.data ||
          (Array.isArray(listRes.data) ? listRes.data : []);
        if (Array.isArray(list)) {
          found =
            list.find((j: any) => j.id === jobId) ||
            (documentId ? list.find((j: any) => j.documentId === documentId) : null) ||
            (dossierId ? list.find((j: any) => j.dossierId === dossierId) : null);
        }
      } catch {
        // Ignorar
      }
    }

    return {
      id: String(found?.id || found?.jobId || jobId),
      dossierId: String(found?.dossierId || dossierId || ''),
      documentId: String(found?.documentId || documentId || ''),
      jobType: found?.jobType || 'ocr_extraction_rag',
      status: found?.status || 'in_progress',
      progressPercentage: Number(found?.progressPercentage ?? 0),
      currentStep: found?.currentStep || found?.message || '',
      errorLog: found?.errorLog ?? '',
      attempts: Number(found?.attempts ?? 0),
      createdAt: found?.createdAt,
      updatedAt: found?.updatedAt,
    };
  },

  // 3. Análisis Consolidado y Extracciones IA
  normalizeExtractionItem(
    ext: any,
    fallbackDossierId: string,
    fallbackCategory?: string
  ): TenderExtraction {
    let rawValue = ext?.value !== undefined ? ext.value : ext?.valueJson;
    if (typeof rawValue === 'string') {
      try {
        rawValue = JSON.parse(rawValue);
      } catch {
        // Mantener string original si no es JSON válido
      }
    }

    let rawEdited =
      ext?.userEditedValue !== undefined
        ? ext.userEditedValue
        : ext?.isUserEdited
          ? rawValue
          : undefined;
    if (typeof rawEdited === 'string') {
      try {
        rawEdited = JSON.parse(rawEdited);
      } catch {
        // Mantener string original
      }
    }

    const rawCat = String(ext?.category || fallbackCategory || 'otros').toLowerCase();
    const validCategories = [
      'identificacion',
      'calendario',
      'economico',
      'riesgos',
      'otros',
    ];
    const resolvedCategory = (
      validCategories.includes(rawCat) ? rawCat : 'otros'
    ) as TenderExtraction['category'];

    return {
      id: String(
        ext?.id || ext?._id || `${resolvedCategory}-${ext?.fieldKey || 'item'}`
      ),
      dossierId: String(ext?.dossierId || fallbackDossierId || ''),
      documentId: String(ext?.documentId || ''),
      category: resolvedCategory,
      fieldKey: String(ext?.fieldKey || resolvedCategory),
      valueJson: rawValue,
      value: rawValue,
      originalValue: ext?.originalValue,
      isUserEdited: Boolean(
        ext?.isUserEdited || (rawEdited !== undefined && rawEdited !== null)
      ),
      userEditedValue: rawEdited,
      confidence: Number(ext?.confidence ?? 0),
      sourcePage: Number(ext?.sourcePage ?? rawValue?.source_page ?? 1),
      status: ext?.status || 'pendiente_revision',
      documentFilename: ext?.documentFilename || ext?.document?.filename,
    };
  },

  async getExtractionsByDossierId(dossierId: string): Promise<TenderExtraction[]> {
    if (!dossierId) return [];
    try {
      const response = await apiClient.get('/tender_extractions', {
        params: { limit: 100 },
        skipGlobalErrorAlert: true,
      });
      const list =
        response.data?.results ||
        response.data?.data ||
        (Array.isArray(response.data) ? response.data : []);
      if (!Array.isArray(list)) return [];
      return list
        .filter((ext: any) => ext.dossierId === dossierId)
        .map((ext: any) =>
          this.normalizeExtractionItem(ext, dossierId, ext.category)
        );
    } catch {
      return [];
    }
  },

  async getRequirementsByDossier(dossierId: string): Promise<TenderRequirement[]> {
    return this.getRequirementsByDossierId(dossierId);
  },

  async getRequirementsByDossierId(dossierId: string): Promise<TenderRequirement[]> {
    if (!dossierId) return [];
    try {
      const [reqResponse, evResponse] = await Promise.all([
        apiClient.get('/tender_requirements', {
          params: { limit: 100 },
          skipGlobalErrorAlert: true,
        }),
        apiClient
          .get('/requirement_evidence', {
            params: { limit: 100 },
            skipGlobalErrorAlert: true,
          })
          .catch(() => ({ data: { results: [] } })),
      ]);

      const list =
        reqResponse.data?.results ||
        reqResponse.data?.data ||
        (Array.isArray(reqResponse.data) ? reqResponse.data : []);
      if (!Array.isArray(list)) return [];

      const allEvidences: RequirementEvidence[] =
        evResponse.data?.results ||
        evResponse.data?.data ||
        (Array.isArray(evResponse.data) ? evResponse.data : []);

      return list
        .filter((req: any) => req.dossierId === dossierId)
        .map((req: any) => {
          const reqId = String(req.id || req._id || '');
          const inlineEvidence = Array.isArray(req.evidence)
            ? req.evidence
            : Array.isArray(req.requirement_evidence)
              ? req.requirement_evidence
              : [];
          const matchedEvidence = Array.isArray(allEvidences)
            ? allEvidences.filter((ev: any) => ev.requirementId === reqId)
            : [];

          const mergedEvidence = [
            ...inlineEvidence,
            ...matchedEvidence.filter(
              (me) => !inlineEvidence.some((ie: any) => ie.id === me.id)
            ),
          ];

          return {
            id: reqId,
            dossierId: String(req.dossierId || dossierId),
            category: (req.category || 'tecnico') as TenderRequirement['category'],
            title:
              req.title ||
              req.name ||
              req.requirementKey ||
              'Requisito de Licitación',
            description: req.description || req.detail || '',
            isMandatory:
              req.isMandatory !== undefined ? Boolean(req.isMandatory) : true,
            dueDate: req.dueDate ? String(req.dueDate).split('T')[0] : '',
            ownerId: req.ownerId || req.assignedTo || '',
            status: req.status || 'pendiente',
            pendingId: req.pendingId,
            evidence: mergedEvidence,
          };
        });
    } catch {
      return [];
    }
  },

  async getDossierAnalysis(dossierId: string): Promise<DossierAnalysisConsolidado> {
    const response = await apiClient.get(`/tender_analysis/dossier/${dossierId}`, {
      skipGlobalErrorAlert: true,
    });
    const raw =
      response.data?.results?.[0] || response.data?.data || response.data || {};
    const resolvedDossierId = String(raw?.dossierId || dossierId);

    const parsedFromAnalysis: TenderExtraction[] = [];

    // Estructura real de GET /tender_analysis/dossier/:dossierId:
    // { dossierId, totalExtractions, analysis: { identificacion: {...}, calendario: {...}, economico: {...}, riesgos: [...], otros: [...] } }
    if (raw?.analysis && typeof raw.analysis === 'object') {
      for (const [catKey, entry] of Object.entries(raw.analysis)) {
        if (!entry) continue;
        const items = Array.isArray(entry) ? entry : [entry];
        for (const item of items) {
          if (
            item &&
            typeof item === 'object' &&
            (item.id ||
              item.fieldKey ||
              item.value !== undefined ||
              item.valueJson !== undefined)
          ) {
            parsedFromAnalysis.push(
              this.normalizeExtractionItem(item, resolvedDossierId, catKey)
            );
          }
        }
      }
    }

    if (parsedFromAnalysis.length === 0) {
      const rawExtractions =
        raw?.extractions ||
        raw?.tenderExtractions ||
        raw?.tender_extractions ||
        [];
      if (Array.isArray(rawExtractions)) {
        for (const ext of rawExtractions) {
          parsedFromAnalysis.push(
            this.normalizeExtractionItem(ext, resolvedDossierId, ext?.category)
          );
        }
      }
    }

    return {
      dossierId: resolvedDossierId,
      totalExtractions: Number(
        raw?.totalExtractions ?? parsedFromAnalysis.length
      ),
      analysis: raw?.analysis,
      dossier: raw?.dossier || raw?.tenderDossier || raw?.tender_dossier || null,
      documents:
        raw?.documents ||
        raw?.tenderDocuments ||
        raw?.tender_documents ||
        [],
      activeJob:
        raw?.activeJob ||
        raw?.processingJob ||
        raw?.processing_job ||
        null,
      extractions: parsedFromAnalysis,
      requirements:
        raw?.requirements ||
        raw?.tenderRequirements ||
        raw?.tender_requirements ||
        [],
      questions:
        raw?.questions ||
        raw?.tenderQuestions ||
        raw?.tender_questions ||
        [],
    };
  },

  async updateExtraction(
    extractionId: string,
    payload: { userEditedValue?: any; status: ExtractionStatus }
  ): Promise<TenderExtraction> {
    const response = await apiClient.put(`/tender_extractions/${extractionId}`, payload);
    const updated =
      response.data?.results?.[0] || response.data?.data || response.data;
    return updated;
  },

  // 4. Matriz de Requisitos, Evidencias y Sincronización CRM
  async createRequirement(payload: CreateTenderRequirementDto): Promise<TenderRequirement> {
    const cleanBody = {
      dossierId: payload.dossierId,
      category: payload.category || 'tecnico',
      title: payload.title,
      description: payload.description || payload.title,
      isMandatory: payload.isMandatory !== undefined ? Boolean(payload.isMandatory) : true,
      dueDate:
        payload.dueDate ||
        new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      ownerId: payload.ownerId,
      status: payload.status || 'pendiente',
    };
    const response = await apiClient.post('/tender_requirements', cleanBody);
    const created =
      response.data?.results?.[0] || response.data?.data || response.data;
    if (created?.id) {
      return {
        ...cleanBody,
        ...(typeof created === 'object' ? created : {}),
        id: String(created.id),
      };
    }
    const list = await this.getRequirementsByDossierId(payload.dossierId);
    return list.find((r) => r.title === payload.title) || list[0] || created;
  },

  async updateRequirementStatus(
    requirementId: string,
    status: RequirementStatus
  ): Promise<TenderRequirement> {
    const response = await apiClient.put(`/tender_requirements/${requirementId}`, {
      status,
    });
    return response.data?.results?.[0] || response.data?.data || response.data;
  },

  async deleteRequirement(requirementId: string): Promise<any> {
    const response = await apiClient.delete(`/tender_requirements/${requirementId}`);
    return response.data?.results?.[0] || response.data?.data || response.data;
  },

  async addRequirementEvidence(
    payload: CreateRequirementEvidenceDto
  ): Promise<RequirementEvidence> {
    const cleanBody = {
      requirementId: String(payload.requirementId).trim(),
      documentId: String(payload.documentId).trim(),
      pageNumber: Number(payload.pageNumber || 1),
      quoteText: String(payload.quoteText || '').trim(),
      notes: payload.notes ? String(payload.notes).trim() : '',
    };
    const response = await apiClient.post('/requirement_evidence', cleanBody);
    const created =
      response.data?.results?.[0] || response.data?.data || response.data;
    return {
      ...cleanBody,
      ...(created && typeof created === 'object' ? created : {}),
      id: String(created?.id || created?._id || `ev-${Date.now()}`),
    };
  },

  async createRequirementPending(
    requirementId: string,
    payload: CreatePendingFromRequirementDto
  ): Promise<CreatePendingFromRequirementResponse> {
    const response = await apiClient.post(
      `/tender_requirements/${requirementId}/create-pending`,
      payload
    );
    return response.data?.results?.[0] || response.data?.data || response.data;
  },

  // 5. Asistente RAG y Citas
  normalizeQuestionCitation(cit: any, questionId?: string, idx = 0): QuestionCitation {
    const pageNum = Number(cit?.page ?? cit?.pageNumber ?? 1);
    const scoreNum = Number(cit?.score ?? cit?.relevanceScore ?? 0);
    return {
      id: String(cit?.id || `${questionId || 'q'}-cit-${idx}`),
      questionId: String(cit?.questionId || questionId || ''),
      documentId: String(cit?.documentId || ''),
      filename: cit?.filename || cit?.documentFilename || '',
      page: pageNum,
      pageNumber: pageNum,
      chunkId: cit?.chunkId || '',
      excerpt: String(cit?.excerpt || cit?.quoteText || ''),
      score: scoreNum,
      relevanceScore: scoreNum,
    };
  },

  async getQuestionsByDossierId(dossierId: string): Promise<TenderQuestion[]> {
    try {
      const [qRes, citRes] = await Promise.all([
        apiClient.get('/tender_questions', {
          params: { limit: 50 },
          skipGlobalErrorAlert: true,
        }),
        apiClient
          .get('/question_citations', {
            params: { limit: 100 },
            skipGlobalErrorAlert: true,
          })
          .catch(() => ({ data: { results: [] } })),
      ]);

      const list =
        qRes.data?.results ||
        qRes.data?.data ||
        (Array.isArray(qRes.data) ? qRes.data : []);
      if (!Array.isArray(list)) return [];

      const allCitations =
        citRes.data?.results ||
        citRes.data?.data ||
        (Array.isArray(citRes.data) ? citRes.data : []);

      return list
        .filter((q: any) => q.dossierId === dossierId)
        .map((q: any) => {
          const qId = String(q.id || q.questionId || '');
          const inlineCitations = Array.isArray(q.citations) ? q.citations : [];
          const matchedCitations = Array.isArray(allCitations)
            ? allCitations.filter((c: any) => c.questionId === qId)
            : [];
          const mergedCitations = (
            inlineCitations.length > 0 ? inlineCitations : matchedCitations
          ).map((c: any, idx: number) =>
            this.normalizeQuestionCitation(c, qId, idx)
          );

          return {
            id: qId,
            questionId: qId,
            dossierId: String(q.dossierId || dossierId),
            question: String(q.question || q.query || ''),
            answer: String(q.answer || ''),
            confidence: q.confidence,
            warnings: Array.isArray(q.warnings) ? q.warnings : [],
            askedBy: q.askedBy || q.createdById || '',
            createdAt: q.createdAt || '',
            citations: mergedCitations,
          };
        });
    } catch {
      return [];
    }
  },

  async askDossierQuestion(dossierId: string, question: string): Promise<TenderQuestion> {
    const response = await apiClient.post(`/tender_analysis/question/${dossierId}`, {
      question,
    });
    const raw =
      response.data?.results?.[0] || response.data?.data || response.data || {};
    const qId = String(raw?.questionId || raw?.id || `q-${Date.now()}`);
    const rawCitations = Array.isArray(raw?.citations) ? raw.citations : [];

    return {
      id: qId,
      questionId: qId,
      dossierId,
      question: String(raw?.question || question),
      answer: String(raw?.answer || ''),
      confidence: raw?.confidence,
      warnings: Array.isArray(raw?.warnings) ? raw.warnings : [],
      createdAt: raw?.createdAt || new Date().toISOString(),
      citations: rawCitations.map((c: any, idx: number) =>
        this.normalizeQuestionCitation(c, qId, idx)
      ),
    };
  },

  // 6. Auditoría Forense (tender_audit_log)
  async getAuditLogs(dossierId: string, limit = 10): Promise<TenderAuditLog[]> {
    const response = await apiClient.get(
      `/tender_audit_log?dossierId=${encodeURIComponent(dossierId)}&limit=${limit}`,
      { skipGlobalErrorAlert: true }
    );
    const list =
      response.data?.results ||
      response.data?.data ||
      (Array.isArray(response.data) ? response.data : []);
    return Array.isArray(list) ? list : [];
  },

  async logTenderAudit(payload: CreateTenderAuditLogDto): Promise<TenderAuditLog> {
    const response = await apiClient.post('/tender_audit_log', payload);
    return response.data?.results?.[0] || response.data?.data || response.data;
  },
};
