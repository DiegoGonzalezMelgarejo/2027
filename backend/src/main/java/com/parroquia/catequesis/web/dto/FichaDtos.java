package com.parroquia.catequesis.web.dto;

import com.parroquia.catequesis.dominio.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.util.List;

/** Ficha de cada sacramento del alumno, con sus padrinos. */
public final class FichaDtos {

    private FichaDtos() {
    }

    public record PadrinoReq(@NotNull TipoPadrino tipo, @NotBlank @Size(max = 150) String nombres,
                             @Size(max = 30) String documento, @Size(max = 30) String telefono,
                             @Past LocalDate fechaNacimiento, boolean confirmado) {
    }

    public record PadrinoResp(Long id, TipoPadrino tipo, String nombres, String documento, String telefono,
                              LocalDate fechaNacimiento, boolean confirmado) {
        public static PadrinoResp de(Padrino p) {
            return new PadrinoResp(p.getId(), p.getTipo(), p.getNombres(), p.getDocumento(), p.getTelefono(),
                    p.getFechaNacimiento(), p.isConfirmado());
        }
    }

    /** @param padrinos reemplaza la lista guardada: a lo sumo un padrino y una madrina */
    public record FichaReq(boolean recibido, LocalDate fecha, @Size(max = 150) String parroquia,
                           @Size(max = 100) String ciudad, @Size(max = 100) String diocesis,
                           @Size(max = 150) String ministro, @Size(max = 20) String libro, @Size(max = 20) String folio,
                           @Size(max = 20) String numero, LocalDate fechaConfesion, LocalDate fechaAvisoBautismo,
                           @Size(max = 1000) String observaciones, @Size(max = 2) List<@Valid PadrinoReq> padrinos) {
    }

    /**
     * @param inscripcionId la inscripcion vigente mas reciente en ese sacramento; null si no se prepara aqui
     * @param faltantes     datos que piden los libros parroquiales y no estan
     * @param avisos        condiciones de los padrinos que no se cumplen o no constan; no bloquean
     */
    public record FichaResp(Long alumnoId, Long sacramentoId, String sacramento, TipoSacramento tipo,
                            boolean recibido, LocalDate fecha, String parroquia, String ciudad, String diocesis,
                            String ministro, String libro, String folio, String numero, LocalDate fechaConfesion,
                            LocalDate fechaAvisoBautismo, String observaciones, List<PadrinoResp> padrinos,
                            Long inscripcionId, String periodo, List<String> faltantes, List<String> avisos) {
    }
}
