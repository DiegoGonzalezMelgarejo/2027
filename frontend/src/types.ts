// Tipos que devuelve la API (ver backend/.../web/dto). Las fechas llegan como "AAAA-MM-DD"
// y los montos y notas como números.

export type Rol = "COORDINADOR" | "SECRETARIA" | "CATEQUISTA";
export type EstadoPeriodo = "PLANIFICADO" | "ABIERTO" | "CERRADO";
export type EstadoInscripcion = "ACTIVO" | "RETIRADO" | "APTO" | "NO_APTO" | "RECIBIO_SACRAMENTO";
export type EstadoAsistencia = "PRESENTE" | "TARDE" | "FALTA" | "JUSTIFICADA";
export type TipoSesion = "CLASE" | "MISA" | "RETIRO" | "CONVIVENCIA";
export type TipoSacramento = "OTRO" | "BAUTISMO" | "COMUNION" | "CONFIRMACION" | "MATRIMONIO";
export type TipoDocumento = "RC" | "TI" | "CC" | "CE" | "PPT" | "PAS";
export type TipoPadrino = "PADRINO" | "MADRINA";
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
  tipo: TipoSacramento;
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
  vigenciaDias: number | null;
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
  tipoDocumento: TipoDocumento | null;
  documento: string | null;
  fechaNacimiento: string | null;
  lugarNacimiento: string | null;
  sexo: "M" | "F" | null;
  colegio: string | null;
  nombrePadre: string | null;
  nombreMadre: string | null;
}

export interface Padrino {
  tipo: TipoPadrino;
  nombres: string;
  documento: string | null;
  telefono: string | null;
  fechaNacimiento: string | null;
  confirmado: boolean;
}

/** Datos de un sacramento del alumno, recibido aquí o en otra parroquia. */
export interface Ficha {
  alumnoId: number;
  sacramentoId: number;
  sacramento: string;
  tipo: TipoSacramento;
  recibido: boolean;
  fecha: string | null;
  parroquia: string | null;
  ciudad: string | null;
  diocesis: string | null;
  ministro: string | null;
  libro: string | null;
  folio: string | null;
  numero: string | null;
  fechaConfesion: string | null;
  fechaAvisoBautismo: string | null;
  observaciones: string | null;
  padrinos: Padrino[];
  inscripcionId: number | null;
  periodo: string | null;
  faltantes: string[];
  avisos: string[];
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
  /** Sacramento del grupo al que va: el mayor de los que prepara en el periodo. */
  grupoSacramentoId: number;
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

/** Asistencia de todo el grupo: sesiones de la más reciente a la más antigua, sus alumnos vigentes y las marcas de ellos. */
export interface AsistenciaGrupo {
  sesiones: Sesion[];
  /** `inscrito`: desde cuándo está inscrito. `faltas`: sin justificar en todo el periodo. */
  alumnos: { inscripcionId: number; inscrito: string; faltas: number }[];
  marcas: { sesionId: number; inscripcionId: number; estado: EstadoAsistencia }[];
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
  vigenciaDias: number | null;
  entregado: boolean;
  noAplica: boolean;
  fecha: string | null;
  fechaExpedicion: string | null;
  vencido: boolean;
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

export interface Descuento {
  id: number;
  conceptoPagoId: number;
  concepto: string;
  valor: number;
  motivo: string;
  autorizadoPor: string;
  fecha: string;
}

export interface EstadoCuenta {
  inscripcionId: number;
  alumno: string;
  sacramento: string;
  cargos: Cargo[];
  descuentos: Descuento[];
  total: number;
  pagado: number;
  saldo: number;
}

/** Totales de una inscripción, con todos sus cobros, también los opcionales. */
export interface Cuenta {
  inscripcionId: number;
  alumnoId: number;
  alumno: string;
  sacramento: string;
  total: number;
  pagado: number;
  saldo: number;
  vencido: number;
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
  sacramento: string;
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
