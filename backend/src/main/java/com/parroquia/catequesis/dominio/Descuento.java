package com.parroquia.catequesis.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

/** Descuento a un alumno en un concepto de pago, con la anotacion de por que se le dio. */
@Getter
@Setter
@Entity
@Table(name = "descuento")
public class Descuento {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Inscripcion inscripcion;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private ConceptoPago conceptoPago;

    @Column(nullable = false)
    private BigDecimal valor;

    @Column(nullable = false)
    private String motivo;

    @Column(nullable = false)
    private String autorizadoPor;

    @Column(nullable = false)
    private OffsetDateTime fecha = OffsetDateTime.now();
}
