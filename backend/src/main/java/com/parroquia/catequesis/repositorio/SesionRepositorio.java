package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SesionRepositorio extends JpaRepository<Sesion, Long> {

    List<Sesion> findByGrupoIdOrderByFecha(Long grupoId);
}
