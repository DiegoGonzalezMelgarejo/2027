package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface CargoRepositorio extends JpaRepository<Cargo, Long> {

    List<Cargo> findByInscripcionId(Long inscripcionId);

    @Query("""
            select distinct c from Cargo c
            join fetch c.cuotaConcepto left join fetch c.pagos
            where c.inscripcion in :inscripciones
            """)
    List<Cargo> findConPagos(Collection<Inscripcion> inscripciones);

    boolean existsByInscripcionIdAndCuotaConceptoId(Long inscripcionId, Long cuotaConceptoId);

    @Query("select c from Cargo c where c.inscripcion.id = :inscripcionId and c.cuotaConcepto.conceptoPago.id = :conceptoId order by c.cuotaConcepto.numero")
    List<Cargo> findByInscripcionYConcepto(Long inscripcionId, Long conceptoId);
}
