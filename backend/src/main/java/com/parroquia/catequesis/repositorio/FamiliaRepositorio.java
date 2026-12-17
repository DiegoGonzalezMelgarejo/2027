package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FamiliaRepositorio extends JpaRepository<Familia, Long> {

    List<Familia> findByNombreContainingIgnoreCaseOrderByNombre(String nombre);
}
