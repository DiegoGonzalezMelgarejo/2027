package com.parroquia.catequesis.web.dto;

import com.parroquia.catequesis.dominio.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** Periodos, sacramentos, requisitos y conceptos de pago. */
public final class ConfiguracionDtos {

    private ConfiguracionDtos() {
    }

    public record PeriodoReq(@NotBlank String nombre, @NotNull LocalDate fechaInicio, @NotNull LocalDate fechaFin,
                             @Positive Integer faltasAlerta,
                             @DecimalMin("0.0") @DecimalMax("5.0") BigDecimal notaMinima) {
    }

    public record PeriodoResp(Long id, String nombre, LocalDate fechaInicio, LocalDate fechaFin, EstadoPeriodo estado,
                              int faltasAlerta, BigDecimal notaMinima) {
        public static PeriodoResp de(Periodo p) {
            return new PeriodoResp(p.getId(), p.getNombre(), p.getFechaInicio(), p.getFechaFin(), p.getEstado(),
                    p.getFaltasAlerta(), p.getNotaMinima());
        }
    }

    public record CambioEstadoReq(@NotNull EstadoPeriodo estado) {
    }

    public record SacramentoReq(@NotBlank String nombre, @PositiveOrZero Integer edadMinima, TipoSacramento tipo,
                                Boolean activo) {
    }

    public record SacramentoResp(Long id, String nombre, Integer edadMinima, TipoSacramento tipo, boolean activo) {
        public static SacramentoResp de(Sacramento s) {
            return new SacramentoResp(s.getId(), s.getNombre(), s.getEdadMinima(), s.getTipo(), s.isActivo());
        }
    }

    public record RequisitoReq(@NotBlank String nombre, String descripcion, Boolean activo) {
    }

    public record RequisitoResp(Long id, String nombre, String descripcion, boolean activo) {
        public static RequisitoResp de(Requisito r) {
            return new RequisitoResp(r.getId(), r.getNombre(), r.getDescripcion(), r.isActivo());
        }
    }

    /**
     * @param aplicarAInscritos si es true, el documento se agrega como pendiente a los alumnos ya inscritos
     */
    public record RequisitoPeriodoReq(@NotNull Long periodoId, @NotNull Long sacramentoId, @NotNull Long requisitoId,
                                      Boolean obligatorio, LocalDate fechaLimite, @Positive Integer vigenciaDias,
                                      Boolean aplicarAInscritos) {
    }

    public record RequisitoPeriodoResp(Long id, Long periodoId, Long sacramentoId, Long requisitoId, String requisito,
                                       boolean obligatorio, LocalDate fechaLimite, Integer vigenciaDias) {
        public static RequisitoPeriodoResp de(RequisitoPeriodo rp) {
            return new RequisitoPeriodoResp(rp.getId(), rp.getPeriodo().getId(), rp.getSacramento().getId(),
                    rp.getRequisito().getId(), rp.getRequisito().getNombre(), rp.isObligatorio(), rp.getFechaLimite(),
                    rp.getVigenciaDias());
        }
    }

    public record CuotaReq(@NotNull @PositiveOrZero BigDecimal monto, LocalDate fechaVencimiento) {
    }

    /**
     * Si se envian {@code cuotas}, deben ser {@code numeroCuotas} y sumar {@code montoTotal}.
     * Si no, el total se reparte en partes iguales con vencimiento mensual desde {@code primerVencimiento}.
     *
     * @param aplicarAInscritos si es true, se generan los cargos a los alumnos ya inscritos
     */
    public record ConceptoPagoReq(@NotNull Long periodoId, @NotNull Long sacramentoId, @NotBlank String nombre,
                                  @NotNull @PositiveOrZero BigDecimal montoTotal, Boolean obligatorio,
                                  @NotNull @Min(1) @Max(24) Integer numeroCuotas, LocalDate primerVencimiento,
                                  @Valid List<CuotaReq> cuotas, Boolean aplicarAInscritos) {
    }

    public record CuotaResp(Long id, int numero, BigDecimal monto, LocalDate fechaVencimiento) {
        public static CuotaResp de(CuotaConcepto c) {
            return new CuotaResp(c.getId(), c.getNumero(), c.getMonto(), c.getFechaVencimiento());
        }
    }

    public record ConceptoPagoResp(Long id, Long periodoId, Long sacramentoId, String nombre, BigDecimal montoTotal,
                                   boolean obligatorio, int numeroCuotas, List<CuotaResp> cuotas) {
        public static ConceptoPagoResp de(ConceptoPago c) {
            return new ConceptoPagoResp(c.getId(), c.getPeriodo().getId(), c.getSacramento().getId(), c.getNombre(),
                    c.getMontoTotal(), c.isObligatorio(), c.getNumeroCuotas(),
                    c.getCuotas().stream().map(CuotaResp::de).toList());
        }
    }
}
