package com.parroquia.catequesis.web;

import com.parroquia.catequesis.servicio.AptitudServicio;
import com.parroquia.catequesis.servicio.ConfiguracionServicio;
import com.parroquia.catequesis.web.dto.ConfiguracionDtos.*;
import com.parroquia.catequesis.web.dto.MovimientosDtos.AptitudResp;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/** Modulo de configuracion: periodos, sacramentos, requisitos y conceptos de pago. */
@RestController
@RequestMapping("/api")
public class ConfiguracionControlador {

    private final ConfiguracionServicio servicio;
    private final AptitudServicio aptitud;

    public ConfiguracionControlador(ConfiguracionServicio servicio, AptitudServicio aptitud) {
        this.servicio = servicio;
        this.aptitud = aptitud;
    }

    // ---------------------------------------------------------------- periodos

    @GetMapping("/periodos")
    public List<PeriodoResp> periodos() {
        return servicio.listarPeriodos().stream().map(PeriodoResp::de).toList();
    }

    @GetMapping("/periodos/{id}")
    public PeriodoResp periodo(@PathVariable Long id) {
        return PeriodoResp.de(servicio.periodo(id));
    }

    @PostMapping("/periodos")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('COORDINADOR')")
    public PeriodoResp crearPeriodo(@Valid @RequestBody PeriodoReq req) {
        return PeriodoResp.de(servicio.guardarPeriodo(null, req));
    }

    @PutMapping("/periodos/{id}")
    @PreAuthorize("hasRole('COORDINADOR')")
    public PeriodoResp actualizarPeriodo(@PathVariable Long id, @Valid @RequestBody PeriodoReq req) {
        return PeriodoResp.de(servicio.guardarPeriodo(id, req));
    }

    /** Abrir o cerrar el periodo. Un periodo cerrado ya no admite cambios. */
    @PutMapping("/periodos/{id}/estado")
    @PreAuthorize("hasRole('COORDINADOR')")
    public PeriodoResp cambiarEstado(@PathVariable Long id, @Valid @RequestBody CambioEstadoReq req) {
        return PeriodoResp.de(servicio.cambiarEstado(id, req.estado()));
    }

    /** Guarda APTO o NO_APTO en cada inscripcion vigente del periodo (y sacramento, si se indica). */
    @PostMapping("/periodos/{id}/registrar-aptitud")
    @PreAuthorize("hasRole('COORDINADOR')")
    public List<AptitudResp> registrarAptitud(@PathVariable Long id, @RequestParam(required = false) Long sacramentoId) {
        return aptitud.registrarResultados(id, sacramentoId);
    }

    // ------------------------------------------------------------- sacramentos

    @GetMapping("/sacramentos")
    public List<SacramentoResp> sacramentos() {
        return servicio.listarSacramentos().stream().map(SacramentoResp::de).toList();
    }

    @PostMapping("/sacramentos")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('COORDINADOR')")
    public SacramentoResp crearSacramento(@Valid @RequestBody SacramentoReq req) {
        return SacramentoResp.de(servicio.guardarSacramento(null, req));
    }

    @PutMapping("/sacramentos/{id}")
    @PreAuthorize("hasRole('COORDINADOR')")
    public SacramentoResp actualizarSacramento(@PathVariable Long id, @Valid @RequestBody SacramentoReq req) {
        return SacramentoResp.de(servicio.guardarSacramento(id, req));
    }

    // -------------------------------------------------------------- requisitos

    @GetMapping("/requisitos")
    public List<RequisitoResp> requisitos() {
        return servicio.listarRequisitos().stream().map(RequisitoResp::de).toList();
    }

    @PostMapping("/requisitos")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('COORDINADOR')")
    public RequisitoResp crearRequisito(@Valid @RequestBody RequisitoReq req) {
        return RequisitoResp.de(servicio.guardarRequisito(null, req));
    }

    @PutMapping("/requisitos/{id}")
    @PreAuthorize("hasRole('COORDINADOR')")
    public RequisitoResp actualizarRequisito(@PathVariable Long id, @Valid @RequestBody RequisitoReq req) {
        return RequisitoResp.de(servicio.guardarRequisito(id, req));
    }

    @GetMapping("/periodos/{periodoId}/requisitos")
    public List<RequisitoPeriodoResp> requisitosDelPeriodo(@PathVariable Long periodoId,
                                                           @RequestParam(required = false) Long sacramentoId) {
        return servicio.requisitosDelPeriodo(periodoId, sacramentoId).stream().map(RequisitoPeriodoResp::de).toList();
    }

    @PostMapping("/requisitos-periodo")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('COORDINADOR')")
    public RequisitoPeriodoResp agregarRequisito(@Valid @RequestBody RequisitoPeriodoReq req) {
        return RequisitoPeriodoResp.de(servicio.agregarRequisitoAlPeriodo(req));
    }

    @PatchMapping("/requisitos-periodo/{id}")
    @PreAuthorize("hasRole('COORDINADOR')")
    public RequisitoPeriodoResp actualizarRequisitoDelPeriodo(@PathVariable Long id,
                                                              @RequestParam(required = false) Boolean obligatorio,
                                                              @RequestParam(required = false) LocalDate fechaLimite,
                                                              @RequestParam(required = false) Integer vigenciaDias) {
        return RequisitoPeriodoResp.de(servicio.actualizarRequisitoDelPeriodo(id, obligatorio, fechaLimite, vigenciaDias));
    }

    // -------------------------------------------------------- conceptos de pago

    @GetMapping("/periodos/{periodoId}/conceptos-pago")
    public List<ConceptoPagoResp> conceptos(@PathVariable Long periodoId,
                                            @RequestParam(required = false) Long sacramentoId) {
        return servicio.conceptosDelPeriodo(periodoId, sacramentoId).stream().map(ConceptoPagoResp::de).toList();
    }

    @PostMapping("/conceptos-pago")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('COORDINADOR')")
    public ConceptoPagoResp crearConcepto(@Valid @RequestBody ConceptoPagoReq req) {
        return ConceptoPagoResp.de(servicio.crearConcepto(req));
    }
}
