package com.parroquia.catequesis.servicio;

import com.parroquia.catequesis.dominio.*;
import com.parroquia.catequesis.repositorio.*;
import com.parroquia.catequesis.web.dto.MovimientosDtos;
import com.parroquia.catequesis.web.dto.MovimientosDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Sesiones del grupo y toma de lista. Las tardanzas y faltas justificadas no cuentan como falta. */
@Service
@Transactional
public class AsistenciaServicio {

    private final SesionRepositorio sesiones;
    private final AsistenciaRepositorio asistencias;
    private final InscripcionRepositorio inscripciones;
    private final GrupoServicio grupos;
    private final Acceso acceso;

    public AsistenciaServicio(SesionRepositorio sesiones, AsistenciaRepositorio asistencias,
                              InscripcionRepositorio inscripciones, GrupoServicio grupos, Acceso acceso) {
        this.sesiones = sesiones;
        this.asistencias = asistencias;
        this.inscripciones = inscripciones;
        this.grupos = grupos;
        this.acceso = acceso;
    }

    @Transactional(readOnly = true)
    public List<Sesion> sesiones(Long grupoId) {
        grupos.grupo(grupoId);
        return sesiones.findByGrupoIdOrderByFecha(grupoId);
    }

    /** Toda la asistencia del grupo, para verla junta. */
    @Transactional(readOnly = true)
    public AsistenciaGrupoResp delGrupo(Long grupoId) {
        List<SesionResp> lista = sesiones(grupoId).stream().map(SesionResp::de).toList().reversed();
        List<AlumnoGrupoResp> alumnos = inscripciones.findVigentesPorGrupo(grupoId).stream()
                .map(i -> new AlumnoGrupoResp(i.getId(), i.getFecha(), asistencias.contar(i, EstadoAsistencia.FALTA)))
                .toList();
        return new AsistenciaGrupoResp(lista, alumnos, asistencias.findVigentesPorGrupo(grupoId).stream()
                .map(a -> new MarcaGrupoResp(a.getSesion().getId(), a.getInscripcion().getId(), a.getEstado()))
                .toList());
    }

    public Sesion guardarSesion(Long grupoId, Long sesionId, SesionReq req) {
        Grupo g = grupos.grupo(grupoId);
        Buscar.periodoAbierto(g.getPeriodo());
        Sesion s = sesionId == null ? new Sesion() : sesion(sesionId);
        if (sesionId != null && !s.getGrupo().getId().equals(grupoId)) {
            throw new ReglaNegocioException("La sesión " + sesionId + " no es de este grupo");
        }
        s.setGrupo(g);
        s.setFecha(req.fecha());
        s.setTema(req.tema());
        if (req.tipo() != null) {
            s.setTipo(req.tipo());
        }
        return sesiones.save(s);
    }

    /** Para una sesion creada por error. Se borra con su lista. */
    public void borrarSesion(Long id) {
        Sesion s = sesion(id);
        Buscar.periodoAbierto(s.getGrupo().getPeriodo());
        asistencias.deleteAll(asistencias.findBySesionId(id));
        asistencias.flush();
        sesiones.delete(s);
    }

    private Sesion sesion(Long id) {
        Sesion s = Buscar.o404(sesiones, id, "Sesión");
        acceso.verificarGrupo(s.getGrupo());
        return s;
    }

    /** Lista de la sesion: todos los alumnos vigentes del grupo, con su marca si ya se tomo. */
    @Transactional(readOnly = true)
    public List<AsistenciaResp> lista(Long sesionId) {
        Sesion s = sesion(sesionId);
        Map<Long, Asistencia> marcas = asistencias.findBySesionId(sesionId).stream()
                .collect(Collectors.toMap(a -> a.getInscripcion().getId(), Function.identity()));
        return inscripciones.findVigentesPorGrupo(s.getGrupo().getId()).stream()
                .map(i -> {
                    Asistencia a = marcas.get(i.getId());
                    return new AsistenciaResp(i.getId(), MovimientosDtos.nombre(i.getAlumno()),
                            a == null ? null : a.getEstado(), a == null ? null : a.getObservacion());
                })
                .toList();
    }

    public List<AsistenciaResp> registrar(Long sesionId, ListaAsistenciaReq req) {
        Sesion s = sesion(sesionId);
        Buscar.periodoAbierto(s.getGrupo().getPeriodo());
        for (MarcaAsistencia marca : req.marcas()) {
            Inscripcion i = Buscar.o404(inscripciones, marca.inscripcionId(), "Inscripción");
            if (i.getGrupo() == null || !i.getGrupo().getId().equals(s.getGrupo().getId()) || !i.isVigente()) {
                throw new ReglaNegocioException("La inscripción " + i.getId() + " no es un alumno vigente de este grupo");
            }
            if (marca.estado() == null) {
                asistencias.findBySesionIdAndInscripcionId(sesionId, i.getId()).ifPresent(asistencias::delete);
                continue;
            }
            Asistencia a = asistencias.findBySesionIdAndInscripcionId(sesionId, i.getId()).orElseGet(() -> {
                Asistencia nueva = new Asistencia();
                nueva.setSesion(s);
                nueva.setInscripcion(i);
                return nueva;
            });
            a.setEstado(marca.estado());
            a.setObservacion(marca.observacion());
            asistencias.save(a);
        }
        asistencias.flush();
        return lista(sesionId);
    }
}
