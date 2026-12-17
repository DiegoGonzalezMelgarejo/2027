package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TrabajoRepositorio extends JpaRepository<Trabajo, Long> {

    List<Trabajo> findByGrupoIdOrderByFechaEntrega(Long grupoId);
}
