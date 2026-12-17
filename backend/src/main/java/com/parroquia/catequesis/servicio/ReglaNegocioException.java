package com.parroquia.catequesis.servicio;

/** Una operacion que viola una regla de negocio (periodo cerrado, inscripcion duplicada, etc.). */
public class ReglaNegocioException extends RuntimeException {

    public ReglaNegocioException(String mensaje) {
        super(mensaje);
    }
}
