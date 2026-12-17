package com.parroquia.catequesis.servicio;

import com.parroquia.catequesis.dominio.*;
import com.parroquia.catequesis.repositorio.*;
import com.parroquia.catequesis.web.dto.MovimientosDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.Period;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
@Transactional
public class InscripcionServicio {

    private final InscripcionRepositorio inscripciones;
    private final AlumnoRepositorio alumnos;
    private final PeriodoRepositorio periodos;
    private final SacramentoRepositorio sacramentos;
    private final GrupoRepositorio grupos;
    private final GeneradorObligaciones generador;
    private final Acceso acceso;

    public InscripcionServicio(InscripcionRepositorio inscripciones, AlumnoRepositorio alumnos,
                               PeriodoRepositorio periodos, SacramentoRepositorio sacramentos,
                               GrupoRepositorio grupos, GeneradorObligaciones generador, Acceso acceso) {
        this.inscripciones = inscripciones;
        this.alumnos = alumnos;
        this.periodos = periodos;
        this.sacramentos = sacramentos;
        this.grupos = grupos;
        this.generador = generador;
        this.acceso = acceso;
    }

    /**
     * Inscribe al alumno y genera su lista de documentos pendientes y sus cargos.
     * La edad minima y el cupo del grupo solo generan avisos; no bloquean.
     */
    public InscripcionResp inscribir(InscripcionReq req) {
        Alumno alumno = Buscar.o404(alumnos, req.alumnoId(), "Alumno");
        Periodo periodo = Buscar.o404(periodos, req.periodoId(), "Periodo");
        Sacramento sacramento = Buscar.o404(sacramentos, req.sacramentoId(), "Sacramento");
        Buscar.periodoAbierto(periodo);
        if (!sacramento.isActivo()) {
            throw new ReglaNegocioException("El sacramento " + sacramento.getNombre() + " no está activo");
        }
        if (inscripciones.existeVigente(alumno.getId(), periodo.getId(), sacramento.getId())) {
            throw new ReglaNegocioException("El alumno ya tiene una inscripción vigente en "
                    + sacramento.getNombre() + " para el periodo " + periodo.getNombre());
        }
        List<String> avisos = new ArrayList<>();
        Inscripcion i = new Inscripcion();
        i.setAlumno(alumno);
        i.setPeriodo(periodo);
        i.setSacramento(sacramento);
        i.setObservaciones(req.observaciones());
        if (req.grupoId() != null) {
            i.setGrupo(grupoValido(req.grupoId(), periodo, sacramento, avisos));
        }
        avisoEdad(alumno, sacramento, periodo).ifPresent(avisos::add);
        i = inscripciones.saveAndFlush(i);
        generador.generarTodo(i);
        return InscripcionResp.de(i, avisos);
    }

    @Transactional(readOnly = true)
    public Inscripcion inscripcion(Long id) {
        Inscripcion i = Buscar.o404(inscripciones, id, "Inscripción");
        acceso.verificarGrupoSiCatequista(i.getGrupo());
        return i;
    }

    @Transactional(readOnly = true)
    public List<Inscripcion> filtrar(Long periodoId, Long sacramentoId, Long grupoId) {
        if (acceso.esCatequista()) {
            if (grupoId == null) {
                throw new ReglaNegocioException("Indique el grupo");
            }
            acceso.verificarGrupo(Buscar.o404(grupos, grupoId, "Grupo"));
        }
        return inscripciones.filtrar(periodoId, sacramentoId, grupoId);
    }

    @Transactional(readOnly = true)
    public List<Inscripcion> historialAlumno(Long alumnoId) {
        Buscar.o404(alumnos, alumnoId, "Alumno");
        return inscripciones.findByAlumnoIdOrderByFechaDesc(alumnoId);
    }

    public InscripcionResp cambiarGrupo(Long id, Long grupoId) {
        Inscripcion i = Buscar.o404(inscripciones, id, "Inscripción");
        Buscar.periodoAbierto(i.getPeriodo());
        List<String> avisos = new ArrayList<>();
        i.setGrupo(grupoValido(grupoId, i.getPeriodo(), i.getSacramento(), avisos));
        return InscripcionResp.de(i, avisos);
    }

    /** Nada se borra: el retiro cambia el estado de la inscripcion. */
    public Inscripcion retirar(Long id, String motivo) {
        Inscripcion i = Buscar.o404(inscripciones, id, "Inscripción");
        Buscar.periodoAbierto(i.getPeriodo());
        i.setEstado(EstadoInscripcion.RETIRADO);
        if (motivo != null && !motivo.isBlank()) {
            String previas = i.getObservaciones() == null ? "" : i.getObservaciones() + "\n";
            i.setObservaciones(previas + "Retiro " + LocalDate.now() + ": " + motivo);
        }
        return i;
    }

    private Grupo grupoValido(Long grupoId, Periodo periodo, Sacramento sacramento, List<String> avisos) {
        Grupo g = Buscar.o404(grupos, grupoId, "Grupo");
        if (!g.getPeriodo().getId().equals(periodo.getId()) || !g.getSacramento().getId().equals(sacramento.getId())) {
            throw new ReglaNegocioException("El grupo " + g.getNombre() + " no pertenece a ese periodo y sacramento");
        }
        if (g.getCupo() != null
                && inscripciones.countByGrupoIdAndEstadoNot(g.getId(), EstadoInscripcion.RETIRADO) >= g.getCupo()) {
            avisos.add("El grupo " + g.getNombre() + " ya completó su cupo de " + g.getCupo());
        }
        return g;
    }

    private Optional<String> avisoEdad(Alumno alumno, Sacramento sacramento, Periodo periodo) {
        if (sacramento.getEdadMinima() == null) {
            return Optional.empty();
        }
        if (alumno.getFechaNacimiento() == null) {
            return Optional.of("Falta la fecha de nacimiento para validar la edad mínima");
        }
        int edad = Period.between(alumno.getFechaNacimiento(), periodo.getFechaFin()).getYears();
        if (edad < sacramento.getEdadMinima()) {
            return Optional.of("Al final del periodo el alumno tendrá " + edad
                    + " años y la edad mínima para " + sacramento.getNombre() + " es " + sacramento.getEdadMinima());
        }
        return Optional.empty();
    }
}
