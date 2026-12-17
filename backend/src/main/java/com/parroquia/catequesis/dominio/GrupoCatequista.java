package com.parroquia.catequesis.dominio;


import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "grupo_catequista")
public class GrupoCatequista {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Grupo grupo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Catequista catequista;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private RolCatequista rol = RolCatequista.TITULAR;
}
