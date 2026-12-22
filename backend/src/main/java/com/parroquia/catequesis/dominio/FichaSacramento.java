package com.parroquia.catequesis.dominio;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** Datos de un sacramento de un alumno, lo haya recibido aqui o en otra parroquia. No depende del periodo. */
@Getter
@Setter
@Entity
@Table(name = "ficha_sacramento")
public class FichaSacramento {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Alumno alumno;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Sacramento sacramento;

    @Column(nullable = false)
    private boolean recibido;

    /** Fecha en que lo recibio o, si aun no lo recibe, la programada. */
    private LocalDate fecha;

    private String parroquia;

    private String ciudad;

    private String diocesis;

    private String ministro;

    private String libro;

    private String folio;

    private String numero;

    /** Solo Primera Comunion. */
    private LocalDate fechaConfesion;

    /** Solo Confirmacion: cuando se aviso a la parroquia de bautismo. */
    private LocalDate fechaAvisoBautismo;

    private String observaciones;

    @OneToMany(mappedBy = "ficha", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("tipo desc")
    private List<Padrino> padrinos = new ArrayList<>();
}
