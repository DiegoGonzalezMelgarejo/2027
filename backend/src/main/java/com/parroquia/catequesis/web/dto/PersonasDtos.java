package com.parroquia.catequesis.web.dto;

import com.parroquia.catequesis.dominio.*;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;

/** Familias, alumnos, catequistas, usuarios y grupos. */
public final class PersonasDtos {

    private PersonasDtos() {
    }

    public record FamiliaReq(@NotBlank String nombre, String direccion, String telefono) {
    }

    public record FamiliaResp(Long id, String nombre, String direccion, String telefono) {
        public static FamiliaResp de(Familia f) {
            return new FamiliaResp(f.getId(), f.getNombre(), f.getDireccion(), f.getTelefono());
        }
    }

    public record RepresentanteReq(@NotBlank String nombres, String parentesco, String telefono, @Email String correo) {
    }

    public record RepresentanteResp(Long id, Long familiaId, String nombres, String parentesco, String telefono,
                                    String correo) {
        public static RepresentanteResp de(Representante r) {
            return new RepresentanteResp(r.getId(), r.getFamilia().getId(), r.getNombres(), r.getParentesco(),
                    r.getTelefono(), r.getCorreo());
        }
    }

    /** @param montoTotal monto del concepto por cada alumno de la familia */
    public record PrecioEspecialReq(@NotNull Long conceptoPagoId, @NotNull @PositiveOrZero BigDecimal montoTotal,
                                    String motivo) {
    }

    public record PrecioEspecialResp(Long id, Long familiaId, Long conceptoPagoId, String concepto,
                                     BigDecimal montoNormal, BigDecimal montoTotal, String autorizadoPor,
                                     OffsetDateTime fecha, String motivo) {
        public static PrecioEspecialResp de(PrecioEspecial p) {
            return new PrecioEspecialResp(p.getId(), p.getFamilia().getId(), p.getConceptoPago().getId(),
                    p.getConceptoPago().getNombre(), p.getConceptoPago().getMontoTotal(), p.getMontoTotal(),
                    p.getAutorizadoPor(), p.getFecha(), p.getMotivo());
        }
    }

    public record AlumnoReq(Long familiaId, @NotBlank String nombres, @NotBlank String apellidos, TipoDocumento tipoDocumento,
                            String documento, @Past LocalDate fechaNacimiento, String lugarNacimiento,
                            @Pattern(regexp = "[MF]") String sexo, String colegio, String nombrePadre,
                            String nombreMadre) {
    }

    public record AlumnoResp(Long id, Long familiaId, String familia, String nombres, String apellidos,
                             TipoDocumento tipoDocumento, String documento, LocalDate fechaNacimiento,
                             String lugarNacimiento, String sexo, String colegio, String nombrePadre,
                             String nombreMadre) {
        public static AlumnoResp de(Alumno a) {
            Familia f = a.getFamilia();
            return new AlumnoResp(a.getId(), f == null ? null : f.getId(), f == null ? null : f.getNombre(),
                    a.getNombres(), a.getApellidos(), a.getTipoDocumento(), a.getDocumento(), a.getFechaNacimiento(),
                    a.getLugarNacimiento(), a.getSexo(), a.getColegio(), a.getNombrePadre(), a.getNombreMadre());
        }
    }

    public record CatequistaReq(@NotBlank String nombres, String documento, String telefono, @Email String correo,
                                LocalDate fechaIngreso, Boolean activo) {
    }

    public record CatequistaResp(Long id, String nombres, String documento, String telefono, String correo,
                                 LocalDate fechaIngreso, boolean activo) {
        public static CatequistaResp de(Catequista c) {
            return new CatequistaResp(c.getId(), c.getNombres(), c.getDocumento(), c.getTelefono(), c.getCorreo(),
                    c.getFechaIngreso(), c.isActivo());
        }
    }

    /** @param catequistaId obligatorio cuando el rol es CATEQUISTA */
    public record UsuarioReq(@NotBlank String nombreUsuario, @NotBlank @Size(min = 8) String clave,
                             @NotBlank String nombreCompleto, @NotNull Rol rol, Long catequistaId) {
    }

    public record UsuarioResp(Long id, String nombreUsuario, String nombreCompleto, Rol rol, Long catequistaId,
                              boolean activo) {
        public static UsuarioResp de(Usuario u) {
            return new UsuarioResp(u.getId(), u.getNombreUsuario(), u.getNombreCompleto(), u.getRol(),
                    u.getCatequista() == null ? null : u.getCatequista().getId(), u.isActivo());
        }
    }

    public record GrupoReq(@NotNull Long periodoId, @NotNull Long sacramentoId, @NotBlank String nombre,
                           String diaSemana, LocalTime hora, String aula, @Positive Integer cupo) {
    }

    public record CatequistaGrupoResp(Long catequistaId, String nombres, RolCatequista rol) {
        public static CatequistaGrupoResp de(GrupoCatequista gc) {
            return new CatequistaGrupoResp(gc.getCatequista().getId(), gc.getCatequista().getNombres(), gc.getRol());
        }
    }

    public record GrupoResp(Long id, Long periodoId, Long sacramentoId, String sacramento, String nombre,
                            String diaSemana, LocalTime hora, String aula, Integer cupo,
                            List<CatequistaGrupoResp> catequistas) {
        public static GrupoResp de(Grupo g, List<GrupoCatequista> catequistas) {
            return new GrupoResp(g.getId(), g.getPeriodo().getId(), g.getSacramento().getId(),
                    g.getSacramento().getNombre(), g.getNombre(), g.getDiaSemana(), g.getHora(), g.getAula(),
                    g.getCupo(), catequistas.stream().map(CatequistaGrupoResp::de).toList());
        }
    }

    public record AsignacionReq(@NotNull Long catequistaId, RolCatequista rol) {
    }
}
