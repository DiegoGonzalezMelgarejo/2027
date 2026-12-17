package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GrupoCatequistaRepositorio extends JpaRepository<GrupoCatequista, Long> {

    List<GrupoCatequista> findByGrupoId(Long grupoId);

    boolean existsByGrupoIdAndCatequistaId(Long grupoId, Long catequistaId);
}
