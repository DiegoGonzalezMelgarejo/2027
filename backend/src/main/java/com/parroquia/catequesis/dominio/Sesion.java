package com.parroquia.catequesis.dominio;

import java.time.LocalDate;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "sesion")
public class Sesion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Grupo grupo;

    @Column(nullable = false)
    private LocalDate fecha;

    private String tema;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TipoSesion tipo = TipoSesion.CLASE;
}
