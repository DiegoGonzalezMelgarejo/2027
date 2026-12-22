package com.parroquia.catequesis.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Getter
@Setter
@Entity
@Table(name = "padrino")
public class Padrino {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private FichaSacramento ficha;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TipoPadrino tipo;

    @Column(nullable = false)
    private String nombres;

    private String documento;

    private String telefono;

    private LocalDate fechaNacimiento;

    @Column(nullable = false)
    private boolean confirmado;
}
