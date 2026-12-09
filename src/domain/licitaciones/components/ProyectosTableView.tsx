import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  DollarSign,
  Eye,
  FolderOpen,
  Sparkles,
  User,
} from 'lucide-react';
import { LicitacionProject } from '../types/licitacion.types';
import { getPhaseMeta } from './ProjectPreviewPanel';
import { getAlertStyle, getMostUrgentAlert } from '../utils/dateAlerts';

interface ProyectosTableViewProps {
  projects: LicitacionProject[];
  selectedProjectId: string | null;
  onSelectProject: (project: LicitacionProject) => void;
  onOpenExpedienteModal: (project: LicitacionProject) => void;
  onMovePhase: (projectId: string, currentPhase: string) => void;
}

export const ProyectosTableView: React.FC<ProyectosTableViewProps> = ({
  projects,
  selectedProjectId,
  onSelectProject,
  onOpenExpedienteModal,
  onMovePhase,
}) => {
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(val);

  if (projects.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center">
        <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center mx-auto mb-3">
          <FolderOpen className="w-6 h-6" />
        </div>
        <h3 className="text-base font-semibold text-slate-800">
          No se encontraron proyectos
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-sm mx-auto">
          Intenta ajustar el término de búsqueda o cambiar el filtro de etapa.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-slate-600">
          <thead className="bg-slate-50/90 text-[11px] uppercase tracking-wider text-slate-500 font-semibold border-b border-slate-200/80">
            <tr>
              <th className="py-3.5 px-4">Proyecto / Folio</th>
              <th className="py-3.5 px-3">Entidad</th>
              <th className="py-3.5 px-3">Etapa</th>
              <th className="py-3.5 px-3 text-right">Presupuesto</th>
              <th className="py-3.5 px-3">Cierre / Responsable</th>
              <th className="py-3.5 px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {projects.map((prj) => {
              const isSelected = selectedProjectId === prj.id;
              const phaseMeta = getPhaseMeta(prj.phaseName);
              const topAlert = getMostUrgentAlert(prj);
              const topAlertStyle = topAlert
                ? getAlertStyle(topAlert.severity)
                : null;

              return (
                <tr
                  key={prj.id}
                  onClick={() => onSelectProject(prj)}
                  className={`transition-colors group cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50/70'
                      : 'hover:bg-slate-50/80'
                  }`}
                >
                  {/* Proyecto y Folio */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-start gap-2.5">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                          isSelected
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-blue-50 text-blue-600 group-hover:bg-blue-100'
                        }`}
                      >
                        <Eye className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-blue-600 bg-blue-50/80 px-1.5 py-0.5 rounded">
                            {prj.folio || `PRJ-${prj.id.slice(0, 6)}`}
                          </span>
                          {prj.character && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 capitalize">
                              {prj.character}
                            </span>
                          )}
                          {isSelected && (
                            <span className="text-[10px] font-bold text-blue-700">
                              • En vista previa
                            </span>
                          )}
                        </div>
                        <p
                          className={`font-semibold text-xs sm:text-sm leading-snug line-clamp-1 max-w-[260px] mt-1 transition-colors ${
                            isSelected
                              ? 'text-blue-900'
                              : 'text-slate-900 group-hover:text-blue-600'
                          }`}
                          title={prj.name}
                        >
                          {prj.name}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* Entidad */}
                  <td className="py-3.5 px-3 whitespace-nowrap">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 text-xs text-slate-700 font-medium">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span
                          className="max-w-[180px] truncate"
                          title={prj.institution || prj.prospectName}
                        >
                          {prj.institution || prj.prospectName || 'Entidad Pública'}
                        </span>
                      </div>
                      {prj.businessName &&
                        prj.businessName !== prj.institution && (
                          <p
                            className="text-[11px] text-slate-400 truncate max-w-[180px] pl-5"
                            title={prj.businessName}
                          >
                            {prj.businessName}
                          </p>
                        )}
                    </div>
                  </td>

                  {/* Etapa */}
                  <td className="py-3.5 px-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${phaseMeta.badgeClass}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${phaseMeta.dotClass}`} />
                      {phaseMeta.label}
                    </span>
                  </td>

                  {/* Presupuesto */}
                  <td className="py-3.5 px-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-0.5 font-bold text-xs sm:text-sm text-slate-900">
                      <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{formatCurrency(prj.amount)}</span>
                    </div>
                  </td>

                  {/* Fecha y Responsable */}
                  <td className="py-3.5 px-3 whitespace-nowrap">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1 text-xs text-slate-600">
                        <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>
                          {prj.presentationDate || prj.expectedDate || 'Sin fecha'}
                        </span>
                      </div>
                      {topAlert && topAlertStyle && (
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${topAlertStyle.badgeClass}`}
                        >
                          <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                          <span>{topAlert.shortText}</span>
                        </span>
                      )}
                      <div className="flex items-center gap-1 text-[11px] text-slate-400">
                        <User className="w-3 h-3 shrink-0" />
                        <span className="max-w-[120px] truncate">
                          {prj.assignedTo || 'Responsable'}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Acciones */}
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenExpedienteModal(prj);
                        }}
                        title="Abrir modal para agregar o gestionar Expediente IA"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-[11px] transition-colors cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Expediente IA</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onMovePhase(prj.id, prj.phaseName);
                        }}
                        title="Avanzar a la siguiente etapa"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
