import { toast } from 'sonner';

export interface FormattedError {
  title: string;
  description: string;
  statusCode?: number;
}

const TECHNICAL_PATTERNS = [
  /^request failed with status code \d+/i,
  /^internal server error$/i,
  /^bad request$/i,
  /^forbidden$/i,
  /^unauthorized$/i,
  /^not found$/i,
  /^unprocessable entity$/i,
  /^service unavailable$/i,
  /^bad gateway$/i,
  /^gateway timeout$/i,
  /^network error$/i,
  /^<!doctype/i,
  /^<html/i,
  /sequelize/i,
  /syntaxerror/i,
  /typeerror/i,
  /econnrefused/i,
  /enotfound/i,
];

interface ActionContextRule {
  pattern: RegExp;
  get?: string;
  post?: string;
  put?: string;
  patch?: string;
  delete?: string;
  fallback: string;
}

const ACTION_CONTEXT_RULES: ActionContextRule[] = [
  {
    pattern: /\/files\/fileupload/i,
    post: 'subir el archivo',
    fallback: 'subir el archivo',
  },
  {
    pattern: /\/documents/i,
    get: 'cargar los documentos',
    post: 'guardar el documento',
    delete: 'eliminar el documento',
    fallback: 'gestionar el documento',
  },
  {
    pattern: /\/trackings/i,
    get: 'cargar los seguimientos',
    post: 'registrar el seguimiento',
    put: 'actualizar el seguimiento',
    delete: 'eliminar el seguimiento',
    fallback: 'gestionar los seguimientos',
  },
  {
    pattern: /\/productsoportunities/i,
    get: 'cargar los productos de la oportunidad',
    post: 'agregar el producto',
    fallback: 'consultar los productos',
  },
  {
    pattern: /\/tenders/i,
    get: 'cargar las licitaciones',
    post: 'crear la licitación',
    put: 'actualizar la licitación',
    patch: 'actualizar la licitación',
    delete: 'eliminar la licitación',
    fallback: 'gestionar las licitaciones',
  },
  {
    pattern: /\/marketstudies/i,
    get: 'cargar los estudios de mercado',
    post: 'crear el estudio de mercado',
    put: 'actualizar el estudio de mercado',
    patch: 'actualizar el estudio de mercado',
    delete: 'eliminar el estudio de mercado',
    fallback: 'gestionar los estudios de mercado',
  },
  {
    pattern: /\/oportunities/i,
    get: 'cargar los proyectos',
    post: 'crear el proyecto',
    put: 'actualizar el proyecto',
    patch: 'actualizar el proyecto',
    delete: 'eliminar el proyecto',
    fallback: 'gestionar los proyectos',
  },
  {
    pattern: /\/products/i,
    get: 'cargar el catálogo de productos',
    fallback: 'consultar los productos',
  },
  {
    pattern: /\/orders/i,
    get: 'cargar las órdenes',
    post: 'crear la orden',
    fallback: 'consultar las órdenes',
  },
  {
    pattern: /\/pendings/i,
    get: 'cargar los pendientes',
    post: 'crear el pendiente',
    fallback: 'gestionar los pendientes',
  },
  {
    pattern: /\/tender_documents/i,
    get: 'cargar los pliegos del expediente',
    post: 'cargar el pliego',
    delete: 'eliminar el pliego',
    fallback: 'gestionar los pliegos',
  },
  {
    pattern: /\/tender_analysis/i,
    get: 'consultar el análisis IA',
    post: 'iniciar el análisis IA',
    fallback: 'procesar el análisis IA',
  },
  {
    pattern: /\/tender_extractions/i,
    get: 'cargar las extracciones IA',
    put: 'actualizar la extracción',
    patch: 'actualizar la extracción',
    fallback: 'gestionar las extracciones IA',
  },
  {
    pattern: /\/tender_requirements/i,
    get: 'cargar los requisitos',
    post: 'registrar el requisito',
    put: 'actualizar el requisito',
    patch: 'actualizar el requisito',
    delete: 'eliminar el requisito',
    fallback: 'gestionar los requisitos',
  },
  {
    pattern: /\/tender_questions/i,
    post: 'consultar al asistente IA',
    fallback: 'consultar al asistente IA',
  },
  {
    pattern: /\/tender_dossiers/i,
    get: 'cargar el expediente IA',
    post: 'crear el expediente IA',
    delete: 'eliminar el expediente IA',
    fallback: 'gestionar el expediente IA',
  },
  {
    pattern: /\/auth\/login/i,
    post: 'iniciar sesión',
    fallback: 'iniciar sesión',
  },
  {
    pattern: /\/users/i,
    get: 'cargar los usuarios',
    post: 'crear el usuario',
    put: 'actualizar el usuario',
    delete: 'eliminar el usuario',
    fallback: 'gestionar usuarios',
  },
  {
    pattern: /\/filetypes|\/actions/i,
    get: 'cargar el catálogo de opciones',
    fallback: 'cargar las opciones',
  },
];

function resolveActionLabel(error: any, customAction?: string): string {
  if (customAction?.trim()) return customAction.trim();

  const url = String(error?.config?.url || '');
  const method = String(error?.config?.method || 'get').toLowerCase() as
    | 'get'
    | 'post'
    | 'put'
    | 'patch'
    | 'delete';

  for (const rule of ACTION_CONTEXT_RULES) {
    if (rule.pattern.test(url)) {
      return rule[method] || rule.fallback;
    }
  }

  switch (method) {
    case 'post':
      return 'guardar la información';
    case 'put':
    case 'patch':
      return 'actualizar la información';
    case 'delete':
      return 'eliminar el registro';
    default:
      return 'cargar la información';
  }
}

function extractHumanServerMessage(data: any): string | null {
  if (!data) return null;

  let candidate: string | null = null;

  if (typeof data === 'string') {
    candidate = data.trim();
  } else if (Array.isArray(data?.errors) && data.errors.length > 0) {
    const joined = data.errors
      .map((item: any) =>
        typeof item === 'string'
          ? item
          : item?.message || item?.msg || item?.detail || ''
      )
      .filter(Boolean)
      .join('. ');
    if (joined) candidate = joined;
  } else {
    const raw =
      data?.userMessage ||
      data?.message ||
      data?.detail ||
      (typeof data?.error === 'string' ? data.error : data?.error?.message);
    if (typeof raw === 'string') {
      candidate = raw.trim();
    }
  }

  if (!candidate || candidate.length > 260) return null;

  // Traducir mensajes breves frecuentes en inglés a español claro
  const lower = candidate.toLowerCase();
  if (lower.includes('jwt expired') || lower.includes('token expired')) {
    return 'Tu sesión ha expirado. Vuelve a iniciar sesión para continuar.';
  }
  if (lower.includes('invalid token') || lower.includes('no token')) {
    return 'Tu sesión no es válida. Por favor inicia sesión nuevamente.';
  }
  if (lower.includes('duplicate') || lower.includes('already exists')) {
    return 'Ya existe un registro con estos mismos datos.';
  }
  if (lower.includes('permission') || lower.includes('not allowed')) {
    return 'Tu usuario no cuenta con permisos habilitados para esta operación.';
  }

  // Filtrar mensajes técnicos crudos (status code, stack traces, HTML, nombres de ORM)
  if (TECHNICAL_PATTERNS.some((rx) => rx.test(candidate as string))) {
    return null;
  }

  return candidate;
}

/**
 * Traduce y formatea cualquier error de red o de API a un mensaje claro y específico en español,
 * evitando mostrar códigos técnicos crudos (400, 403, 500) al usuario final.
 */
export function parseApiError(
  error: any,
  customAction?: string
): FormattedError {
  const actionLabel = resolveActionLabel(error, customAction);

  // 1. Error de Timeout (La petición tardó más de 30s)
  if (error?.code === 'ECONNABORTED' || error?.message?.includes('timeout')) {
    return {
      title: `Tiempo de espera agotado al ${actionLabel}`,
      description:
        'El servidor tardó más de lo habitual en responder. Por favor intenta nuevamente.',
    };
  }

  // 2. Error de Red (sin internet, CORS, servidor caído) o error de validación local
  if (error?.message === 'Network Error' || !error?.response) {
    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      return {
        title: 'Sin conexión a Internet',
        description:
          'Parece que no tienes acceso a la red. Revisa tu conexión e intenta de nuevo.',
      };
    }

    // Si es un Error lanzado manualmente con mensaje claro (no de Axios)
    const manualMsg =
      typeof error?.message === 'string' &&
      !TECHNICAL_PATTERNS.some((rx) => rx.test(error.message))
        ? error.message.trim()
        : null;

    if (manualMsg && !error?.isAxiosError) {
      return {
        title: `No se pudo ${actionLabel}`,
        description: manualMsg,
      };
    }

    return {
      title: 'Sin conexión con el servidor',
      description: `No fue posible ${actionLabel} en este momento. Verifica tu conexión o intenta nuevamente en unos segundos.`,
    };
  }

  const status = error.response?.status;
  const data = error.response?.data;
  const serverMessage = extractHumanServerMessage(data);
  const isLoginRoute = String(error?.config?.url || '').includes('auth/login');

  switch (status) {
    case 400:
      return {
        title: `No se pudo ${actionLabel}`,
        description:
          serverMessage ||
          'Algunos datos son inválidos o faltan campos obligatorios. Revisa la información e intenta de nuevo.',
        statusCode: 400,
      };

    case 401:
      if (isLoginRoute) {
        return {
          title: 'Credenciales incorrectas',
          description:
            serverMessage ||
            'El correo o la contraseña no son válidos. Verifica tus datos de acceso.',
          statusCode: 401,
        };
      }
      return {
        title: 'Tu sesión ha expirado',
        description:
          serverMessage ||
          'Por seguridad necesitas iniciar sesión nuevamente para continuar.',
        statusCode: 401,
      };

    case 403:
      return {
        title: `Sin permisos para ${actionLabel}`,
        description:
          serverMessage ||
          'Tu cuenta o rol actual no tiene autorización para realizar esta acción. Si la necesitas, solicítala a un administrador.',
        statusCode: 403,
      };

    case 404:
      return {
        title: 'Información no disponible',
        description:
          serverMessage ||
          `No se encontró el registro necesario para ${actionLabel}. Es posible que haya sido eliminado o movido.`,
        statusCode: 404,
      };

    case 409:
      return {
        title: 'Registro duplicado',
        description:
          serverMessage ||
          `No se pudo ${actionLabel} porque ya existe un registro igual.`,
        statusCode: 409,
      };

    case 413:
      return {
        title: 'Archivo demasiado grande',
        description:
          'El archivo supera el tamaño máximo permitido. Intenta con un archivo más ligero.',
        statusCode: 413,
      };

    case 422:
      return {
        title: 'Revisa los campos capturados',
        description:
          serverMessage ||
          `Faltan datos válidos para ${actionLabel}. Verifica los campos marcados.`,
        statusCode: 422,
      };

    case 429:
      return {
        title: 'Demasiadas solicitudes',
        description:
          'Has realizado varios intentos seguidos. Espera unos segundos y vuelve a intentarlo.',
        statusCode: 429,
      };

    case 500:
    case 502:
    case 503:
    case 504:
      return {
        title: `No se pudo ${actionLabel}`,
        description:
          serverMessage ||
          `Ocurrió un inconveniente temporal en el servidor al intentar ${actionLabel}. Por favor intenta nuevamente en unos momentos.`,
        statusCode: status,
      };

    default:
      return {
        title: `No se pudo ${actionLabel}`,
        description:
          serverMessage ||
          'Ocurrió un problema inesperado al procesar tu solicitud. Intenta nuevamente.',
        statusCode: status,
      };
  }
}

/**
 * Muestra una alerta toast clara y amigable basada en el error capturado.
 * Evita duplicar toasts si el interceptor global ya notificó este mismo error.
 */
export function notifyApiError(
  error: any,
  customAction?: string
): FormattedError {
  const formatted = parseApiError(error, customAction);

  if (error && typeof error === 'object') {
    if (error._alreadyNotified) {
      return formatted;
    }
    error._alreadyNotified = true;
  }

  toast.error(formatted.title, {
    description: formatted.description,
    duration: 5500,
  });

  return formatted;
}

export { toast };
