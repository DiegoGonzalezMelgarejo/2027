package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AsistenciaRepositorio extends JpaRepository<Asistencia, Long> {

    Optional<Asistencia> findBySesionIdAndInscripcionId(Long sesionId, Long inscripcionId);

    List<Asistencia> findBySesionId(Long sesionId);

    long countByInscripcionIdAndEstado(Long inscripcionId, EstadoAsistencia estado);
}
