import React, { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import {
  Calendar,
  ClipboardList,
  Eye,
  Loader2,
  Package,
  Search,
  ShoppingCart,
  X,
} from 'lucide-react';
import { DashboardLayout } from '@/shared/components/DashboardLayout';
import { PurchaseRequest } from '@/domain/licitaciones/types/purchaseRequest.types';
import { purchaseRequestService } from '@/domain/licitaciones/services/purchaseRequestService';

const STATUS_LABELS: Record<string, string> = {
  draft: 'Borrador', submitted: 'Enviada', in_review: 'En revisión',
  completed: 'Completada', cancelled: 'Cancelada',
};

const STATUS_CLASSES: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700', submitted: 'bg-blue-50 text-blue-700',
  in_review: 'bg-amber-50 text-amber-700', completed: 'bg-emerald-50 text-emerald-700',
  cancelled: 'bg-rose-50 text-rose-700',
};

const formatDate = (value?: string) => {
  if (!value) return 'Sin fecha límite';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium' }).format(parsed);
};

export default function SolicitudesComprasPage() {
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('todos');
  const [selectedRequest, setSelectedRequest] = useState<PurchaseRequest | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const loadRequests = async () => {
    setIsLoading(true);
    try {
      setRequests(await purchaseRequestService.listAll());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    purchaseRequestService.listAll().then((data) => {
      if (isMounted) setRequests(data);
    }).finally(() => {
      if (isMounted) setIsLoading(false);
    });
    return () => { isMounted = false; };
  }, []);

  const filteredRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    return requests.filter((request) => {
      if (status !== 'todos' && request.status !== status) return false;
      if (!query) return true;
      return [request.folio, request.tender_folio, request.tender_name]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [requests, search, status]);

  const openPreview = async (request: PurchaseRequest) => {
    setSelectedRequest(request);
    setIsLoadingDetail(true);
    try {
      setSelectedRequest(await purchaseRequestService.getById(request.id));
    } catch {
      // El interceptor global muestra el error; conservamos el resumen disponible.
    } finally {
      setIsLoadingDetail(false);
    }
  };

  return (
    <DashboardLayout
      title="Solicitudes a Compras"
      allowedRoles={['admin', 'licitaciones', 'licitador', 'comprador']}
      onRefresh={loadRequests}
      isRefreshing={isLoading}
    >
      <Head><title>Solicitudes a Compras | Limenka Licitaciones</title></Head>
      <div className="space-y-5">
        <div>
          <div className="flex items-center gap-2 text-blue-700 mb-1">
            <ShoppingCart className="w-4 h-4" />
            <span className="text-xs font-bold uppercase tracking-wide">Seguimiento transversal</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Solicitudes a Compras</h1>
          <p className="text-sm text-slate-500 mt-1">
            Consulta las solicitudes creadas desde cada licitación. La creación se mantiene dentro de la licitación correspondiente.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3">
          <label className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por folio o nombre de licitación..."
              className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
          </label>
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-700 outline-none">
            <option value="todos">Todos los estados</option>
            <option value="draft">Borrador</option>
            <option value="submitted">Enviada</option>
            <option value="in_review">En revisión</option>
            <option value="completed">Completada</option>
            <option value="cancelled">Cancelada</option>
          </select>
        </div>

        {isLoading ? (
          <div className="py-20 flex items-center justify-center gap-2 text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-blue-600" /> Cargando solicitudes...
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 py-16 text-center">
            <ClipboardList className="w-9 h-9 text-slate-300 mx-auto mb-3" />
            <p className="font-semibold text-slate-700">No se encontraron solicitudes</p>
            <p className="text-xs text-slate-500 mt-1">Las solicitudes se crean desde el detalle de una licitación.</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr className="text-[11px] uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-3 font-bold">Solicitud</th>
                    <th className="px-5 py-3 font-bold">Licitación</th>
                    <th className="px-5 py-3 font-bold">Estado</th>
                    <th className="px-5 py-3 font-bold">Partidas</th>
                    <th className="px-5 py-3 font-bold">Fecha límite</th>
                    <th className="px-5 py-3 font-bold text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRequests.map((request) => (
                    <tr key={request.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-4">
                        <p className="text-sm font-bold text-slate-900">{request.folio || 'Solicitud a Compras'}</p>
                        <p className="text-xs text-slate-400 mt-0.5">Creada: {formatDate(request.created_at)}</p>
                      </td>
                      <td className="px-5 py-4 max-w-[280px]">
                        <p className="text-sm font-semibold text-slate-800 truncate">
                          {request.tender_folio || request.tender_name || 'Referencia no disponible'}
                        </p>
                        {request.tender_folio && request.tender_name && (
                          <p className="text-xs text-slate-500 truncate mt-0.5">{request.tender_name}</p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold ${STATUS_CLASSES[request.status] || STATUS_CLASSES.draft}`}>
                          {STATUS_LABELS[request.status] || request.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-sm font-semibold text-slate-700">{request.items?.length || 0}</td>
                      <td className="px-5 py-4 text-xs text-slate-600">{formatDate(request.due_at)}</td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => void openPreview(request)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> Vista previa
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {selectedRequest && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex justify-end" onClick={() => setSelectedRequest(null)}>
          <aside
            className="w-full sm:w-[620px] h-full bg-slate-50 shadow-2xl flex flex-col"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="px-6 py-5 bg-white border-b border-slate-200 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-blue-600">Vista previa</p>
                <h2 className="text-xl font-bold text-slate-900 truncate mt-1">
                  {selectedRequest.folio || 'Solicitud a Compras'}
                </h2>
                <p className="text-sm text-slate-500 truncate mt-1">
                  {selectedRequest.tender_folio || selectedRequest.tender_name || 'Licitación vinculada'}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedRequest(null)} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Estado</p>
                  <span className={`inline-flex mt-2 px-2.5 py-1 rounded-full text-[10px] font-bold ${STATUS_CLASSES[selectedRequest.status] || STATUS_CLASSES.draft}`}>
                    {STATUS_LABELS[selectedRequest.status] || selectedRequest.status}
                  </span>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Fecha límite</p>
                  <p className="text-sm font-semibold text-slate-800 mt-2 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-blue-600" /> {formatDate(selectedRequest.due_at)}
                  </p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Package className="w-4 h-4 text-blue-600" /> Productos y partidas
                  </h3>
                  <span className="text-xs font-semibold text-slate-500">{selectedRequest.items?.length || 0} partida(s)</span>
                </div>

                {isLoadingDetail ? (
                  <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin text-blue-600" /> Cargando detalle...
                  </div>
                ) : !selectedRequest.items?.length ? (
                  <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                    Esta solicitud no contiene partidas para mostrar.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedRequest.items.map((item, itemIndex) => (
                      <section key={`${item.line_number}-${itemIndex}`} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                        <div className="p-4 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-wide text-blue-600">Partida {item.line_number}</p>
                            <p className="text-sm font-bold text-slate-900 mt-1">{item.description}</p>
                          </div>
                          <span className="shrink-0 text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg">
                            {item.requested_quantity} {item.requested_unit}
                          </span>
                        </div>
                        <div className="border-t border-slate-100 bg-slate-50/70 p-4">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 mb-2">Componentes</p>
                          {item.components.length === 0 ? (
                            <p className="text-xs text-slate-500">Sin componentes desglosados.</p>
                          ) : (
                            <div className="space-y-2">
                              {item.components.map((component, componentIndex) => (
                                <div key={`${component.name}-${componentIndex}`} className="rounded-xl border border-slate-200 bg-white p-3 flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-slate-800">{component.name}</p>
                                    {component.specifications && <p className="text-xs text-slate-500 mt-1">{component.specifications}</p>}
                                  </div>
                                  <span className="shrink-0 text-[11px] font-semibold text-slate-600">
                                    {component.quantity_per_item} {component.required_unit}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </section>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </DashboardLayout>
  );
}
