package com.parroquia.catequesis.web;

import com.parroquia.catequesis.servicio.AsistenciaServicio;
import com.parroquia.catequesis.servicio.GrupoServicio;
import com.parroquia.catequesis.servicio.TrabajoServicio;
import com.parroquia.catequesis.web.dto.MovimientosDtos.*;
import com.parroquia.catequesis.web.dto.PersonasDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Grupos, asistencia y trabajos. El catequista solo ve y edita los grupos que tiene asignados
 * (lo verifica el servicio); el coordinador ve todos.
 */
@RestController
@RequestMapping("/api")
public class GrupoControlador {

    private final GrupoServicio grupos;
    private final AsistenciaServicio asistencia;
    private final TrabajoServicio trabajos;

    public GrupoControlador(GrupoServicio grupos, AsistenciaServicio asistencia, TrabajoServicio trabajos) {
        this.grupos = grupos;
        this.asistencia = asistencia;
        this.trabajos = trabajos;
    }

    // ------------------------------------------------------------------ grupos

    @GetMapping("/grupos")
    public List<GrupoResp> grupos(@RequestParam Long periodoId) {
        return grupos.listar(periodoId);
    }

    @GetMapping("/grupos/{id}")
    public GrupoResp grupo(@PathVariable Long id) {
        return grupos.detalle(id);
    }

    @GetMapping("/catequistas/{id}/grupos")
    @PreAuthorize("hasRole('COORDINADOR')")
    public List<GrupoResp> gruposDelCatequista(@PathVariable Long id) {
        return grupos.delCatequista(id);
    }

    @PostMapping("/grupos")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('COORDINADOR')")
    public GrupoResp crear(@Valid @RequestBody GrupoReq req) {
        return grupos.guardar(null, req);
    }

    @PutMapping("/grupos/{id}")
    @PreAuthorize("hasRole('COORDINADOR')")
    public GrupoResp actualizar(@PathVariable Long id, @Valid @RequestBody GrupoReq req) {
        return grupos.guardar(id, req);
    }

    @PostMapping("/grupos/{id}/catequistas")
    @PreAuthorize("hasRole('COORDINADOR')")
    public GrupoResp asignarCatequista(@PathVariable Long id, @Valid @RequestBody AsignacionReq req) {
        return grupos.asignarCatequista(id, req);
    }

    @DeleteMapping("/grupos/{id}/catequistas/{catequistaId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('COORDINADOR')")
    public void quitarCatequista(@PathVariable Long id, @PathVariable Long catequistaId) {
        grupos.quitarCatequista(id, catequistaId);
    }

    // -------------------------------------------------------------- asistencia

    @GetMapping("/grupos/{id}/sesiones")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'CATEQUISTA')")
    public List<SesionResp> sesiones(@PathVariable Long id) {
        return asistencia.sesiones(id).stream().map(SesionResp::de).toList();
    }

    @GetMapping("/grupos/{id}/asistencia")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'CATEQUISTA')")
    public AsistenciaGrupoResp asistenciaDelGrupo(@PathVariable Long id) {
        return asistencia.delGrupo(id);
    }

    @PostMapping("/grupos/{id}/sesiones")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('COORDINADOR', 'CATEQUISTA')")
    public SesionResp crearSesion(@PathVariable Long id, @Valid @RequestBody SesionReq req) {
        return SesionResp.de(asistencia.guardarSesion(id, null, req));
    }

    @PutMapping("/grupos/{id}/sesiones/{sesionId}")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'CATEQUISTA')")
    public SesionResp actualizarSesion(@PathVariable Long id, @PathVariable Long sesionId,
                                       @Valid @RequestBody SesionReq req) {
        return SesionResp.de(asistencia.guardarSesion(id, sesionId, req));
    }

    @DeleteMapping("/sesiones/{sesionId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('COORDINADOR', 'CATEQUISTA')")
    public void borrarSesion(@PathVariable Long sesionId) {
        asistencia.borrarSesion(sesionId);
    }

    @GetMapping("/sesiones/{sesionId}/asistencia")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'CATEQUISTA')")
    public List<AsistenciaResp> lista(@PathVariable Long sesionId) {
        return asistencia.lista(sesionId);
    }

    /** Toma de lista: se envian las marcas de uno o varios alumnos; sin estado, la marca se quita. */
    @PutMapping("/sesiones/{sesionId}/asistencia")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'CATEQUISTA')")
    public List<AsistenciaResp> tomarLista(@PathVariable Long sesionId, @Valid @RequestBody ListaAsistenciaReq req) {
        return asistencia.registrar(sesionId, req);
    }

    // ---------------------------------------------------------------- trabajos

    @GetMapping("/grupos/{id}/trabajos")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'CATEQUISTA')")
    public List<TrabajoResp> trabajos(@PathVariable Long id) {
        return trabajos.trabajos(id).stream().map(TrabajoResp::de).toList();
    }

    @PostMapping("/grupos/{id}/trabajos")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('COORDINADOR', 'CATEQUISTA')")
    public TrabajoResp crearTrabajo(@PathVariable Long id, @Valid @RequestBody TrabajoReq req) {
        return TrabajoResp.de(trabajos.guardar(id, null, req));
    }

    @PutMapping("/grupos/{id}/trabajos/{trabajoId}")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'CATEQUISTA')")
    public TrabajoResp actualizarTrabajo(@PathVariable Long id, @PathVariable Long trabajoId,
                                         @Valid @RequestBody TrabajoReq req) {
        return TrabajoResp.de(trabajos.guardar(id, trabajoId, req));
    }

    @GetMapping("/trabajos/{trabajoId}/notas")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'CATEQUISTA')")
    public List<NotaResp> notas(@PathVariable Long trabajoId) {
        return trabajos.notas(trabajoId);
    }

    @PutMapping("/trabajos/{trabajoId}/notas")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'CATEQUISTA')")
    public List<NotaResp> calificar(@PathVariable Long trabajoId, @Valid @RequestBody NotasReq req) {
        return trabajos.registrarNotas(trabajoId, req);
    }
}
