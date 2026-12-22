package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.Descuento;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DescuentoRepositorio extends JpaRepository<Descuento, Long> {

    List<Descuento> findByInscripcionId(Long inscripcionId);

    Optional<Descuento> findByInscripcionIdAndConceptoPagoId(Long inscripcionId, Long conceptoPagoId);
}
