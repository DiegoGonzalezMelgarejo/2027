package com.parroquia.catequesis.web.dto;

import com.parroquia.catequesis.dominio.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** Inscripcion, asistencia, trabajos, documentos y pagos. */
public final class MovimientosDtos {

    private MovimientosDtos() {
    }

    /**
     * @param sacramentoIds uno o varios sacramentos del mismo periodo
     * @param grupoId       un grupo del sacramento mayor entre estos y los que ya prepara
     */
    public record InscripcionReq(@NotNull Long alumnoId, @NotNull Long periodoId,
                                 @NotEmpty List<@NotNull Long> sacramentoIds,
                                 Long grupoId, String observaciones) {
    }

    /**
     * @param grupoSacramentoId sacramento del grupo al que va: el mayor de los que prepara en el periodo
     * @param avisos            advertencias que no bloquean, por ejemplo la edad minima
     */
    public record InscripcionResp(Long id, Long alumnoId, String alumno, Long periodoId, String periodo,
                                  Long sacramentoId, String sacramento, Long grupoId, String grupo,
                                  Long grupoSacramentoId, LocalDate fecha, EstadoInscripcion estado,
                                  Boolean aptitudForzada, String motivoForzado, String observaciones, List<String> avisos) {
        public static InscripcionResp de(Inscripcion i, Inscripcion conGrupo, List<String> avisos) {
            Grupo g = conGrupo.getGrupo();
            return new InscripcionResp(i.getId(), i.getAlumno().getId(), nombre(i.getAlumno()),
                    i.getPeriodo().getId(), i.getPeriodo().getNombre(), i.getSacramento().getId(),
                    i.getSacramento().getNombre(), g == null ? null : g.getId(), g == null ? null : g.getNombre(),
                    conGrupo.getSacramento().getId(), i.getFecha(), i.getEstado(), i.getAptitudForzada(),
                    i.getMotivoForzado(), i.getObservaciones(), avisos);
        }
    }

    public static String nombre(Alumno a) {
        return a.getApellidos() + ", " + a.getNombres();
    }

    public record CambioGrupoReq(@NotNull Long grupoId) {
    }

    public record RetiroReq(String motivo) {
    }

    public record SesionReq(@NotNull LocalDate fecha, String tema, TipoSesion tipo) {
    }

    public record SesionResp(Long id, Long grupoId, LocalDate fecha, String tema, TipoSesion tipo) {
        public static SesionResp de(Sesion s) {
            return new SesionResp(s.getId(), s.getGrupo().getId(), s.getFecha(), s.getTema(), s.getTipo());
        }
    }

    /** @param estado null quita la marca: el alumno vuelve a quedar sin marcar */
    public record MarcaAsistencia(@NotNull Long inscripcionId, EstadoAsistencia estado, String observacion) {
    }

    public record ListaAsistenciaReq(@NotEmpty List<@Valid MarcaAsistencia> marcas) {
    }

    /** @param estado null si todavia no se tomo lista para ese alumno */
    public record AsistenciaResp(Long inscripcionId, String alumno, EstadoAsistencia estado, String observacion) {
    }

    public record MarcaGrupoResp(Long sesionId, Long inscripcionId, EstadoAsistencia estado) {
    }

    /**
     * @param inscrito desde cuando esta inscrito; en las sesiones anteriores no se espera su marca
     * @param faltas   sin justificar en todo el periodo, tambien las que trae de otro grupo
     */
    public record AlumnoGrupoResp(Long inscripcionId, LocalDate inscrito, long faltas) {
    }

    /** Sesiones del grupo, de la mas reciente a la mas antigua, sus alumnos vigentes y las marcas de ellos. */
    public record AsistenciaGrupoResp(List<SesionResp> sesiones, List<AlumnoGrupoResp> alumnos,
                                      List<MarcaGrupoResp> marcas) {
    }

    public record TrabajoReq(@NotBlank String titulo, String descripcion, LocalDate fechaEntrega, Boolean obligatorio) {
    }

    public record TrabajoResp(Long id, Long grupoId, String titulo, String descripcion, LocalDate fechaEntrega,
                              boolean obligatorio) {
        public static TrabajoResp de(Trabajo t) {
            return new TrabajoResp(t.getId(), t.getGrupo().getId(), t.getTitulo(), t.getDescripcion(),
                    t.getFechaEntrega(), t.isObligatorio());
        }
    }

    /** @param nota 0 a 5 con un decimal; null borra la nota (no entregado) */
    public record NotaReq(@NotNull Long inscripcionId,
                          @DecimalMin("0.0") @DecimalMax("5.0") @Digits(integer = 1, fraction = 1) BigDecimal nota,
                          LocalDate fecha) {
    }

    public record NotasReq(@NotEmpty List<@Valid NotaReq> notas) {
    }

    public record NotaResp(Long inscripcionId, String alumno, BigDecimal nota, LocalDate fecha) {
    }

    public record DocumentoResp(Long id, Long requisitoPeriodoId, String requisito, boolean obligatorio,
                                LocalDate fechaLimite, Integer vigenciaDias, boolean entregado, boolean noAplica,
                                LocalDate fecha, LocalDate fechaExpedicion, boolean vencido, String recibidoPor) {
        public static DocumentoResp de(DocumentoEntregado d) {
            RequisitoPeriodo rp = d.getRequisitoPeriodo();
            return new DocumentoResp(d.getId(), rp.getId(), rp.getRequisito().getNombre(), rp.isObligatorio(),
                    rp.getFechaLimite(), rp.getVigenciaDias(), d.isEntregado(), d.isNoAplica(), d.getFecha(),
                    d.getFechaExpedicion(), entregadoVencido(d), d.getRecibidoPor());
        }
    }

    /** Al entregarlo ya habia pasado su vigencia. Es un aviso; no impide ser apto. */
    private static boolean entregadoVencido(DocumentoEntregado d) {
        Integer dias = d.getRequisitoPeriodo().getVigenciaDias();
        return d.isEntregado() && dias != null && d.getFechaExpedicion() != null
                && d.getFechaExpedicion().plusDays(dias).isBefore(d.getFecha());
    }

    /** @param noAplica true si a este alumno no se le pide; no se combina con entregado */
    public record MarcaDocumentoReq(@NotNull Boolean entregado, LocalDate fecha, LocalDate fechaExpedicion,
                                    Boolean noAplica) {
    }

    public record CargoResp(Long id, Long conceptoPagoId, String concepto, boolean obligatorio, int cuota,
                            LocalDate fechaVencimiento, BigDecimal monto, boolean precioEspecial, BigDecimal pagado,
                            BigDecimal saldo, boolean vencido) {
        public static CargoResp de(Cargo c) {
            CuotaConcepto cc = c.getCuotaConcepto();
            BigDecimal saldo = c.getSaldo();
            boolean vencido = saldo.signum() > 0 && cc.getFechaVencimiento() != null
                    && cc.getFechaVencimiento().isBefore(LocalDate.now());
            return new CargoResp(c.getId(), cc.getConceptoPago().getId(), cc.getConceptoPago().getNombre(),
                    cc.getConceptoPago().isObligatorio(), cc.getNumero(), cc.getFechaVencimiento(), c.getMonto(),
                    c.isPrecioEspecial(), c.getPagado(), saldo, vencido);
        }
    }

    /** Descuento a este alumno en un concepto; el motivo queda como anotacion en su estado de cuenta. */
    public record DescuentoReq(@NotNull Long conceptoPagoId, @NotNull @Positive BigDecimal valor,
                               @NotBlank @Size(max = 500) String motivo) {
    }

    public record DescuentoResp(Long id, Long conceptoPagoId, String concepto, BigDecimal valor, String motivo,
                                String autorizadoPor, LocalDate fecha) {
        public static DescuentoResp de(Descuento d) {
            return new DescuentoResp(d.getId(), d.getConceptoPago().getId(), d.getConceptoPago().getNombre(),
                    d.getValor(), d.getMotivo(), d.getAutorizadoPor(), d.getFecha().toLocalDate());
        }
    }

    public record EstadoCuentaResp(Long inscripcionId, String alumno, String sacramento, List<CargoResp> cargos,
                                   List<DescuentoResp> descuentos, BigDecimal total, BigDecimal pagado,
                                   BigDecimal saldo) {
    }

    /** Totales de una inscripcion, con todos sus cobros, tambien los opcionales. */
    public record CuentaResp(Long inscripcionId, Long alumnoId, String alumno, String sacramento, BigDecimal total,
                             BigDecimal pagado, BigDecimal saldo, BigDecimal vencido) {
    }

    public record PagoReq(@NotNull @Positive BigDecimal monto, LocalDate fecha, @NotNull MetodoPago metodo,
                          String numeroRecibo) {
    }

    public record PagoResp(Long id, Long cargoId, BigDecimal monto, LocalDate fecha, MetodoPago metodo,
                           String numeroRecibo, String registradoPor, BigDecimal saldoCargo) {
        public static PagoResp de(Pago p) {
            return new PagoResp(p.getId(), p.getCargo().getId(), p.getMonto(), p.getFecha(), p.getMetodo(),
                    p.getNumeroRecibo(), p.getRegistradoPor(), p.getCargo().getSaldo());
        }
    }

    /**
     * Resultado de las tres condiciones para ser apto, mas la alerta de faltas (que no bloquea).
     *
     * @param aptoCalculado lo que dice el sistema
     * @param apto          el resultado final: la decision del coordinador si la forzo, si no el calculado
     */
    public record AptitudResp(Long inscripcionId, Long alumnoId, String alumno, String sacramento, String grupo,
                              boolean requisitosCompletos, List<String> requisitosPendientes,
                              boolean pagosAlDia, BigDecimal saldoPendiente,
                              boolean trabajosAprobados, BigDecimal promedioTrabajos, BigDecimal notaMinima,
                              long faltas, boolean alertaFaltas,
                              boolean aptoCalculado, Boolean aptitudForzada, String motivoForzado, boolean apto) {
    }

    /** @param apto null quita la decision manual y vuelve al calculo automatico */
    public record ForzarAptitudReq(Boolean apto, String motivo) {
    }
}
