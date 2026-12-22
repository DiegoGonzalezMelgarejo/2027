package com.parroquia.catequesis.dominio;

import java.time.LocalDate;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "documento_entregado")
public class DocumentoEntregado {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Inscripcion inscripcion;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private RequisitoPeriodo requisitoPeriodo;

    @Column(nullable = false)
    private boolean entregado;

    /** El documento no se le pide a este alumno; no impide ser apto. */
    @Column(nullable = false)
    private boolean noAplica;

    private LocalDate fechaExpedicion;

    private LocalDate fecha;

    private String recibidoPor;
}
