package com.parroquia.catequesis.web;

import com.parroquia.catequesis.servicio.AptitudServicio;
import com.parroquia.catequesis.web.dto.MovimientosDtos.AptitudResp;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/reportes")
public class ReporteControlador {

    private final AptitudServicio aptitud;

    public ReporteControlador(AptitudServicio aptitud) {
        this.aptitud = aptitud;
    }

    /** Lista de aptos y no aptos, con lo que le falta a cada uno. */
    @GetMapping("/aptitud")
    public List<AptitudResp> aptitud(@RequestParam Long periodoId,
                                     @RequestParam(required = false) Long sacramentoId,
                                     @RequestParam(required = false) Long grupoId) {
        return aptitud.reporte(periodoId, sacramentoId, grupoId);
    }

    /** Alumnos con alerta de faltas (3 sin justificar por defecto). Solo aviso, no bloquea. */
    @GetMapping("/alertas-faltas")
    public List<AptitudResp> alertasFaltas(@RequestParam Long periodoId,
                                           @RequestParam(required = false) Long sacramentoId,
                                           @RequestParam(required = false) Long grupoId) {
        return aptitud.alertasFaltas(periodoId, sacramentoId, grupoId);
    }
}
