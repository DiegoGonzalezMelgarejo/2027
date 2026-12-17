package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface AlumnoRepositorio extends JpaRepository<Alumno, Long> {

    @Query("""
            select a from Alumno a
            where lower(a.nombres) like lower(concat('%', :texto, '%'))
               or lower(a.apellidos) like lower(concat('%', :texto, '%'))
               or a.documento = :texto
            order by a.apellidos, a.nombres
            """)
    List<Alumno> buscar(String texto);

    List<Alumno> findByFamiliaId(Long familiaId);
}
