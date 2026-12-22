package com.parroquia.catequesis.servicio;

import com.parroquia.catequesis.dominio.*;
import com.parroquia.catequesis.repositorio.*;
import com.parroquia.catequesis.web.dto.MovimientosDtos;
import com.parroquia.catequesis.web.dto.MovimientosDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Calcula si un alumno es apto para recibir el sacramento. Debe cumplir las tres condiciones:
 * <ol>
 *     <li>Requisitos: todos los documentos obligatorios entregados o marcados como "no aplica".</li>
 *     <li>Pagos: todas las cuotas de conceptos obligatorios con saldo cero.</li>
 *     <li>Trabajos: promedio mayor o igual a la nota minima del periodo (3.0 por defecto).</li>
 * </ol>
 * La asistencia no bloquea: al llegar a N faltas sin justificar (3 por defecto) solo se marca una alerta.
 * El coordinador puede forzar el resultado con un motivo.
 */
@Service
@Transactional
public class AptitudServicio {

    private static final Set<EstadoInscripcion> EVALUABLES =
            Set.of(EstadoInscripcion.ACTIVO, EstadoInscripcion.APTO, EstadoInscripcion.NO_APTO);

    private final InscripcionRepositorio inscripciones;
    private final DocumentoEntregadoRepositorio documentos;
    private final CargoRepositorio cargos;
    private final TrabajoRepositorio trabajos;
    private final EntregaTrabajoRepositorio entregas;
    private final AsistenciaRepositorio asistencias;
    private final GrupoRepositorio grupos;
    private final Preparacion preparacion;
    private final Acceso acceso;

    public AptitudServicio(InscripcionRepositorio inscripciones, DocumentoEntregadoRepositorio documentos,
                           CargoRepositorio cargos, TrabajoRepositorio trabajos, EntregaTrabajoRepositorio entregas,
                           AsistenciaRepositorio asistencias, GrupoRepositorio grupos, Preparacion preparacion,
                           Acceso acceso) {
        this.inscripciones = inscripciones;
        this.documentos = documentos;
        this.cargos = cargos;
        this.trabajos = trabajos;
        this.entregas = entregas;
        this.asistencias = asistencias;
        this.grupos = grupos;
        this.preparacion = preparacion;
        this.acceso = acceso;
    }

    @Transactional(readOnly = true)
    public AptitudResp evaluar(Long inscripcionId) {
        Inscripcion i = Buscar.o404(inscripciones, inscripcionId, "Inscripción");
        acceso.verificarGrupoSiCatequista(preparacion.grupo(i));
        return evaluar(i);
    }

    @Transactional(readOnly = true)
    public AptitudResp evaluar(Inscripcion i) {
        Periodo periodo = i.getPeriodo();
        // La asistencia y las notas son las del grupo, compartidas por todos los sacramentos que prepara.
        Inscripcion conGrupo = preparacion.deGrupo(i);

        List<String> pendientes = documentos.findByInscripcionId(i.getId()).stream()
                .filter(d -> d.getRequisitoPeriodo().isObligatorio() && !d.isEntregado() && !d.isNoAplica())
                .map(d -> d.getRequisitoPeriodo().getRequisito().getNombre())
                .sorted()
                .toList();

        BigDecimal saldo = cargos.findByInscripcionId(i.getId()).stream()
                .filter(c -> c.getCuotaConcepto().getConceptoPago().isObligatorio())
                .map(Cargo::getSaldo)
                .filter(s -> s.signum() > 0)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal promedio = promedioTrabajos(conGrupo);
        boolean trabajosOk = promedio == null || promedio.compareTo(periodo.getNotaMinima()) >= 0;

        long faltas = asistencias.contar(conGrupo, EstadoAsistencia.FALTA);

        boolean calculado = pendientes.isEmpty() && saldo.signum() == 0 && trabajosOk;
        boolean apto = i.getAptitudForzada() != null ? i.getAptitudForzada() : calculado;

        return new AptitudResp(i.getId(), i.getAlumno().getId(), MovimientosDtos.nombre(i.getAlumno()),
                i.getSacramento().getNombre(), conGrupo.getGrupo() == null ? null : conGrupo.getGrupo().getNombre(),
                pendientes.isEmpty(), pendientes,
                saldo.signum() == 0, saldo,
                trabajosOk, promedio, periodo.getNotaMinima(),
                faltas, faltas >= periodo.getFaltasAlerta(),
                calculado, i.getAptitudForzada(), i.getMotivoForzado(), apto);
    }

    /**
     * Promedio de notas del alumno en los trabajos de su grupo.
     * Un trabajo obligatorio sin nota cuenta como 0 cuando ya paso su fecha de entrega
     * (o no tiene fecha). Los trabajos opcionales solo cuentan si tienen nota.
     * Devuelve null si todavia no hay nada que promediar.
     */
    BigDecimal promedioTrabajos(Inscripcion i) {
        if (i.getGrupo() == null) {
            return null;
        }
        Map<Long, BigDecimal> notas = entregas.findByInscripcionId(i.getId()).stream()
                .filter(e -> e.getNota() != null)
                .collect(Collectors.toMap(e -> e.getTrabajo().getId(), EntregaTrabajo::getNota));
        LocalDate hoy = LocalDate.now();
        List<BigDecimal> cuentan = new ArrayList<>();
        for (Trabajo t : trabajos.findByGrupoIdOrderByFechaEntrega(i.getGrupo().getId())) {
            BigDecimal nota = notas.get(t.getId());
            if (nota != null) {
                cuentan.add(nota);
            } else if (t.isObligatorio() && (t.getFechaEntrega() == null || t.getFechaEntrega().isBefore(hoy))) {
                cuentan.add(BigDecimal.ZERO);
            }
        }
        if (cuentan.isEmpty()) {
            return null;
        }
        BigDecimal suma = cuentan.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        return suma.divide(BigDecimal.valueOf(cuentan.size()), 2, RoundingMode.HALF_UP);
    }

    /** Lista de aptos y no aptos con lo que le falta a cada uno. */
    @Transactional(readOnly = true)
    public List<AptitudResp> reporte(Long periodoId, Long sacramentoId, Long grupoId) {
        return inscripcionesDe(periodoId, sacramentoId, grupoId).stream().map(this::evaluar).toList();
    }

    private List<Inscripcion> inscripcionesDe(Long periodoId, Long sacramentoId, Long grupoId) {
        if (acceso.esCatequista()) {
            if (grupoId == null) {
                throw new ReglaNegocioException("Indique el grupo");
            }
            acceso.verificarGrupo(Buscar.o404(grupos, grupoId, "Grupo"));
        }
        return inscripciones.filtrar(periodoId, sacramentoId, grupoId);
    }

    /** Alumnos que llegaron al numero de faltas sin justificar que genera alerta, una sola vez cada uno. */
    @Transactional(readOnly = true)
    public List<AptitudResp> alertasFaltas(Long periodoId, Long sacramentoId, Long grupoId) {
        return inscripcionesDe(periodoId, sacramentoId, grupoId).stream()
                .filter(i -> sacramentoId != null || preparacion.deGrupo(i) == i)
                .map(this::evaluar)
                .filter(AptitudResp::alertaFaltas)
                .toList();
    }

    public AptitudResp forzar(Long inscripcionId, ForzarAptitudReq req) {
        Inscripcion i = Buscar.o404(inscripciones, inscripcionId, "Inscripción");
        Buscar.periodoAbierto(i.getPeriodo());
        if (req.apto() != null && (req.motivo() == null || req.motivo().isBlank())) {
            throw new ReglaNegocioException("Indique el motivo para forzar el resultado");
        }
        i.setAptitudForzada(req.apto());
        i.setMotivoForzado(req.apto() == null ? null : req.motivo());
        return evaluar(i);
    }

    /**
     * Guarda en cada inscripcion vigente el resultado (APTO o NO_APTO).
     * No toca las inscripciones retiradas ni las que ya recibieron el sacramento.
     */
    public List<AptitudResp> registrarResultados(Long periodoId, Long sacramentoId) {
        List<AptitudResp> resultados = new ArrayList<>();
        Map<Long, Inscripcion> porId = inscripciones.filtrar(periodoId, sacramentoId, null).stream()
                .filter(i -> EVALUABLES.contains(i.getEstado()))
                .collect(Collectors.toMap(Inscripcion::getId, Function.identity()));
        for (Inscripcion i : porId.values()) {
            Buscar.periodoAbierto(i.getPeriodo());
            AptitudResp r = evaluar(i);
            i.setEstado(r.apto() ? EstadoInscripcion.APTO : EstadoInscripcion.NO_APTO);
            resultados.add(r);
        }
        return resultados;
    }
}
