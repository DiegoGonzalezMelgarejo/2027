package com.parroquia.catequesis.servicio;

import com.parroquia.catequesis.dominio.Grupo;
import com.parroquia.catequesis.dominio.Rol;
import com.parroquia.catequesis.repositorio.GrupoCatequistaRepositorio;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

/** Datos del usuario autenticado y regla "un catequista solo ve sus grupos". */
@Component
public class Acceso {

    private final GrupoCatequistaRepositorio grupoCatequistas;

    public Acceso(GrupoCatequistaRepositorio grupoCatequistas) {
        this.grupoCatequistas = grupoCatequistas;
    }

    private Jwt jwt() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof Jwt jwt) {
            return jwt;
        }
        throw new AccessDeniedException("Sin sesión");
    }

    public String nombreUsuario() {
        return jwt().getSubject();
    }

    public Rol rol() {
        return Rol.valueOf(jwt().getClaimAsString("rol"));
    }

    public boolean esCatequista() {
        return rol() == Rol.CATEQUISTA;
    }

    public Long catequistaId() {
        Object valor = jwt().getClaims().get("catequistaId");
        return valor == null ? null : ((Number) valor).longValue();
    }

    /** Igual que {@link #verificarGrupo}, pero solo aplica la regla a catequistas. */
    public void verificarGrupoSiCatequista(Grupo grupo) {
        if (esCatequista()) {
            verificarGrupo(grupo);
        }
    }

    /** Lanza 403 si el usuario es catequista y el grupo no le esta asignado. */
    public void verificarGrupo(Grupo grupo) {
        if (grupo == null) {
            if (esCatequista()) {
                throw new AccessDeniedException("Sin grupo asignado");
            }
            return;
        }
        if (esCatequista() && !grupoCatequistas.existsByGrupoIdAndCatequistaId(grupo.getId(), catequistaId())) {
            throw new AccessDeniedException("El grupo no está asignado a este catequista");
        }
    }
}
