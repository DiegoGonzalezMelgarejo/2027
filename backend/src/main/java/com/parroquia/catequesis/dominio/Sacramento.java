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

    @Column(nullable = false)
    private boolean activo = true;
}
