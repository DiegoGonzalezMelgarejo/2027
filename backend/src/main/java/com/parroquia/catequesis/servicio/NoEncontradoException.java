package com.parroquia.catequesis.servicio;

public class NoEncontradoException extends RuntimeException {

    public NoEncontradoException(String entidad, Long id) {
        super(entidad + " " + id + " no existe");
    }
}
