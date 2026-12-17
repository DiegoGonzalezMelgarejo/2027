package com.parroquia.catequesis.dominio;

import java.time.LocalDate;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Entity
@Table(name = "catequista")
public class Catequista {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String nombres;

    @Column(unique = true)
    private String documento;

    private String telefono;

    private String correo;

    private LocalDate fechaIngreso;

    @Column(nullable = false)
    private boolean activo = true;
}
