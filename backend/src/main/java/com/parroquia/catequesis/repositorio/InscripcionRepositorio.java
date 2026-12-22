package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface InscripcionRepositorio extends JpaRepository<Inscripcion, Long> {

    @Query("""
            select count(i) > 0 from Inscripcion i
            where i.alumno.id = :alumnoId and i.periodo.id = :periodoId and i.sacramento.id = :sacramentoId
              and i.estado <> com.parroquia.catequesis.dominio.EstadoInscripcion.RETIRADO
            """)
    boolean existeVigente(Long alumnoId, Long periodoId, Long sacramentoId);

    @Query("""
            select i from Inscripcion i
            where i.periodo.id = :periodoId and i.sacramento.id = :sacramentoId
              and i.estado <> com.parroquia.catequesis.dominio.EstadoInscripcion.RETIRADO
            """)
    List<Inscripcion> findVigentes(Long periodoId, Long sacramentoId);

    @Query("""
            select i from Inscripcion i
            where i.grupo.id = :grupoId
              and i.estado <> com.parroquia.catequesis.dominio.EstadoInscripcion.RETIRADO
            order by i.alumno.apellidos, i.alumno.nombres
            """)
    List<Inscripcion> findVigentesPorGrupo(Long grupoId);

    @Query("""
            select i from Inscripcion i
            where i.periodo.id = :periodoId
              and (:sacramentoId is null or i.sacramento.id = :sacramentoId)
              and (:grupoId is null or i.grupo.id = :grupoId
                   or (i.grupo is null and exists (
                        select 1 from Inscripcion g
                        where g.alumno = i.alumno and g.periodo = i.periodo and g.grupo.id = :grupoId
                          and g.estado <> com.parroquia.catequesis.dominio.EstadoInscripcion.RETIRADO)))
              and i.estado <> com.parroquia.catequesis.dominio.EstadoInscripcion.RETIRADO
            order by i.alumno.apellidos, i.alumno.nombres
            """)
    /** Con grupo, incluye las otras inscripciones de sus alumnos, que comparten el grupo. */
    List<Inscripcion> filtrar(Long periodoId, Long sacramentoId, Long grupoId);

    @Query("""
            select i from Inscripcion i
            where i.alumno.familia.id = :familiaId and i.periodo.id = :periodoId and i.sacramento.id = :sacramentoId
              and i.estado <> com.parroquia.catequesis.dominio.EstadoInscripcion.RETIRADO
            """)
    List<Inscripcion> findVigentesDeFamilia(Long familiaId, Long periodoId, Long sacramentoId);

    @Query("""
            select i from Inscripcion i
            where i.alumno.id = :alumnoId and i.periodo.id = :periodoId
              and i.estado <> com.parroquia.catequesis.dominio.EstadoInscripcion.RETIRADO
            """)
    List<Inscripcion> findVigentesDelAlumno(Long alumnoId, Long periodoId);

    List<Inscripcion> findByAlumnoIdOrderByFechaDesc(Long alumnoId);

    long countByGrupoIdAndEstadoNot(Long grupoId, EstadoInscripcion estado);
}
