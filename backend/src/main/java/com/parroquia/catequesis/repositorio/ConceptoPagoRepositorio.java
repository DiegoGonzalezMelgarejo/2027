package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ConceptoPagoRepositorio extends JpaRepository<ConceptoPago, Long> {

    List<ConceptoPago> findByPeriodoIdAndSacramentoId(Long periodoId, Long sacramentoId);

    List<ConceptoPago> findByPeriodoId(Long periodoId);
}
