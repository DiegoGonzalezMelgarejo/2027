package com.parroquia.catequesis.web;

import com.parroquia.catequesis.servicio.AptitudServicio;
import com.parroquia.catequesis.servicio.DocumentoPagoServicio;
import com.parroquia.catequesis.servicio.InscripcionServicio;
import com.parroquia.catequesis.web.dto.MovimientosDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Inscripciones y todo lo que cuelga de ellas: documentos, estado de cuenta, pagos y aptitud. */
@RestController
@RequestMapping("/api")
public class InscripcionControlador {

    private final InscripcionServicio inscripciones;
    private final DocumentoPagoServicio documentosPagos;
    private final AptitudServicio aptitud;

    public InscripcionControlador(InscripcionServicio inscripciones, DocumentoPagoServicio documentosPagos,
                                  AptitudServicio aptitud) {
        this.inscripciones = inscripciones;
        this.documentosPagos = documentosPagos;
        this.aptitud = aptitud;
    }

    @GetMapping("/inscripciones")
    public List<InscripcionResp> listar(@RequestParam Long periodoId,
                                        @RequestParam(required = false) Long sacramentoId,
                                        @RequestParam(required = false) Long grupoId) {
        return inscripciones.filtrar(periodoId, sacramentoId, grupoId);
    }

    @GetMapping("/inscripciones/{id}")
    public InscripcionResp detalle(@PathVariable Long id) {
        return inscripciones.inscripcion(id);
    }

    /** Inscribe en uno o varios sacramentos y genera automaticamente los documentos pendientes y los cargos de cada cuota. */
    @PostMapping("/inscripciones")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public InscripcionResp inscribir(@Valid @RequestBody InscripcionReq req) {
        return inscripciones.inscribir(req);
    }

    @PutMapping("/inscripciones/{id}/grupo")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public InscripcionResp cambiarGrupo(@PathVariable Long id, @Valid @RequestBody CambioGrupoReq req) {
        return inscripciones.cambiarGrupo(id, req.grupoId());
    }

    @PostMapping("/inscripciones/{id}/retiro")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public InscripcionResp retirar(@PathVariable Long id, @RequestBody(required = false) RetiroReq req) {
        return inscripciones.retirar(id, req == null ? null : req.motivo());
    }

    // -------------------------------------------------------------- documentos

    @GetMapping("/inscripciones/{id}/documentos")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public List<DocumentoResp> documentos(@PathVariable Long id) {
        return documentosPagos.documentos(id);
    }

    @PutMapping("/documentos/{documentoId}")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public DocumentoResp marcarDocumento(@PathVariable Long documentoId, @Valid @RequestBody MarcaDocumentoReq req) {
        return documentosPagos.marcarDocumento(documentoId, req);
    }

    // ------------------------------------------------------------------- pagos

    @GetMapping("/inscripciones/{id}/estado-cuenta")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public EstadoCuentaResp estadoCuenta(@PathVariable Long id) {
        return documentosPagos.estadoCuenta(id);
    }

    @GetMapping("/grupos/{grupoId}/cuentas")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public List<CuentaResp> cuentasDelGrupo(@PathVariable Long grupoId) {
        return documentosPagos.cuentasDelGrupo(grupoId);
    }

    @GetMapping("/periodos/{periodoId}/cuentas")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public List<CuentaResp> cuentasDelPeriodo(@PathVariable Long periodoId) {
        return documentosPagos.cuentasDelPeriodo(periodoId);
    }

    /** Solo el coordinador (parroco) da descuentos, siempre con una anotacion. */
    @PostMapping("/inscripciones/{id}/descuentos")
    @PreAuthorize("hasRole('COORDINADOR')")
    public EstadoCuentaResp darDescuento(@PathVariable Long id, @Valid @RequestBody DescuentoReq req) {
        return documentosPagos.darDescuento(id, req);
    }

    @DeleteMapping("/inscripciones/{id}/descuentos/{descuentoId}")
    @PreAuthorize("hasRole('COORDINADOR')")
    public EstadoCuentaResp quitarDescuento(@PathVariable Long id, @PathVariable Long descuentoId) {
        return documentosPagos.quitarDescuento(id, descuentoId);
    }

    @PostMapping("/cargos/{cargoId}/pagos")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public PagoResp registrarPago(@PathVariable Long cargoId, @Valid @RequestBody PagoReq req) {
        return documentosPagos.registrarPago(cargoId, req);
    }

    // ----------------------------------------------------------------- aptitud

    @GetMapping("/inscripciones/{id}/aptitud")
    public AptitudResp aptitud(@PathVariable Long id) {
        return aptitud.evaluar(id);
    }

    /** El coordinador fuerza el resultado con un motivo; apto = null vuelve al calculo automatico. */
    @PutMapping("/inscripciones/{id}/aptitud")
    @PreAuthorize("hasRole('COORDINADOR')")
    public AptitudResp forzarAptitud(@PathVariable Long id, @RequestBody ForzarAptitudReq req) {
        return aptitud.forzar(id, req);
    }
}
