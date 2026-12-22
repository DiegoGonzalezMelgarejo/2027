package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface GrupoRepositorio extends JpaRepository<Grupo, Long> {

    List<Grupo> findByPeriodoIdOrderByNombre(Long periodoId);

    @Query("""
            select gc.grupo from GrupoCatequista gc
            where gc.catequista.id = :catequistaId and gc.grupo.periodo.id = :periodoId
            order by gc.grupo.nombre
            """)
    List<Grupo> findByCatequista(Long catequistaId, Long periodoId);

    /** Los grupos del catequista en todos los periodos, del más reciente al más antiguo. */
    @Query("""
            select gc.grupo from GrupoCatequista gc
            where gc.catequista.id = :catequistaId
            order by gc.grupo.periodo.fechaInicio desc, gc.grupo.nombre
            """)
    List<Grupo> findHistorialCatequista(Long catequistaId);
}
