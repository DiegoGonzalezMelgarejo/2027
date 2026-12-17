package com.parroquia.catequesis.servicio;

import com.parroquia.catequesis.dominio.*;
import com.parroquia.catequesis.repositorio.*;
import com.parroquia.catequesis.web.dto.MovimientosDtos;
import com.parroquia.catequesis.web.dto.MovimientosDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Trabajos del grupo y sus notas de 0 a 5. Sin nota = no entregado. */
@Service
@Transactional
public class TrabajoServicio {

    private final TrabajoRepositorio trabajos;
    private final EntregaTrabajoRepositorio entregas;
    private final InscripcionRepositorio inscripciones;
    private final GrupoServicio grupos;
    private final Acceso acceso;

    public TrabajoServicio(TrabajoRepositorio trabajos, EntregaTrabajoRepositorio entregas,
                           InscripcionRepositorio inscripciones, GrupoServicio grupos, Acceso acceso) {
        this.trabajos = trabajos;
        this.entregas = entregas;
        this.inscripciones = inscripciones;
        this.grupos = grupos;
        this.acceso = acceso;
    }

    @Transactional(readOnly = true)
    public List<Trabajo> trabajos(Long grupoId) {
        grupos.grupo(grupoId);
        return trabajos.findByGrupoIdOrderByFechaEntrega(grupoId);
    }

    public Trabajo guardar(Long grupoId, Long trabajoId, TrabajoReq req) {
        Grupo g = grupos.grupo(grupoId);
        Buscar.periodoAbierto(g.getPeriodo());
        Trabajo t = trabajoId == null ? new Trabajo() : trabajo(trabajoId);
        t.setGrupo(g);
        t.setTitulo(req.titulo());
        t.setDescripcion(req.descripcion());
        t.setFechaEntrega(req.fechaEntrega());
        t.setObligatorio(req.obligatorio() == null || req.obligatorio());
        return trabajos.save(t);
    }

    private Trabajo trabajo(Long id) {
        Trabajo t = Buscar.o404(trabajos, id, "Trabajo");
        acceso.verificarGrupo(t.getGrupo());
        return t;
    }

    @Transactional(readOnly = true)
    public List<NotaResp> notas(Long trabajoId) {
        Trabajo t = trabajo(trabajoId);
        Map<Long, EntregaTrabajo> porInscripcion = entregas.findByTrabajoId(trabajoId).stream()
                .collect(Collectors.toMap(e -> e.getInscripcion().getId(), Function.identity()));
        return inscripciones.findVigentesPorGrupo(t.getGrupo().getId()).stream()
                .map(i -> {
                    EntregaTrabajo e = porInscripcion.get(i.getId());
                    return new NotaResp(i.getId(), MovimientosDtos.nombre(i.getAlumno()),
                            e == null ? null : e.getNota(), e == null ? null : e.getFecha());
                })
                .toList();
    }

    public List<NotaResp> registrarNotas(Long trabajoId, NotasReq req) {
        Trabajo t = trabajo(trabajoId);
        Buscar.periodoAbierto(t.getGrupo().getPeriodo());
        for (NotaReq n : req.notas()) {
            Inscripcion i = Buscar.o404(inscripciones, n.inscripcionId(), "Inscripción");
            if (i.getGrupo() == null || !i.getGrupo().getId().equals(t.getGrupo().getId()) || !i.isVigente()) {
                throw new ReglaNegocioException("La inscripción " + i.getId() + " no es un alumno vigente de este grupo");
            }
            EntregaTrabajo e = entregas.findByTrabajoIdAndInscripcionId(trabajoId, i.getId()).orElseGet(() -> {
                EntregaTrabajo nueva = new EntregaTrabajo();
                nueva.setTrabajo(t);
                nueva.setInscripcion(i);
                return nueva;
            });
            e.setNota(n.nota());
            e.setFecha(n.nota() == null ? null : (n.fecha() == null ? LocalDate.now() : n.fecha()));
            entregas.save(e);
        }
        entregas.flush();
        return notas(trabajoId);
    }
}
