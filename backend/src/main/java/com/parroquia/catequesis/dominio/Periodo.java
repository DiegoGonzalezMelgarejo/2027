package com.parroquia.catequesis.dominio;

import java.math.BigDecimal;
import java.time.LocalDate;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "periodo")
public class Periodo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String nombre;

    @Column(nullable = false)
    private LocalDate fechaInicio;

    @Column(nullable = false)
    private LocalDate fechaFin;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private EstadoPeriodo estado = EstadoPeriodo.PLANIFICADO;

    /** Faltas sin justificar a partir de las cuales se muestra una alerta (solo aviso). */
    @Column(nullable = false)
    private int faltasAlerta = 3;

    /** Promedio minimo de trabajos para ser apto. */
    @Column(nullable = false, precision = 2, scale = 1)
    private BigDecimal notaMinima = new BigDecimal("3.0");

    public boolean isCerrado() {
        return estado == EstadoPeriodo.CERRADO;
    }
}
