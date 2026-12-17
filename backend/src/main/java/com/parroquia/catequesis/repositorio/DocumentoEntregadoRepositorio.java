package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DocumentoEntregadoRepositorio extends JpaRepository<DocumentoEntregado, Long> {

    List<DocumentoEntregado> findByInscripcionId(Long inscripcionId);

    boolean existsByInscripcionIdAndRequisitoPeriodoId(Long inscripcionId, Long requisitoPeriodoId);
}
