package com.parroquia.catequesis.dominio;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "precio_especial")
public class PrecioEspecial {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Familia familia;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private ConceptoPago conceptoPago;

    /** Monto total del concepto POR ALUMNO de la familia; reemplaza el monto normal. */
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal montoTotal;

    @Column(nullable = false)
    private String autorizadoPor;

    @Column(nullable = false)
    private OffsetDateTime fecha = OffsetDateTime.now();

    private String motivo;
}
