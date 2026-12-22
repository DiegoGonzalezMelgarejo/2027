package com.parroquia.catequesis.dominio;

import java.time.LocalDate;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "requisito_periodo")
public class RequisitoPeriodo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Periodo periodo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Sacramento sacramento;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Requisito requisito;

    @Column(nullable = false)
    private boolean obligatorio = true;

    private LocalDate fechaLimite;

    /** Dias que puede tener de expedido al entregarlo; null = no vence. */
    private Integer vigenciaDias;
}
