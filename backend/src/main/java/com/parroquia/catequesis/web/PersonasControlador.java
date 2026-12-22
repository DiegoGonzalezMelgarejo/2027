package com.parroquia.catequesis.web;

import com.parroquia.catequesis.servicio.FichaServicio;
import com.parroquia.catequesis.servicio.InscripcionServicio;
import com.parroquia.catequesis.servicio.PersonasServicio;
import com.parroquia.catequesis.web.dto.FichaDtos.*;
import com.parroquia.catequesis.web.dto.MovimientosDtos.InscripcionResp;
import com.parroquia.catequesis.web.dto.PersonasDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Familias, representantes, precios especiales, alumnos y sus fichas, catequistas y usuarios. */
@RestController
@RequestMapping("/api")
public class PersonasControlador {

    private final PersonasServicio servicio;
    private final InscripcionServicio inscripciones;
    private final FichaServicio fichas;

    public PersonasControlador(PersonasServicio servicio, InscripcionServicio inscripciones, FichaServicio fichas) {
        this.servicio = servicio;
        this.inscripciones = inscripciones;
        this.fichas = fichas;
    }

    // ---------------------------------------------------------------- familias

    @GetMapping("/familias")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public List<FamiliaResp> familias(@RequestParam(required = false) String q) {
        return servicio.buscarFamilias(q).stream().map(FamiliaResp::de).toList();
    }

    @GetMapping("/familias/{id}")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public FamiliaResp familia(@PathVariable Long id) {
        return FamiliaResp.de(servicio.familia(id));
    }

    @PostMapping("/familias")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public FamiliaResp crearFamilia(@Valid @RequestBody FamiliaReq req) {
        return FamiliaResp.de(servicio.guardarFamilia(null, req));
    }

    @PutMapping("/familias/{id}")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public FamiliaResp actualizarFamilia(@PathVariable Long id, @Valid @RequestBody FamiliaReq req) {
        return FamiliaResp.de(servicio.guardarFamilia(id, req));
    }

    @GetMapping("/familias/{id}/representantes")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public List<RepresentanteResp> representantes(@PathVariable Long id) {
        return servicio.representantes(id).stream().map(RepresentanteResp::de).toList();
    }

    @PostMapping("/familias/{id}/representantes")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public RepresentanteResp crearRepresentante(@PathVariable Long id, @Valid @RequestBody RepresentanteReq req) {
        return RepresentanteResp.de(servicio.guardarRepresentante(id, null, req));
    }

    @PutMapping("/familias/{id}/representantes/{representanteId}")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public RepresentanteResp actualizarRepresentante(@PathVariable Long id, @PathVariable Long representanteId,
                                                     @Valid @RequestBody RepresentanteReq req) {
        return RepresentanteResp.de(servicio.guardarRepresentante(id, representanteId, req));
    }

    @GetMapping("/familias/{id}/precios-especiales")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public List<PrecioEspecialResp> preciosEspeciales(@PathVariable Long id) {
        return servicio.preciosEspeciales(id).stream().map(PrecioEspecialResp::de).toList();
    }

    /** Solo el coordinador (parroco) asigna precios especiales. */
    @PostMapping("/familias/{id}/precios-especiales")
    @PreAuthorize("hasRole('COORDINADOR')")
    public PrecioEspecialResp asignarPrecioEspecial(@PathVariable Long id, @Valid @RequestBody PrecioEspecialReq req) {
        return PrecioEspecialResp.de(servicio.asignarPrecioEspecial(id, req));
    }

    @DeleteMapping("/familias/{id}/precios-especiales/{precioId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('COORDINADOR')")
    public void quitarPrecioEspecial(@PathVariable Long id, @PathVariable Long precioId) {
        servicio.quitarPrecioEspecial(id, precioId);
    }

    // ----------------------------------------------------------------- alumnos

    @GetMapping("/alumnos")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public List<AlumnoResp> alumnos(@RequestParam(required = false) String q,
                                    @RequestParam(required = false) Long familiaId) {
        return servicio.buscarAlumnos(q, familiaId).stream().map(AlumnoResp::de).toList();
    }

    @GetMapping("/alumnos/{id}")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public AlumnoResp alumno(@PathVariable Long id) {
        return AlumnoResp.de(servicio.alumno(id));
    }

    /** Historial de inscripciones del alumno en todos los periodos. */
    @GetMapping("/alumnos/{id}/inscripciones")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public List<InscripcionResp> historial(@PathVariable Long id) {
        return inscripciones.historialAlumno(id);
    }

    /** Una ficha por sacramento, con los datos de los libros parroquiales. */
    @GetMapping("/alumnos/{id}/fichas")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public List<FichaResp> fichas(@PathVariable Long id) {
        return fichas.fichas(id);
    }

    @PutMapping("/alumnos/{id}/fichas/{sacramentoId}")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public FichaResp guardarFicha(@PathVariable Long id, @PathVariable Long sacramentoId,
                                  @Valid @RequestBody FichaReq req) {
        return fichas.guardar(id, sacramentoId, req);
    }

    @PostMapping("/alumnos")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public AlumnoResp crearAlumno(@Valid @RequestBody AlumnoReq req) {
        return AlumnoResp.de(servicio.guardarAlumno(null, req));
    }

    @PutMapping("/alumnos/{id}")
    @PreAuthorize("hasAnyRole('COORDINADOR', 'SECRETARIA')")
    public AlumnoResp actualizarAlumno(@PathVariable Long id, @Valid @RequestBody AlumnoReq req) {
        return AlumnoResp.de(servicio.guardarAlumno(id, req));
    }

    // ------------------------------------------------------------- catequistas

    @GetMapping("/catequistas")
    @PreAuthorize("hasRole('COORDINADOR')")
    public List<CatequistaResp> catequistas() {
        return servicio.listarCatequistas().stream().map(CatequistaResp::de).toList();
    }

    @PostMapping("/catequistas")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('COORDINADOR')")
    public CatequistaResp crearCatequista(@Valid @RequestBody CatequistaReq req) {
        return CatequistaResp.de(servicio.guardarCatequista(null, req));
    }

    @PutMapping("/catequistas/{id}")
    @PreAuthorize("hasRole('COORDINADOR')")
    public CatequistaResp actualizarCatequista(@PathVariable Long id, @Valid @RequestBody CatequistaReq req) {
        return CatequistaResp.de(servicio.guardarCatequista(id, req));
    }

    // ---------------------------------------------------------------- usuarios

    @GetMapping("/usuarios")
    @PreAuthorize("hasRole('COORDINADOR')")
    public List<UsuarioResp> usuarios() {
        return servicio.listarUsuarios().stream().map(UsuarioResp::de).toList();
    }

    @PostMapping("/usuarios")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('COORDINADOR')")
    public UsuarioResp crearUsuario(@Valid @RequestBody UsuarioReq req) {
        return UsuarioResp.de(servicio.crearUsuario(req));
    }

    @PutMapping("/usuarios/{id}/activo")
    @PreAuthorize("hasRole('COORDINADOR')")
    public UsuarioResp cambiarActivo(@PathVariable Long id, @RequestParam boolean activo) {
        return UsuarioResp.de(servicio.cambiarActivo(id, activo));
    }
}
