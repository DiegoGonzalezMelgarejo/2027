package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EntregaTrabajoRepositorio extends JpaRepository<EntregaTrabajo, Long> {

    Optional<EntregaTrabajo> findByTrabajoIdAndInscripcionId(Long trabajoId, Long inscripcionId);

    List<EntregaTrabajo> findByInscripcionId(Long inscripcionId);

    List<EntregaTrabajo> findByTrabajoId(Long trabajoId);
}
