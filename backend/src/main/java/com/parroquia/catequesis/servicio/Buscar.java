package com.parroquia.catequesis.servicio;

import org.springframework.data.jpa.repository.JpaRepository;

final class Buscar {

    private Buscar() {
    }

    static <T> T o404(JpaRepository<T, Long> repositorio, Long id, String entidad) {
        if (id == null) {
            throw new NoEncontradoException(entidad, null);
        }
        return repositorio.findById(id).orElseThrow(() -> new NoEncontradoException(entidad, id));
    }

    static void periodoAbierto(com.parroquia.catequesis.dominio.Periodo periodo) {
        if (periodo.isCerrado()) {
            throw new ReglaNegocioException("El periodo " + periodo.getNombre() + " está cerrado y no admite cambios");
        }
    }
}
