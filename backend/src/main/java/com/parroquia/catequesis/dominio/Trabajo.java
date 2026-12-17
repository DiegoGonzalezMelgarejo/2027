package com.parroquia.catequesis.dominio;

import java.time.LocalDate;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "trabajo")
public class Trabajo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Grupo grupo;

    @Column(nullable = false)
    private String titulo;

    private String descripcion;

    private LocalDate fechaEntrega;

    @Column(nullable = false)
    private boolean obligatorio = true;
}
