package com.parroquia.catequesis.dominio;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "concepto_pago")
public class ConceptoPago {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Periodo periodo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Sacramento sacramento;

    @Column(nullable = false)
    private String nombre;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal montoTotal;

    @Column(nullable = false)
    private boolean obligatorio = true;

    @Column(nullable = false)
    private int numeroCuotas = 1;

    @OneToMany(mappedBy = "conceptoPago", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("numero")
    private List<CuotaConcepto> cuotas = new ArrayList<>();
}
