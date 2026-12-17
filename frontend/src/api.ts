// Cliente de la API REST. Agrega el token JWT y convierte los errores (ProblemDetail) en mensajes legibles.

const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "") + "/api";
const CLAVE_TOKEN = "catequesis.token";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let alExpirar: () => void = () => {};

/** La capa de autenticación registra aquí qué hacer cuando el servidor responde 401. */
export function alSesionExpirada(fn: () => void) {
  alExpirar = fn;
}

export function guardarToken(token: string | null) {
  if (token) localStorage.setItem(CLAVE_TOKEN, token);
  else localStorage.removeItem(CLAVE_TOKEN);
}

export function leerToken() {
  return localStorage.getItem(CLAVE_TOKEN);
}

type Params = Record<string, string | number | boolean | null | undefined>;

function url(ruta: string, params?: Params) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params ?? {})) {
    if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  }
  const s = q.toString();
  return BASE + ruta + (s ? `?${s}` : "");
}

async function pedir<T>(metodo: string, ruta: string, cuerpo?: unknown, params?: Params): Promise<T> {
  const headers: Record<string, string> = {};
  const token = leerToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cuerpo !== undefined) headers["Content-Type"] = "application/json";

  let resp: Response;
  try {
    resp = await fetch(url(ruta, params), {
      method: metodo,
      headers,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ApiError(0, "No se pudo conectar con el servidor");
  }

  if (resp.status === 401 && token) {
    alExpirar();
    throw new ApiError(401, "La sesión expiró. Vuelva a ingresar.");
  }
  if (!resp.ok) {
    let mensaje = `Error ${resp.status}`;
    try {
      const p = await resp.json();
      mensaje = p.detail || p.message || p.title || mensaje;
    } catch {
      /* respuesta sin cuerpo JSON */
    }
    throw new ApiError(resp.status, mensaje);
  }
  if (resp.status === 204) return undefined as T;
  const texto = await resp.text();
  return (texto ? JSON.parse(texto) : undefined) as T;
}

export const api = {
  get: <T>(ruta: string, params?: Params) => pedir<T>("GET", ruta, undefined, params),
  post: <T>(ruta: string, cuerpo?: unknown, params?: Params) => pedir<T>("POST", ruta, cuerpo, params),
  put: <T>(ruta: string, cuerpo?: unknown, params?: Params) => pedir<T>("PUT", ruta, cuerpo, params),
  patch: <T>(ruta: string, params?: Params) => pedir<T>("PATCH", ruta, undefined, params),
  del: <T>(ruta: string) => pedir<T>("DELETE", ruta),
};
