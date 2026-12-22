package com.parroquia.catequesis.servicio;

import com.parroquia.catequesis.dominio.Grupo;
import com.parroquia.catequesis.dominio.Inscripcion;
import com.parroquia.catequesis.repositorio.InscripcionRepositorio;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * Regla del grupo unico: quien se prepara para varios sacramentos en un periodo va a un solo grupo,
 * el del sacramento mayor. Solo esa inscripcion guarda el grupo, la asistencia y las notas;
 * las demas las comparten.
 */
@Component
public class Preparacion {

    private static final Comparator<Inscripcion> POR_SACRAMENTO = Comparator
            .comparing((Inscripcion i) -> i.getSacramento().getTipo())
            .thenComparing(i -> i.getSacramento().getId());

    private final InscripcionRepositorio inscripciones;

    public Preparacion(InscripcionRepositorio inscripciones) {
        this.inscripciones = inscripciones;
    }

    /** Inscripciones vigentes del alumno en el periodo, una por sacramento. */
    public List<Inscripcion> vigentes(Inscripcion i) {
        return inscripciones.findVigentesDelAlumno(i.getAlumno().getId(), i.getPeriodo().getId());
    }

    /** La del sacramento mayor. */
    public static Optional<Inscripcion> mayor(Collection<Inscripcion> vigentes) {
        return vigentes.stream().max(POR_SACRAMENTO);
    }

    /** La inscripcion que lleva el grupo, la asistencia y las notas de esta. */
    public static Inscripcion deGrupo(Inscripcion i, Collection<Inscripcion> vigentes) {
        // Con grupo propio es la mayor, una retirada o una de un periodo anterior a esta regla.
        if (i.getGrupo() != null || !i.isVigente()) {
            return i;
        }
        return mayor(vigentes).orElse(i);
    }

    public Inscripcion deGrupo(Inscripcion i) {
        return i.getGrupo() != null || !i.isVigente() ? i : deGrupo(i, vigentes(i));
    }

    public Grupo grupo(Inscripcion i) {
        return deGrupo(i).getGrupo();
    }
}
