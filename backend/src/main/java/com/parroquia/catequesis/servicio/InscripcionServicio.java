package com.parroquia.catequesis.servicio;

import com.parroquia.catequesis.dominio.*;
import com.parroquia.catequesis.repositorio.*;
import com.parroquia.catequesis.web.dto.MovimientosDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.Period;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional
public class InscripcionServicio {

    private final InscripcionRepositorio inscripciones;
    private final AlumnoRepositorio alumnos;
    private final PeriodoRepositorio periodos;
    private final SacramentoRepositorio sacramentos;
    private final GrupoRepositorio grupos;
    private final GeneradorObligaciones generador;
    private final FichaServicio fichas;
    private final Preparacion preparacion;
    private final Acceso acceso;

    public InscripcionServicio(InscripcionRepositorio inscripciones, AlumnoRepositorio alumnos,
                               PeriodoRepositorio periodos, SacramentoRepositorio sacramentos,
                               GrupoRepositorio grupos, GeneradorObligaciones generador, FichaServicio fichas,
                               Preparacion preparacion, Acceso acceso) {
        this.inscripciones = inscripciones;
        this.alumnos = alumnos;
        this.periodos = periodos;
        this.sacramentos = sacramentos;
        this.grupos = grupos;
        this.generador = generador;
        this.fichas = fichas;
        this.preparacion = preparacion;
        this.acceso = acceso;
    }

    /**
     * Inscribe al alumno en uno o varios sacramentos y genera, por cada uno, su ficha, sus documentos
     * pendientes y sus cargos. Va a un solo grupo, el del sacramento mayor (ver {@link Preparacion}).
     * La edad minima y el cupo del grupo solo generan avisos; no bloquean.
     *
     * @return la inscripcion del sacramento mayor entre los que se acaban de agregar
     */
    public InscripcionResp inscribir(InscripcionReq req) {
        Alumno alumno = Buscar.o404(alumnos, req.alumnoId(), "Alumno");
        Periodo periodo = Buscar.o404(periodos, req.periodoId(), "Periodo");
        Buscar.periodoAbierto(periodo);
        List<String> avisos = new ArrayList<>();
        List<Inscripcion> vigentes = new ArrayList<>(inscripciones.findVigentesDelAlumno(alumno.getId(), periodo.getId()));
        Grupo grupoAnterior = vigentes.stream().map(Inscripcion::getGrupo).filter(Objects::nonNull).findFirst().orElse(null);

        List<Inscripcion> nuevas = new ArrayList<>();
        for (Long sacramentoId : new LinkedHashSet<>(req.sacramentoIds())) {
            Sacramento sacramento = Buscar.o404(sacramentos, sacramentoId, "Sacramento");
            if (!sacramento.isActivo()) {
                throw new ReglaNegocioException("El sacramento " + sacramento.getNombre() + " no está activo");
            }
            if (inscripciones.existeVigente(alumno.getId(), periodo.getId(), sacramentoId)) {
                throw new ReglaNegocioException("El alumno ya tiene una inscripción vigente en "
                        + sacramento.getNombre() + " para el periodo " + periodo.getNombre());
            }
            fichas.prepararPara(alumno, sacramento);
            Inscripcion i = new Inscripcion();
            i.setAlumno(alumno);
            i.setPeriodo(periodo);
            i.setSacramento(sacramento);
            i.setObservaciones(req.observaciones());
            avisoEdad(alumno, sacramento, periodo).ifPresent(avisos::add);
            nuevas.add(inscripciones.saveAndFlush(i));
        }
        vigentes.addAll(nuevas);
        nuevas.forEach(generador::generarTodo);

        Inscripcion mayor = Preparacion.mayor(vigentes).orElseThrow();
        if (req.grupoId() != null) {
            mayor.setGrupo(grupoValido(req.grupoId(), mayor, avisos));
        }
        vigentes.stream().filter(i -> i != mayor).forEach(i -> i.setGrupo(null));
        if (mayor.getGrupo() == null && grupoAnterior != null) {
            avisos.add("Sale del grupo " + grupoAnterior.getNombre() + " porque ahora le corresponde uno de "
                    + mayor.getSacramento().getNombre() + ". Asígnele el grupo");
        }
        avisoBautismo(alumno, vigentes).ifPresent(avisos::add);
        return InscripcionResp.de(Preparacion.mayor(nuevas).orElseThrow(), mayor, avisos);
    }

    @Transactional(readOnly = true)
    public InscripcionResp inscripcion(Long id) {
        Inscripcion i = Buscar.o404(inscripciones, id, "Inscripción");
        Inscripcion conGrupo = preparacion.deGrupo(i);
        acceso.verificarGrupoSiCatequista(conGrupo.getGrupo());
        return InscripcionResp.de(i, conGrupo, List.of());
    }

    @Transactional(readOnly = true)
    public List<InscripcionResp> filtrar(Long periodoId, Long sacramentoId, Long grupoId) {
        if (acceso.esCatequista()) {
            if (grupoId == null) {
                throw new ReglaNegocioException("Indique el grupo");
            }
            acceso.verificarGrupo(Buscar.o404(grupos, grupoId, "Grupo"));
        }
        // Todas las del periodo en una consulta, para saber que grupo comparte cada una.
        Map<Long, List<Inscripcion>> porAlumno = inscripciones.filtrar(periodoId, null, null).stream()
                .collect(Collectors.groupingBy(i -> i.getAlumno().getId()));
        return inscripciones.filtrar(periodoId, sacramentoId, grupoId).stream()
                .map(i -> InscripcionResp.de(i, Preparacion.deGrupo(i, porAlumno.get(i.getAlumno().getId())), List.of()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<InscripcionResp> historialAlumno(Long alumnoId) {
        Buscar.o404(alumnos, alumnoId, "Alumno");
        return inscripciones.findByAlumnoIdOrderByFechaDesc(alumnoId).stream()
                .map(i -> InscripcionResp.de(i, preparacion.deGrupo(i), List.of()))
                .toList();
    }

    /** Cambia el grupo del alumno en el periodo, aunque se pida desde la inscripcion de otro sacramento. */
    public InscripcionResp cambiarGrupo(Long id, Long grupoId) {
        Inscripcion i = Buscar.o404(inscripciones, id, "Inscripción");
        Buscar.periodoAbierto(i.getPeriodo());
        if (!i.isVigente()) {
            throw new ReglaNegocioException("La inscripción está retirada");
        }
        List<String> avisos = new ArrayList<>();
        Inscripcion mayor = Preparacion.mayor(preparacion.vigentes(i)).orElse(i);
        mayor.setGrupo(grupoValido(grupoId, mayor, avisos));
        return InscripcionResp.de(i, mayor, avisos);
    }

    /**
     * Nada se borra: el retiro cambia el estado de la inscripcion. Si era la del grupo y le quedan
     * otros sacramentos, hay que asignarle un grupo del que ahora es el mayor.
     */
    public InscripcionResp retirar(Long id, String motivo) {
        Inscripcion i = Buscar.o404(inscripciones, id, "Inscripción");
        Buscar.periodoAbierto(i.getPeriodo());
        i.setEstado(EstadoInscripcion.RETIRADO);
        if (motivo != null && !motivo.isBlank()) {
            String previas = i.getObservaciones() == null ? "" : i.getObservaciones() + "\n";
            i.setObservaciones(previas + "Retiro " + LocalDate.now() + ": " + motivo);
        }
        return InscripcionResp.de(i, i, List.of());
    }

    private Grupo grupoValido(Long grupoId, Inscripcion mayor, List<String> avisos) {
        Grupo g = Buscar.o404(grupos, grupoId, "Grupo");
        if (!g.getPeriodo().getId().equals(mayor.getPeriodo().getId())
                || !g.getSacramento().getId().equals(mayor.getSacramento().getId())) {
            throw new ReglaNegocioException("El grupo " + g.getNombre() + " no sirve: al alumno le corresponde uno de "
                    + mayor.getSacramento().getNombre() + " en " + mayor.getPeriodo().getNombre());
        }
        boolean yaEsta = mayor.getGrupo() != null && mayor.getGrupo().getId().equals(g.getId());
        if (!yaEsta && g.getCupo() != null
                && inscripciones.countByGrupoIdAndEstadoNot(g.getId(), EstadoInscripcion.RETIRADO) >= g.getCupo()) {
            avisos.add("El grupo " + g.getNombre() + " ya completó su cupo de " + g.getCupo());
        }
        return g;
    }

    /** Para la Comunion y la Confirmacion hay que estar bautizado, o prepararse tambien para el Bautismo. */
    private Optional<String> avisoBautismo(Alumno alumno, List<Inscripcion> vigentes) {
        Set<TipoSacramento> tipos = vigentes.stream().map(i -> i.getSacramento().getTipo()).collect(Collectors.toSet());
        boolean loNecesita = tipos.contains(TipoSacramento.COMUNION) || tipos.contains(TipoSacramento.CONFIRMACION);
        return loNecesita && !tipos.contains(TipoSacramento.BAUTISMO) && !fichas.constaBautismo(alumno.getId())
                ? Optional.of("No consta que esté bautizado. Complete su ficha de Bautismo o inscríbalo también en ese sacramento")
                : Optional.empty();
    }

    private Optional<String> avisoEdad(Alumno alumno, Sacramento sacramento, Periodo periodo) {
        if (sacramento.getEdadMinima() == null) {
            return Optional.empty();
        }
        if (alumno.getFechaNacimiento() == null) {
            return Optional.of("Falta la fecha de nacimiento para validar la edad mínima");
        }
        int edad = Period.between(alumno.getFechaNacimiento(), periodo.getFechaFin()).getYears();
        if (edad < sacramento.getEdadMinima()) {
            return Optional.of("Al final del periodo el alumno tendrá " + edad
                    + " años y la edad mínima para " + sacramento.getNombre() + " es " + sacramento.getEdadMinima());
        }
        return Optional.empty();
    }
}
