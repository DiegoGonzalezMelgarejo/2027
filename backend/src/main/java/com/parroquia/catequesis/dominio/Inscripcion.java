package com.parroquia.catequesis.dominio;

import java.time.LocalDate;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "inscripcion")
public class Inscripcion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Alumno alumno;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Periodo periodo;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Sacramento sacramento;

    @ManyToOne(fetch = FetchType.LAZY)
    private Grupo grupo;

    @Column(nullable = false)
    private LocalDate fecha = LocalDate.now();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private EstadoInscripcion estado = EstadoInscripcion.ACTIVO;

    /** null = calculo automatico; true/false = decision del coordinador. */
    private Boolean aptitudForzada;

    private String motivoForzado;

    private String observaciones;

    public boolean isVigente() {
        return estado != EstadoInscripcion.RETIRADO;
    }
}
