package com.parroquia.catequesis.dominio;


import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "sacramento")
public class Sacramento {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String nombre;

    private Integer edadMinima;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TipoSacramento tipo = TipoSacramento.OTRO;

    @Column(nullable = false)
    private boolean activo = true;
}
