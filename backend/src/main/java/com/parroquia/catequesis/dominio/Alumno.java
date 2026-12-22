package com.parroquia.catequesis.dominio;

import java.time.LocalDate;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "alumno")
public class Alumno {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    private Familia familia;

    @Column(nullable = false)
    private String nombres;

    @Column(nullable = false)
    private String apellidos;

    @Enumerated(EnumType.STRING)
    private TipoDocumento tipoDocumento;

    @Column(unique = true)
    private String documento;

    private LocalDate fechaNacimiento;

    private String lugarNacimiento;

    private String sexo;

    private String colegio;

    /** Los que constan en el registro civil o la sentencia de adopcion; puede faltar uno. */
    private String nombrePadre;

    private String nombreMadre;
}
