package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface DocumentoEntregadoRepositorio extends JpaRepository<DocumentoEntregado, Long> {

    List<DocumentoEntregado> findByInscripcionId(Long inscripcionId);

    /** El mismo documento en las demas inscripciones vigentes del alumno en el periodo. */
    @Query("""
            select d from DocumentoEntregado d
            where d.inscripcion.alumno.id = :alumnoId and d.inscripcion.periodo.id = :periodoId
              and d.requisitoPeriodo.requisito.id = :requisitoId and d.inscripcion.id <> :inscripcionId
              and d.inscripcion.estado <> com.parroquia.catequesis.dominio.EstadoInscripcion.RETIRADO
            """)
    List<DocumentoEntregado> findMismoDocumento(Long alumnoId, Long periodoId, Long requisitoId, Long inscripcionId);

    boolean existsByInscripcionIdAndRequisitoPeriodoId(Long inscripcionId, Long requisitoPeriodoId);
}
