package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface AsistenciaRepositorio extends JpaRepository<Asistencia, Long> {

    Optional<Asistencia> findBySesionIdAndInscripcionId(Long sesionId, Long inscripcionId);

    List<Asistencia> findBySesionId(Long sesionId);

    /** Marcas de las sesiones del grupo, solo de sus alumnos vigentes. */
    @Query("""
            select a from Asistencia a
            where a.sesion.grupo.id = :grupoId and a.inscripcion.grupo.id = :grupoId
              and a.inscripcion.estado <> com.parroquia.catequesis.dominio.EstadoInscripcion.RETIRADO
            """)
    List<Asistencia> findVigentesPorGrupo(Long grupoId);

    /**
     * Marcas del alumno en el periodo: las de la inscripcion que lleva el grupo y las que dejo en
     * otro grupo antes de pasar al del sacramento mayor.
     */
    @Query("""
            select count(a) from Asistencia a
            where a.estado = :estado
              and (a.inscripcion = :conGrupo
                   or (a.inscripcion.alumno = :#{#conGrupo.alumno} and a.inscripcion.periodo = :#{#conGrupo.periodo}
                       and a.inscripcion.grupo is null
                       and a.inscripcion.estado <> com.parroquia.catequesis.dominio.EstadoInscripcion.RETIRADO))
            """)
    long contar(Inscripcion conGrupo, EstadoAsistencia estado);
}
