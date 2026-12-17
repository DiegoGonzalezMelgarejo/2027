package com.parroquia.catequesis.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param jwtSecreto      clave HMAC para firmar los tokens (minimo 32 caracteres)
 * @param jwtHorasVigencia horas de validez del token
 * @param adminUsuario    usuario coordinador que se crea si la base no tiene usuarios
 * @param adminClave      clave de ese usuario inicial (si esta vacia no se crea)
 */
@ConfigurationProperties(prefix = "app")
public record PropiedadesApp(String jwtSecreto, int jwtHorasVigencia, String adminUsuario, String adminClave) {

    public PropiedadesApp {
        if (jwtSecreto == null || jwtSecreto.length() < 32) {
            throw new IllegalStateException("app.jwt-secreto (variable JWT_SECRETO) debe tener al menos 32 caracteres");
        }
        if (jwtHorasVigencia <= 0) {
            jwtHorasVigencia = 12;
        }
    }
}
