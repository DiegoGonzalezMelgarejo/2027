import type { Aptitud, AsistenciaGrupo, EstadoAsistencia, Grupo } from "./types";

// Cuentas de un grupo que comparten su detalle y el del catequista.

/** Una fila por alumno, aunque prepare varios sacramentos. La asistencia va en la inscripción que lleva el grupo. */
export interface Asistente {
  alumnoId: number;
  alumno: string;
  faltas: number;
  alerta: boolean;
  marcas: Map<number, EstadoAsistencia>;
}

export function asistentes({ reporte, asistencia }: { reporte: Aptitud[]; asistencia: AsistenciaGrupo }): Asistente[] {
  const alumnos = new Map<number, Asistente>();
  const porInscripcion = new Map<number, Asistente>();
  for (const a of reporte) {
    let x = alumnos.get(a.alumnoId);
    if (!x) alumnos.set(a.alumnoId, (x = { alumnoId: a.alumnoId, alumno: a.alumno, faltas: a.faltas, alerta: a.alertaFaltas, marcas: new Map() }));
    porInscripcion.set(a.inscripcionId, x);
  }
  for (const m of asistencia.marcas) porInscripcion.get(m.inscripcionId)?.marcas.set(m.sesionId, m.estado);
  return [...alumnos.values()];
}

export const asistio = (e: EstadoAsistencia | undefined) => e === "PRESENTE" || e === "TARDE";

/** Porcentaje de las listas tomadas en que estuvo presente, a tiempo o tarde. */
export function porcentaje(marcas: EstadoAsistencia[]) {
  return marcas.length === 0 ? "—" : `${Math.round((marcas.filter(asistio).length / marcas.length) * 100)} %`;
}

export const horario = (g: Grupo) => [g.diaSemana, g.hora?.slice(0, 5)].filter(Boolean).join(" ") || "—";
