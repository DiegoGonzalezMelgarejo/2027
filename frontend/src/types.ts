// Tipos que devuelve la API (ver backend/.../web/dto). Las fechas llegan como "AAAA-MM-DD"
// y los montos y notas como números.

export type Rol = "COORDINADOR" | "SECRETARIA" | "CATEQUISTA";
export type EstadoPeriodo = "PLANIFICADO" | "ABIERTO" | "CERRADO";
export type EstadoInscripcion = "ACTIVO" | "RETIRADO" | "APTO" | "NO_APTO" | "RECIBIO_SACRAMENTO";
export type EstadoAsistencia = "PRESENTE" | "TARDE" | "FALTA" | "JUSTIFICADA";
export type TipoSesion = "CLASE" | "MISA" | "RETIRO" | "CONVIVENCIA";
export type MetodoPago = "EFECTIVO" | "TRANSFERENCIA";
export type RolCatequista = "TITULAR" | "AUXILIAR";

export interface LoginResp {
  token: string;
  usuario: string;
  nombreCompleto: string;
  rol: Rol;
  expiraEn: string;
}

export interface Periodo {
  id: number;
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  estado: EstadoPeriodo;
  faltasAlerta: number;
  notaMinima: number;
}

export interface Sacramento {
  id: number;
  nombre: string;
  edadMinima: number | null;
  activo: boolean;
}

export interface Requisito {
  id: number;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
}

export interface RequisitoPeriodo {
  id: number;
  periodoId: number;
  sacramentoId: number;
  requisitoId: number;
  requisito: string;
  obligatorio: boolean;
  fechaLimite: string | null;
}

export interface Cuota {
  id: number;
  numero: number;
  monto: number;
  fechaVencimiento: string | null;
}

export interface ConceptoPago {
  id: number;
  periodoId: number;
  sacramentoId: number;
  nombre: string;
  montoTotal: number;
  obligatorio: boolean;
  numeroCuotas: number;
  cuotas: Cuota[];
}

export interface Familia {
  id: number;
  nombre: string;
  direccion: string | null;
  telefono: string | null;
}

export interface Representante {
  id: number;
  familiaId: number;
  nombres: string;
  parentesco: string | null;
  telefono: string | null;
  correo: string | null;
}

export interface PrecioEspecial {
  id: number;
  familiaId: number;
  conceptoPagoId: number;
  concepto: string;
  montoNormal: number;
  montoTotal: number;
  autorizadoPor: string;
  fecha: string;
  motivo: string | null;
}

export interface Alumno {
  id: number;
  familiaId: number | null;
  familia: string | null;
  nombres: string;
  apellidos: string;
  documento: string | null;
  fechaNacimiento: string | null;
  sexo: "M" | "F" | null;
  colegio: string | null;
  parroquiaBautismo: string | null;
}

export interface Catequista {
  id: number;
  nombres: string;
  documento: string | null;
  telefono: string | null;
  correo: string | null;
  fechaIngreso: string | null;
  activo: boolean;
}

export interface Usuario {
  id: number;
  nombreUsuario: string;
  nombreCompleto: string;
  rol: Rol;
  catequistaId: number | null;
  activo: boolean;
}

export interface Grupo {
  id: number;
  periodoId: number;
  sacramentoId: number;
  sacramento: string;
  nombre: string;
  diaSemana: string | null;
  hora: string | null;
  aula: string | null;
  cupo: number | null;
  catequistas: { catequistaId: number; nombres: string; rol: RolCatequista }[];
}

export interface Inscripcion {
  id: number;
  alumnoId: number;
  alumno: string;
  periodoId: number;
  periodo: string;
  sacramentoId: number;
  sacramento: string;
  grupoId: number | null;
  grupo: string | null;
  fecha: string;
  estado: EstadoInscripcion;
  aptitudForzada: boolean | null;
  motivoForzado: string | null;
  observaciones: string | null;
  avisos: string[];
}

export interface Sesion {
  id: number;
  grupoId: number;
  fecha: string;
  tema: string | null;
  tipo: TipoSesion;
}

export interface AsistenciaFila {
  inscripcionId: number;
  alumno: string;
  estado: EstadoAsistencia | null;
  observacion: string | null;
}

export interface Trabajo {
  id: number;
  grupoId: number;
  titulo: string;
  descripcion: string | null;
  fechaEntrega: string | null;
  obligatorio: boolean;
}

export interface Nota {
  inscripcionId: number;
  alumno: string;
  nota: number | null;
  fecha: string | null;
}

export interface Documento {
  id: number;
  requisitoPeriodoId: number;
  requisito: string;
  obligatorio: boolean;
  fechaLimite: string | null;
  entregado: boolean;
  fecha: string | null;
  recibidoPor: string | null;
}

export interface Cargo {
  id: number;
  conceptoPagoId: number;
  concepto: string;
  obligatorio: boolean;
  cuota: number;
  fechaVencimiento: string | null;
  monto: number;
  precioEspecial: boolean;
  pagado: number;
  saldo: number;
  vencido: boolean;
}

export interface EstadoCuenta {
  inscripcionId: number;
  alumno: string;
  cargos: Cargo[];
  total: number;
  pagado: number;
  saldo: number;
}

export interface Pago {
  id: number;
  cargoId: number;
  monto: number;
  fecha: string;
  metodo: MetodoPago;
  numeroRecibo: string | null;
  registradoPor: string;
  saldoCargo: number;
}

export interface Aptitud {
  inscripcionId: number;
  alumnoId: number;
  alumno: string;
  grupo: string | null;
  requisitosCompletos: boolean;
  requisitosPendientes: string[];
  pagosAlDia: boolean;
  saldoPendiente: number;
  trabajosAprobados: boolean;
  promedioTrabajos: number | null;
  notaMinima: number;
  faltas: number;
  alertaFaltas: boolean;
  aptoCalculado: boolean;
  aptitudForzada: boolean | null;
  motivoForzado: string | null;
  apto: boolean;
}
