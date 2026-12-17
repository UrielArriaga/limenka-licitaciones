import React, { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Loader2,
  PackagePlus,
  Plus,
  RefreshCw,
  Send,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from '@/lib/alerts';
import { LicitacionProject, OportunityProductItem } from '../types/licitacion.types';
import {
  CreatePurchaseRequestInput,
  PurchaseRequest,
  PurchaseRequestItemInput,
} from '../types/purchaseRequest.types';
import { licitacionesService } from '../services/licitacionesService';
import { purchaseRequestService } from '../services/purchaseRequestService';

interface PurchaseRequestsSectionProps {
  project: LicitacionProject;
}

const STATUS_LABELS: Record<string, string> = {
  draft: 'Borrador',
  submitted: 'Enviada a Compras',
  in_review: 'En revisión',
  completed: 'Completada',
  cancelled: 'Cancelada',
};

const STATUS_CLASSES: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700',
  submitted: 'bg-blue-50 text-blue-700',
  in_review: 'bg-amber-50 text-amber-700',
  completed: 'bg-emerald-50 text-emerald-700',
  cancelled: 'bg-rose-50 text-rose-700',
};

const newManualItem = (lineNumber: number): PurchaseRequestItemInput => ({
  line_number: String(lineNumber),
  description: '',
  requested_quantity: 1,
  requested_unit: 'pieza',
  components: [
    {
      name: '',
      specifications: '',
      quantity_per_item: 1,
      required_unit: 'pieza',
    },
  ],
});

const mapProductToItem = (
  product: OportunityProductItem,
  index: number
): PurchaseRequestItemInput => ({
  line_number: String(index + 1),
  product_opportunity_id: product.id,
  description: product.name,
  requested_quantity: product.quantity || 1,
  requested_unit: product.unit || 'pieza',
  components: [
    {
      name: product.name,
      specifications: product.description || product.note || '',
      quantity_per_item: 1,
      required_unit: product.unit || 'pieza',
    },
  ],
});

const formatDate = (value?: string) => {
  if (!value) return 'Sin fecha límite';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium' }).format(parsed);
};

export const PurchaseRequestsSection: React.FC<PurchaseRequestsSectionProps> = ({
  project,
}) => {
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const loadRequests = async () => {
    setIsLoading(true);
    try {
      setRequests(await purchaseRequestService.listByTender(project.id));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    purchaseRequestService
      .listByTender(project.id)
      .then((data) => {
        if (isMounted) setRequests(data);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [project.id]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-blue-600" />
            Solicitudes a Compras
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Vinculadas directamente a {project.folio || project.name}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadRequests()}
            disabled={isLoading}
            className="p-2 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-blue-600 disabled:opacity-50 cursor-pointer"
            title="Actualizar solicitudes"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nueva solicitud
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
          Cargando solicitudes...
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <ClipboardList className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">Sin solicitudes a Compras</p>
          <p className="text-xs text-slate-500 mt-1">
            Crea la primera solicitud usando las partidas de esta licitación.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {requests.map((request) => (
            <div
              key={request.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  {request.folio || 'Solicitud a Compras'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {request.items?.length || 0} partida(s) · Límite: {formatDate(request.due_at)}
                </p>
              </div>
              <span
                className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                  STATUS_CLASSES[request.status] || STATUS_CLASSES.draft
                }`}
              >
                {STATUS_LABELS[request.status] || request.status}
              </span>
            </div>
          ))}
        </div>
      )}

      {isModalOpen && (
        <CreatePurchaseRequestModal
          project={project}
          onClose={() => setIsModalOpen(false)}
          onCreated={(created) => {
            setRequests((current) => [created, ...current]);
            setIsModalOpen(false);
          }}
        />
      )}
    </div>
  );
};

interface CreatePurchaseRequestModalProps {
  project: LicitacionProject;
  onClose: () => void;
  onCreated: (request: PurchaseRequest) => void;
}

const CreatePurchaseRequestModal: React.FC<CreatePurchaseRequestModalProps> = ({
  project,
  onClose,
  onCreated,
}) => {
  const [items, setItems] = useState<PurchaseRequestItemInput[]>([newManualItem(1)]);
  const [dueAt, setDueAt] = useState('');
  const [submitNow, setSubmitNow] = useState(true);
  const [isImporting, setIsImporting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const idempotencyKeyRef = useRef(crypto.randomUUID());

  const validItems = useMemo(
    () =>
      items.every(
        (item) =>
          item.line_number.trim() &&
          item.description.trim() &&
          item.requested_quantity > 0 &&
          item.requested_unit.trim() &&
          item.components.length > 0 &&
          item.components.every(
            (component) =>
              component.name.trim() &&
              component.quantity_per_item > 0 &&
              component.required_unit.trim()
          )
      ),
    [items]
  );

  const importProducts = async () => {
    if (!project.oportunityId) {
      toast.warning('Esta licitación no tiene una oportunidad vinculada');
      return;
    }
    setIsImporting(true);
    try {
      const result = await licitacionesService.getProductsByOportunityId({
        oportunityId: project.oportunityId,
        page: 1,
        limit: 100,
      });
      if (result.results.length === 0) {
        toast.info('No hay productos vinculados para importar');
        return;
      }
      setItems(result.results.map(mapProductToItem));
      toast.success(`${result.results.length} partida(s) importadas`);
    } finally {
      setIsImporting(false);
    }
  };

  const updateItem = (index: number, patch: Partial<PurchaseRequestItemInput>) => {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item
      )
    );
  };

  const updateComponent = (
    itemIndex: number,
    componentIndex: number,
    patch: Partial<PurchaseRequestItemInput['components'][number]>
  ) => {
    setItems((current) =>
      current.map((item, currentItemIndex) =>
        currentItemIndex !== itemIndex
          ? item
          : {
              ...item,
              components: item.components.map((component, currentComponentIndex) =>
                currentComponentIndex === componentIndex
                  ? { ...component, ...patch }
                  : component
              ),
            }
      )
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!validItems) {
      toast.warning('Completa todas las partidas y componentes');
      return;
    }
    const payload: CreatePurchaseRequestInput = {
      tender_id: project.id,
      submit: submitNow,
      due_at: dueAt ? new Date(dueAt).toISOString() : undefined,
      items,
    };

    setIsSaving(true);
    try {
      const created = await purchaseRequestService.create(
        payload,
        idempotencyKeyRef.current
      );
      toast.success(
        submitNow ? 'Solicitud enviada a Compras' : 'Borrador guardado',
        { description: `Vinculada a ${project.folio || project.name}.` }
      );
      onCreated(created);
    } catch {
      // El interceptor global presenta el detalle del backend. La llave se conserva para reintentar.
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-60 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Solicitud a Compras</h2>
            <p className="text-xs text-slate-500 mt-1">
              Licitación: <strong>{project.folio || project.name}</strong>
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-2 text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 flex gap-2 text-xs text-blue-800">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Esta solicitud quedará vinculada automáticamente a la licitación
              <strong> {project.folio || project.number || project.name}</strong>.
              No se puede cambiar de licitación desde este formulario.
            </span>
          </div>

          <label className="block max-w-sm space-y-1.5">
            <span className="text-xs font-semibold text-slate-700">Fecha límite para cotizar</span>
            <input
              type="datetime-local"
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Partidas solicitadas</h3>
              <p className="text-xs text-slate-500">Cada partida debe tener al menos un componente.</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void importProducts()}
                disabled={isImporting || !project.oportunityId}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {isImporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <PackagePlus className="w-4 h-4" />}
                Importar productos
              </button>
              <button
                type="button"
                onClick={() => setItems((current) => [...current, newManualItem(current.length + 1)])}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Partida
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {items.map((item, itemIndex) => (
              <div key={`${item.product_opportunity_id || 'manual'}-${itemIndex}`} className="rounded-2xl border border-slate-200 p-4 space-y-4">
                <div className="grid grid-cols-12 gap-3">
                  <input
                    value={item.line_number}
                    onChange={(event) => updateItem(itemIndex, { line_number: event.target.value })}
                    placeholder="#"
                    className="col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <input
                    value={item.description}
                    onChange={(event) => updateItem(itemIndex, { description: event.target.value })}
                    placeholder="Descripción de la partida"
                    className="col-span-10 sm:col-span-5 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <input
                    type="number"
                    min="0.0001"
                    step="any"
                    value={item.requested_quantity}
                    onChange={(event) => updateItem(itemIndex, { requested_quantity: Number(event.target.value) })}
                    className="col-span-5 sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    title="Cantidad solicitada"
                  />
                  <input
                    value={item.requested_unit}
                    onChange={(event) => updateItem(itemIndex, { requested_unit: event.target.value })}
                    placeholder="Unidad"
                    className="col-span-5 sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setItems((current) => current.filter((_, index) => index !== itemIndex))}
                    disabled={items.length === 1}
                    className="col-span-2 sm:col-span-1 p-2 text-rose-500 disabled:text-slate-300 cursor-pointer"
                    title="Eliminar partida"
                  >
                    <Trash2 className="w-4 h-4 mx-auto" />
                  </button>
                </div>

                <div className="pl-3 border-l-2 border-blue-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Componentes</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateItem(itemIndex, {
                          components: [
                            ...item.components,
                            { name: '', specifications: '', quantity_per_item: 1, required_unit: item.requested_unit || 'pieza' },
                          ],
                        })
                      }
                      className="text-xs font-semibold text-blue-600 cursor-pointer"
                    >
                      + Agregar componente
                    </button>
                  </div>
                  {item.components.map((component, componentIndex) => (
                    <div key={componentIndex} className="grid grid-cols-12 gap-2 rounded-xl bg-slate-50 p-3">
                      <input
                        value={component.name}
                        onChange={(event) => updateComponent(itemIndex, componentIndex, { name: event.target.value })}
                        placeholder="Nombre del componente"
                        className="col-span-12 sm:col-span-4 px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                      <input
                        value={component.specifications || ''}
                        onChange={(event) => updateComponent(itemIndex, componentIndex, { specifications: event.target.value })}
                        placeholder="Especificaciones"
                        className="col-span-12 sm:col-span-4 px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                      <input
                        type="number"
                        min="0.0001"
                        step="any"
                        value={component.quantity_per_item}
                        onChange={(event) => updateComponent(itemIndex, componentIndex, { quantity_per_item: Number(event.target.value) })}
                        className="col-span-5 sm:col-span-1 px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                        title="Cantidad por partida"
                      />
                      <input
                        value={component.required_unit}
                        onChange={(event) => updateComponent(itemIndex, componentIndex, { required_unit: event.target.value })}
                        placeholder="Unidad"
                        className="col-span-5 sm:col-span-2 px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                      <button
                        type="button"
                        disabled={item.components.length === 1}
                        onClick={() => updateItem(itemIndex, { components: item.components.filter((_, index) => index !== componentIndex) })}
                        className="col-span-2 sm:col-span-1 text-rose-500 disabled:text-slate-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 mx-auto" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {!validItems && (
            <div className="flex items-center gap-2 text-xs text-amber-700">
              <AlertCircle className="w-4 h-4" /> Completa los campos obligatorios antes de guardar.
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={submitNow} onChange={(event) => setSubmitNow(event.target.checked)} className="accent-blue-600" />
            Enviar inmediatamente a Compras
          </label>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2.5 text-sm font-semibold text-slate-600 cursor-pointer">Cancelar</button>
            <button
              type="submit"
              disabled={isSaving || !validItems}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : submitNow ? <Send className="w-4 h-4" /> : <ClipboardList className="w-4 h-4" />}
              {submitNow ? 'Enviar a Compras' : 'Guardar borrador'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
