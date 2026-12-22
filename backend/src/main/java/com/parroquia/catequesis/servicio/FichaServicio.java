package com.parroquia.catequesis.servicio;

import com.parroquia.catequesis.dominio.*;
import com.parroquia.catequesis.repositorio.*;
import com.parroquia.catequesis.web.dto.FichaDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.Period;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Una ficha por alumno y sacramento con los datos de los libros parroquiales
 * (canones 535, 877 y 895 del Codigo de Derecho Canonico). Lo que falta se avisa, pero no bloquea.
 */
@Service
@Transactional
public class FichaServicio {

    /** Canon 874; el obispo diocesano puede fijar otra. */
    private static final int EDAD_MINIMA_PADRINO = 16;

    /** Los que se muestran siempre, aunque el alumno todavia no tenga datos. */
    private static final Set<TipoSacramento> INICIACION =
            EnumSet.of(TipoSacramento.BAUTISMO, TipoSacramento.COMUNION, TipoSacramento.CONFIRMACION);

    private static final Set<TipoSacramento> CON_PADRINOS =
            EnumSet.of(TipoSacramento.BAUTISMO, TipoSacramento.CONFIRMACION);

    private final FichaSacramentoRepositorio fichas;
    private final AlumnoRepositorio alumnos;
    private final SacramentoRepositorio sacramentos;
    private final InscripcionRepositorio inscripciones;

    public FichaServicio(FichaSacramentoRepositorio fichas, AlumnoRepositorio alumnos,
                         SacramentoRepositorio sacramentos, InscripcionRepositorio inscripciones) {
        this.fichas = fichas;
        this.alumnos = alumnos;
        this.sacramentos = sacramentos;
        this.inscripciones = inscripciones;
    }

    /** Fichas del alumno en el orden de los sacramentos; las que aun no existen salen vacias. */
    @Transactional(readOnly = true)
    public List<FichaResp> fichas(Long alumnoId) {
        Alumno alumno = Buscar.o404(alumnos, alumnoId, "Alumno");
        Map<Long, FichaSacramento> porSacramento = fichas.findByAlumnoId(alumnoId).stream()
                .collect(Collectors.toMap(f -> f.getSacramento().getId(), Function.identity()));
        List<Inscripcion> historial = inscripciones.findByAlumnoIdOrderByFechaDesc(alumnoId);
        boolean bautizado = constaBautismo(porSacramento.values());
        return sacramentos.findAll().stream()
                .filter(s -> porSacramento.containsKey(s.getId()) || (s.isActivo() && INICIACION.contains(s.getTipo())))
                .sorted(Comparator.comparing(Sacramento::getTipo).thenComparing(Sacramento::getId))
                .map(s -> respuesta(porSacramento.getOrDefault(s.getId(), nueva(alumno, s)), historial, bautizado))
                .toList();
    }

    public FichaResp guardar(Long alumnoId, Long sacramentoId, FichaReq req) {
        Alumno alumno = Buscar.o404(alumnos, alumnoId, "Alumno");
        Sacramento sacramento = Buscar.o404(sacramentos, sacramentoId, "Sacramento");
        if (req.recibido() && req.fecha() != null && req.fecha().isAfter(LocalDate.now())) {
            throw new ReglaNegocioException("La fecha del sacramento recibido no puede ser futura");
        }
        List<PadrinoReq> padrinos = req.padrinos() == null ? List.of() : req.padrinos();
        if (padrinos.stream().map(PadrinoReq::tipo).distinct().count() < padrinos.size()) {
            throw new ReglaNegocioException("Puede haber un padrino, una madrina, o uno de cada uno");
        }
        FichaSacramento f = fichas.findByAlumnoIdAndSacramentoId(alumnoId, sacramentoId)
                .orElseGet(() -> nueva(alumno, sacramento));
        f.setRecibido(req.recibido());
        f.setFecha(req.fecha());
        f.setParroquia(req.parroquia());
        f.setCiudad(req.ciudad());
        f.setDiocesis(req.diocesis());
        f.setMinistro(req.ministro());
        f.setLibro(req.libro());
        f.setFolio(req.folio());
        f.setNumero(req.numero());
        f.setFechaConfesion(req.fechaConfesion());
        f.setFechaAvisoBautismo(req.fechaAvisoBautismo());
        f.setObservaciones(req.observaciones());
        f.getPadrinos().clear();
        padrinos.forEach(p -> f.getPadrinos().add(padrino(f, p)));
        fichas.saveAndFlush(f);

        List<Inscripcion> historial = inscripciones.findByAlumnoIdOrderByFechaDesc(alumnoId);
        reflejarEnInscripciones(f, historial);
        return respuesta(f, historial, constaBautismo(fichas.findByAlumnoId(alumnoId)));
    }

    /** Al inscribir, el alumno queda con la ficha de ese sacramento. No se puede preparar el que ya recibio. */
    void prepararPara(Alumno alumno, Sacramento sacramento) {
        FichaSacramento f = fichas.findByAlumnoIdAndSacramentoId(alumno.getId(), sacramento.getId())
                .orElseGet(() -> fichas.save(nueva(alumno, sacramento)));
        if (f.isRecibido()) {
            throw new ReglaNegocioException("Según su ficha, el alumno ya recibió " + sacramento.getNombre()
                    + ". Si es un error, corrija la ficha primero");
        }
    }

    boolean constaBautismo(Long alumnoId) {
        return constaBautismo(fichas.findByAlumnoId(alumnoId));
    }

    private static boolean constaBautismo(Collection<FichaSacramento> fichas) {
        return fichas.stream().anyMatch(f -> f.getSacramento().getTipo() == TipoSacramento.BAUTISMO && f.isRecibido());
    }

    /** El estado de la inscripcion sigue a la ficha mientras el periodo no este cerrado. */
    private static void reflejarEnInscripciones(FichaSacramento f, List<Inscripcion> historial) {
        historial.stream()
                .filter(i -> i.isVigente() && !i.getPeriodo().isCerrado()
                        && i.getSacramento().getId().equals(f.getSacramento().getId()))
                .forEach(i -> {
                    if (f.isRecibido()) {
                        i.setEstado(EstadoInscripcion.RECIBIO_SACRAMENTO);
                    } else if (i.getEstado() == EstadoInscripcion.RECIBIO_SACRAMENTO) {
                        i.setEstado(EstadoInscripcion.ACTIVO);
                    }
                });
    }

    private static FichaSacramento nueva(Alumno alumno, Sacramento sacramento) {
        FichaSacramento f = new FichaSacramento();
        f.setAlumno(alumno);
        f.setSacramento(sacramento);
        return f;
    }

    private static Padrino padrino(FichaSacramento f, PadrinoReq req) {
        Padrino p = new Padrino();
        p.setFicha(f);
        p.setTipo(req.tipo());
        p.setNombres(req.nombres().trim());
        p.setDocumento(req.documento());
        p.setTelefono(req.telefono());
        p.setFechaNacimiento(req.fechaNacimiento());
        p.setConfirmado(req.confirmado());
        return p;
    }

    private static FichaResp respuesta(FichaSacramento f, List<Inscripcion> historial, boolean bautizado) {
        Sacramento s = f.getSacramento();
        Inscripcion i = historial.stream()
                .filter(x -> x.isVigente() && x.getSacramento().getId().equals(s.getId()))
                .findFirst().orElse(null);
        return new FichaResp(f.getAlumno().getId(), s.getId(), s.getNombre(), s.getTipo(), f.isRecibido(), f.getFecha(),
                f.getParroquia(), f.getCiudad(), f.getDiocesis(), f.getMinistro(), f.getLibro(), f.getFolio(),
                f.getNumero(), f.getFechaConfesion(), f.getFechaAvisoBautismo(), f.getObservaciones(),
                f.getPadrinos().stream().map(PadrinoResp::de).toList(),
                i == null ? null : i.getId(), i == null ? null : i.getPeriodo().getNombre(),
                faltantes(f, i != null, bautizado), avisosPadrinos(f));
    }

    /**
     * Si se prepara aqui se piden todos los datos del libro. Si lo recibio en otra parte,
     * basta saber cuando y donde, para poder pedir la partida.
     */
    static List<String> faltantes(FichaSacramento f, boolean preparadoAqui, boolean bautizado) {
        List<String> faltan = new ArrayList<>();
        TipoSacramento tipo = f.getSacramento().getTipo();
        Alumno a = f.getAlumno();
        if (preparadoAqui) {
            if (tipo == TipoSacramento.BAUTISMO) {
                if (a.getFechaNacimiento() == null) faltan.add("Fecha de nacimiento");
                if (vacio(a.getLugarNacimiento())) faltan.add("Lugar de nacimiento");
            }
            if (tipo == TipoSacramento.COMUNION || tipo == TipoSacramento.CONFIRMACION) {
                if (!bautizado) faltan.add("Datos del bautismo");
            }
            if (CON_PADRINOS.contains(tipo)) {
                if (vacio(a.getNombrePadre()) && vacio(a.getNombreMadre())) faltan.add("Nombres de los padres");
                if (f.getPadrinos().isEmpty()) faltan.add("Padrino o madrina");
            }
            if (tipo == TipoSacramento.COMUNION && f.getFechaConfesion() == null) faltan.add("Fecha de la confesión");
        }
        if (f.isRecibido()) {
            if (f.getFecha() == null) faltan.add("Fecha");
            if (vacio(f.getParroquia())) faltan.add("Parroquia");
            if (preparadoAqui) {
                if (vacio(f.getMinistro())) faltan.add("Ministro");
                if (tipo == TipoSacramento.CONFIRMACION && f.getFechaAvisoBautismo() == null) {
                    faltan.add("Aviso a la parroquia de bautismo");
                }
            }
        }
        return faltan;
    }

    /** Condiciones del canon 874 que se pueden revisar con los datos guardados. Ya recibido, no hay nada que corregir. */
    static List<String> avisosPadrinos(FichaSacramento f) {
        if (f.isRecibido() || !CON_PADRINOS.contains(f.getSacramento().getTipo())) {
            return List.of();
        }
        List<String> avisos = new ArrayList<>();
        LocalDate dia = f.getFecha() == null ? LocalDate.now() : f.getFecha();
        Alumno a = f.getAlumno();
        for (Padrino p : f.getPadrinos()) {
            if (p.getFechaNacimiento() != null
                    && Period.between(p.getFechaNacimiento(), dia).getYears() < EDAD_MINIMA_PADRINO) {
                avisos.add(p.getNombres() + " no tiene los " + EDAD_MINIMA_PADRINO + " años cumplidos");
            }
            if (!p.isConfirmado()) {
                avisos.add("No consta que " + p.getNombres() + " esté confirmado");
            }
            if (mismoNombre(p.getNombres(), a.getNombrePadre()) || mismoNombre(p.getNombres(), a.getNombreMadre())) {
                avisos.add(p.getNombres() + " figura como padre o madre y no puede ser padrino");
            }
        }
        return avisos;
    }

    private static boolean mismoNombre(String a, String b) {
        return !vacio(a) && !vacio(b) && a.trim().equalsIgnoreCase(b.trim());
    }

    private static boolean vacio(String s) {
        return s == null || s.isBlank();
    }
}
