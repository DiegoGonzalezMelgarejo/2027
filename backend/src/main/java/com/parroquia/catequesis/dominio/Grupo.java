package com.parroquia.catequesis.dominio;

import java.time.LocalTime;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "grupo")
public class Grupo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Periodo periodo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Sacramento sacramento;

    @Column(nullable = false)
    private String nombre;

    private String diaSemana;

    private LocalTime hora;

    private String aula;

    private Integer cupo;
}
