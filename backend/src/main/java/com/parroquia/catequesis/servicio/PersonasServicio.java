package com.parroquia.catequesis.servicio;

import com.parroquia.catequesis.dominio.*;
import com.parroquia.catequesis.repositorio.*;
import com.parroquia.catequesis.web.dto.PersonasDtos.*;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;

/** Familias (con su precio especial), representantes, alumnos, catequistas y usuarios. */
@Service
@Transactional
public class PersonasServicio {

    private final FamiliaRepositorio familias;
    private final RepresentanteRepositorio representantes;
    private final PrecioEspecialRepositorio preciosEspeciales;
    private final ConceptoPagoRepositorio conceptos;
    private final AlumnoRepositorio alumnos;
    private final CatequistaRepositorio catequistas;
    private final UsuarioRepositorio usuarios;
    private final GeneradorObligaciones generador;
    private final PasswordEncoder encoder;
    private final Acceso acceso;

    public PersonasServicio(FamiliaRepositorio familias, RepresentanteRepositorio representantes,
                            PrecioEspecialRepositorio preciosEspeciales, ConceptoPagoRepositorio conceptos,
                            AlumnoRepositorio alumnos, CatequistaRepositorio catequistas, UsuarioRepositorio usuarios,
                            GeneradorObligaciones generador, PasswordEncoder encoder, Acceso acceso) {
        this.familias = familias;
        this.representantes = representantes;
        this.preciosEspeciales = preciosEspeciales;
        this.conceptos = conceptos;
        this.alumnos = alumnos;
        this.catequistas = catequistas;
        this.usuarios = usuarios;
        this.generador = generador;
        this.encoder = encoder;
        this.acceso = acceso;
    }

    // ---------------------------------------------------------------- familias

    @Transactional(readOnly = true)
    public List<Familia> buscarFamilias(String texto) {
        return familias.findByNombreContainingIgnoreCaseOrderByNombre(texto == null ? "" : texto.trim());
    }

    @Transactional(readOnly = true)
    public Familia familia(Long id) {
        return Buscar.o404(familias, id, "Familia");
    }

    public Familia guardarFamilia(Long id, FamiliaReq req) {
        Familia f = id == null ? new Familia() : familia(id);
        f.setNombre(req.nombre());
        f.setDireccion(req.direccion());
        f.setTelefono(req.telefono());
        return familias.save(f);
    }

    @Transactional(readOnly = true)
    public List<Representante> representantes(Long familiaId) {
        familia(familiaId);
        return representantes.findByFamiliaId(familiaId);
    }

    public Representante guardarRepresentante(Long familiaId, Long id, RepresentanteReq req) {
        Representante r = id == null ? new Representante() : Buscar.o404(representantes, id, "Representante");
        r.setFamilia(familia(familiaId));
        r.setNombres(req.nombres());
        r.setParentesco(req.parentesco());
        r.setTelefono(req.telefono());
        r.setCorreo(req.correo());
        return representantes.save(r);
    }

    @Transactional(readOnly = true)
    public List<PrecioEspecial> preciosEspeciales(Long familiaId) {
        familia(familiaId);
        return preciosEspeciales.findByFamiliaId(familiaId);
    }

    /**
     * El parroco fija un precio personalizado para una familia en un concepto.
     * Se aplica por alumno y recalcula los cargos de los alumnos de la familia ya inscritos.
     */
    public PrecioEspecial asignarPrecioEspecial(Long familiaId, PrecioEspecialReq req) {
        Familia familia = familia(familiaId);
        ConceptoPago concepto = Buscar.o404(conceptos, req.conceptoPagoId(), "Concepto de pago");
        Buscar.periodoAbierto(concepto.getPeriodo());
        PrecioEspecial pe = preciosEspeciales.findByFamiliaIdAndConceptoPagoId(familiaId, concepto.getId())
                .orElseGet(PrecioEspecial::new);
        pe.setFamilia(familia);
        pe.setConceptoPago(concepto);
        pe.setMontoTotal(req.montoTotal());
        pe.setMotivo(req.motivo());
        pe.setAutorizadoPor(acceso.nombreUsuario());
        pe.setFecha(OffsetDateTime.now());
        pe = preciosEspeciales.saveAndFlush(pe);
        generador.recalcularFamilia(familia, concepto);
        return pe;
    }

    /** Quita el precio especial; los cargos vuelven al monto normal. */
    public void quitarPrecioEspecial(Long familiaId, Long precioId) {
        PrecioEspecial pe = Buscar.o404(preciosEspeciales, precioId, "Precio especial");
        if (!pe.getFamilia().getId().equals(familiaId)) {
            throw new NoEncontradoException("Precio especial", precioId);
        }
        Buscar.periodoAbierto(pe.getConceptoPago().getPeriodo());
        preciosEspeciales.delete(pe);
        preciosEspeciales.flush();
        generador.recalcularFamilia(pe.getFamilia(), pe.getConceptoPago());
    }

    // ----------------------------------------------------------------- alumnos

    @Transactional(readOnly = true)
    public List<Alumno> buscarAlumnos(String texto, Long familiaId) {
        if (familiaId != null) {
            return alumnos.findByFamiliaId(familiaId);
        }
        if (texto == null || texto.isBlank()) {
            return alumnos.findAll(Sort.by("apellidos", "nombres"));
        }
        return alumnos.buscar(texto.trim());
    }

    @Transactional(readOnly = true)
    public Alumno alumno(Long id) {
        return Buscar.o404(alumnos, id, "Alumno");
    }

    public Alumno guardarAlumno(Long id, AlumnoReq req) {
        Alumno a = id == null ? new Alumno() : alumno(id);
        a.setFamilia(req.familiaId() == null ? null : familia(req.familiaId()));
        a.setNombres(req.nombres());
        a.setApellidos(req.apellidos());
        a.setDocumento(req.documento() == null || req.documento().isBlank() ? null : req.documento().trim());
        a.setFechaNacimiento(req.fechaNacimiento());
        a.setSexo(req.sexo());
        a.setColegio(req.colegio());
        a.setTipoDocumento(req.tipoDocumento());
        a.setLugarNacimiento(req.lugarNacimiento());
        a.setNombrePadre(req.nombrePadre());
        a.setNombreMadre(req.nombreMadre());
        return alumnos.save(a);
    }

    // ------------------------------------------------------------- catequistas

    @Transactional(readOnly = true)
    public List<Catequista> listarCatequistas() {
        return catequistas.findAll(Sort.by("nombres"));
    }

    public Catequista guardarCatequista(Long id, CatequistaReq req) {
        Catequista c = id == null ? new Catequista() : Buscar.o404(catequistas, id, "Catequista");
        c.setNombres(req.nombres());
        c.setDocumento(req.documento() == null || req.documento().isBlank() ? null : req.documento().trim());
        c.setTelefono(req.telefono());
        c.setCorreo(req.correo());
        c.setFechaIngreso(req.fechaIngreso());
        if (req.activo() != null) {
            c.setActivo(req.activo());
        }
        return catequistas.save(c);
    }

    // ---------------------------------------------------------------- usuarios

    @Transactional(readOnly = true)
    public List<Usuario> listarUsuarios() {
        return usuarios.findAll(Sort.by("nombreUsuario"));
    }

    public Usuario crearUsuario(UsuarioReq req) {
        Usuario u = new Usuario();
        u.setNombreUsuario(req.nombreUsuario().trim());
        u.setClaveHash(encoder.encode(req.clave()));
        u.setNombreCompleto(req.nombreCompleto());
        u.setRol(req.rol());
        if (req.rol() == Rol.CATEQUISTA) {
            if (req.catequistaId() == null) {
                throw new ReglaNegocioException("Un usuario catequista debe estar ligado a un catequista");
            }
            u.setCatequista(Buscar.o404(catequistas, req.catequistaId(), "Catequista"));
        }
        return usuarios.save(u);
    }

    public Usuario cambiarActivo(Long id, boolean activo) {
        Usuario u = Buscar.o404(usuarios, id, "Usuario");
        u.setActivo(activo);
        return u;
    }
}
