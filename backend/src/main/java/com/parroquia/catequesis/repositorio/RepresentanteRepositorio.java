package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RepresentanteRepositorio extends JpaRepository<Representante, Long> {

    List<Representante> findByFamiliaId(Long familiaId);
}
