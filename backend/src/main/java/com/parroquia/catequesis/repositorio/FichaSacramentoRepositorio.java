package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.FichaSacramento;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface FichaSacramentoRepositorio extends JpaRepository<FichaSacramento, Long> {

    List<FichaSacramento> findByAlumnoId(Long alumnoId);

    Optional<FichaSacramento> findByAlumnoIdAndSacramentoId(Long alumnoId, Long sacramentoId);
}
