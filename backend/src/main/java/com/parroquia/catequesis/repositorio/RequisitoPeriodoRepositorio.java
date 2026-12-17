package com.parroquia.catequesis.repositorio;

import com.parroquia.catequesis.dominio.*;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RequisitoPeriodoRepositorio extends JpaRepository<RequisitoPeriodo, Long> {

    List<RequisitoPeriodo> findByPeriodoIdAndSacramentoId(Long periodoId, Long sacramentoId);

    List<RequisitoPeriodo> findByPeriodoId(Long periodoId);
}
