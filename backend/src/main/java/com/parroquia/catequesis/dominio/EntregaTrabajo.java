package com.parroquia.catequesis.dominio;

import java.math.BigDecimal;
import java.time.LocalDate;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "entrega_trabajo")
public class EntregaTrabajo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Trabajo trabajo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Inscripcion inscripcion;

    /** 0 a 5 con un decimal; null = no entregado. */
    @Column(precision = 2, scale = 1)
    private BigDecimal nota;

    private LocalDate fecha;
}
