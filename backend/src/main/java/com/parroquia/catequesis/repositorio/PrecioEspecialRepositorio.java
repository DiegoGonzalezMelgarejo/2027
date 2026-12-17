package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PrecioEspecialRepositorio extends JpaRepository<PrecioEspecial, Long> {

    Optional<PrecioEspecial> findByFamiliaIdAndConceptoPagoId(Long familiaId, Long conceptoPagoId);

    List<PrecioEspecial> findByFamiliaId(Long familiaId);
}
