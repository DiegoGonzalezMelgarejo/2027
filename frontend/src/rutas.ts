// Cada pantalla se descarga solo cuando hace falta: un catequista en el celular usa 4 de las 20.
// El menú adelanta la descarga al pasar el cursor o el foco por un enlace (ver Layout).

export const pantallas = {
  inscripciones: () => import("./pages/Inscripciones"),
  asistencia: () => import("./pages/Asistencia"),
  trabajos: () => import("./pages/Trabajos"),
  pagos: () => import("./pages/Pagos"),
  aptitud: () => import("./pages/Aptitud"),
  alumnos: () => import("./pages/Alumnos"),
  familias: () => import("./pages/Familias"),
  catequistas: () => import("./pages/Catequistas"),
  detalleCatequista: () => import("./pages/DetalleCatequista"),
  usuarios: () => import("./pages/Usuarios"),
  periodos: () => import("./pages/Periodos"),
  detallePeriodo: () => import("./pages/DetallePeriodo"),
  sacramentos: () => import("./pages/Sacramentos"),
  grupos: () => import("./pages/Grupos"),
  detalleGrupo: () => import("./pages/DetalleGrupo"),
  requisitos: () => import("./pages/Requisitos"),
  conceptos: () => import("./pages/Conceptos"),
};

/** Adelanta la descarga de la pantalla de una ruta. Si falla no pasa nada: se reintenta al entrar. */
export function precargar(ruta: string) {
  const cargar = pantallas[ruta.slice(1) as keyof typeof pantallas];
  if (cargar) cargar().catch(() => {});
}
