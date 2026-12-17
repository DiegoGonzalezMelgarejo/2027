package com.parroquia.catequesis.web.dto;

import com.parroquia.catequesis.dominio.Rol;
import jakarta.validation.constraints.NotBlank;

import java.time.Instant;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record LoginReq(@NotBlank String usuario, @NotBlank String clave) {
    }

    public record LoginResp(String token, String usuario, String nombreCompleto, Rol rol, Instant expiraEn) {
    }
}
