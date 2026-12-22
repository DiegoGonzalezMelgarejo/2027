package com.parroquia.catequesis.servicio;

import com.parroquia.catequesis.dominio.*;
import com.parroquia.catequesis.repositorio.*;
import com.parroquia.catequesis.web.dto.ConfiguracionDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Service
@Transactional
public class ConfiguracionServicio {

    private final PeriodoRepositorio periodos;
    private final SacramentoRepositorio sacramentos;
    private final RequisitoRepositorio requisitos;
    private final RequisitoPeriodoRepositorio requisitosPeriodo;
    private final ConceptoPagoRepositorio conceptos;
    private final GeneradorObligaciones generador;

    public ConfiguracionServicio(PeriodoRepositorio periodos, SacramentoRepositorio sacramentos,
                                 RequisitoRepositorio requisitos, RequisitoPeriodoRepositorio requisitosPeriodo,
                                 ConceptoPagoRepositorio conceptos, GeneradorObligaciones generador) {
        this.periodos = periodos;
        this.sacramentos = sacramentos;
        this.requisitos = requisitos;
        this.requisitosPeriodo = requisitosPeriodo;
        this.conceptos = conceptos;
        this.generador = generador;
    }

    // ---------------------------------------------------------------- periodos

    @Transactional(readOnly = true)
    public List<Periodo> listarPeriodos() {
        return periodos.findAll(org.springframework.data.domain.Sort.by("fechaInicio").descending());
    }

    @Transactional(readOnly = true)
    public Periodo periodo(Long id) {
        return Buscar.o404(periodos, id, "Periodo");
    }

    public Periodo guardarPeriodo(Long id, PeriodoReq req) {
        if (req.fechaFin().isBefore(req.fechaInicio())) {
            throw new ReglaNegocioException("La fecha fin debe ser posterior a la fecha inicio");
        }
        Periodo p = id == null ? new Periodo() : periodo(id);
        if (id != null) {
            Buscar.periodoAbierto(p);
        }
        p.setNombre(req.nombre());
        p.setFechaInicio(req.fechaInicio());
        p.setFechaFin(req.fechaFin());
        if (req.faltasAlerta() != null) {
            p.setFaltasAlerta(req.faltasAlerta());
        }
        if (req.notaMinima() != null) {
            p.setNotaMinima(req.notaMinima());
        }
        return periodos.save(p);
    }

    public Periodo cambiarEstado(Long id, EstadoPeriodo estado) {
        Periodo p = periodo(id);
        if (p.isCerrado()) {
            throw new ReglaNegocioException("Un periodo cerrado no se puede reabrir");
        }
        p.setEstado(estado);
        return p;
    }

    // ------------------------------------------------------------- sacramentos

    @Transactional(readOnly = true)
    public List<Sacramento> listarSacramentos() {
        return sacramentos.findAll(org.springframework.data.domain.Sort.by("id"));
    }

    public Sacramento guardarSacramento(Long id, SacramentoReq req) {
        Sacramento s = id == null ? new Sacramento() : Buscar.o404(sacramentos, id, "Sacramento");
        s.setNombre(req.nombre());
        s.setEdadMinima(req.edadMinima());
        if (req.tipo() != null) {
            s.setTipo(req.tipo());
        }
        if (req.activo() != null) {
            s.setActivo(req.activo());
        }
        return sacramentos.save(s);
    }

    // -------------------------------------------------------------- requisitos

    @Transactional(readOnly = true)
    public List<Requisito> listarRequisitos() {
        return requisitos.findAll(org.springframework.data.domain.Sort.by("nombre"));
    }

    public Requisito guardarRequisito(Long id, RequisitoReq req) {
        Requisito r = id == null ? new Requisito() : Buscar.o404(requisitos, id, "Requisito");
        r.setNombre(req.nombre());
        r.setDescripcion(req.descripcion());
        if (req.activo() != null) {
            r.setActivo(req.activo());
        }
        return requisitos.save(r);
    }

    @Transactional(readOnly = true)
    public List<RequisitoPeriodo> requisitosDelPeriodo(Long periodoId, Long sacramentoId) {
        return sacramentoId == null
                ? requisitosPeriodo.findByPeriodoId(periodoId)
                : requisitosPeriodo.findByPeriodoIdAndSacramentoId(periodoId, sacramentoId);
    }

    public RequisitoPeriodo agregarRequisitoAlPeriodo(RequisitoPeriodoReq req) {
        Periodo periodo = periodo(req.periodoId());
        Buscar.periodoAbierto(periodo);
        RequisitoPeriodo rp = new RequisitoPeriodo();
        rp.setPeriodo(periodo);
        rp.setSacramento(Buscar.o404(sacramentos, req.sacramentoId(), "Sacramento"));
        rp.setRequisito(Buscar.o404(requisitos, req.requisitoId(), "Requisito"));
        rp.setObligatorio(req.obligatorio() == null || req.obligatorio());
        rp.setFechaLimite(req.fechaLimite());
        rp.setVigenciaDias(req.vigenciaDias());
        rp = requisitosPeriodo.saveAndFlush(rp);
        if (Boolean.TRUE.equals(req.aplicarAInscritos())) {
            generador.aplicarRequisitoAInscritos(rp);
        }
        return rp;
    }

    public RequisitoPeriodo actualizarRequisitoDelPeriodo(Long id, Boolean obligatorio, LocalDate fechaLimite, Integer vigenciaDias) {
        if (vigenciaDias != null && vigenciaDias <= 0) {
            throw new ReglaNegocioException("La vigencia debe ser de al menos un día");
        }
        RequisitoPeriodo rp = Buscar.o404(requisitosPeriodo, id, "Requisito del periodo");
        Buscar.periodoAbierto(rp.getPeriodo());
        if (obligatorio != null) {
            rp.setObligatorio(obligatorio);
        }
        rp.setFechaLimite(fechaLimite);
        rp.setVigenciaDias(vigenciaDias);
        return rp;
    }

    // -------------------------------------------------------- conceptos de pago

    @Transactional(readOnly = true)
    public List<ConceptoPago> conceptosDelPeriodo(Long periodoId, Long sacramentoId) {
        List<ConceptoPago> lista = sacramentoId == null
                ? conceptos.findByPeriodoId(periodoId)
                : conceptos.findByPeriodoIdAndSacramentoId(periodoId, sacramentoId);
        lista.forEach(c -> c.getCuotas().size());
        return lista;
    }

    public ConceptoPago crearConcepto(ConceptoPagoReq req) {
        Periodo periodo = periodo(req.periodoId());
        Buscar.periodoAbierto(periodo);
        ConceptoPago c = new ConceptoPago();
        c.setPeriodo(periodo);
        c.setSacramento(Buscar.o404(sacramentos, req.sacramentoId(), "Sacramento"));
        c.setNombre(req.nombre());
        c.setMontoTotal(req.montoTotal());
        c.setObligatorio(req.obligatorio() == null || req.obligatorio());
        c.setNumeroCuotas(req.numeroCuotas());
        construirCuotas(c, req);
        c = conceptos.saveAndFlush(c);
        if (Boolean.TRUE.equals(req.aplicarAInscritos())) {
            generador.aplicarConceptoAInscritos(c);
        }
        return c;
    }

    private void construirCuotas(ConceptoPago c, ConceptoPagoReq req) {
        int n = req.numeroCuotas();
        if (req.cuotas() != null && !req.cuotas().isEmpty()) {
            if (req.cuotas().size() != n) {
                throw new ReglaNegocioException("Se indicaron " + n + " cuotas pero se enviaron " + req.cuotas().size());
            }
            BigDecimal suma = req.cuotas().stream().map(CuotaReq::monto).reduce(BigDecimal.ZERO, BigDecimal::add);
            if (suma.compareTo(req.montoTotal()) != 0) {
                throw new ReglaNegocioException("Las cuotas suman " + suma + " y el total es " + req.montoTotal());
            }
            for (int i = 0; i < n; i++) {
                agregarCuota(c, i + 1, req.cuotas().get(i).monto(), req.cuotas().get(i).fechaVencimiento());
            }
            return;
        }
        List<BigDecimal> montos = Montos.repartir(req.montoTotal(), n);
        for (int i = 0; i < n; i++) {
            LocalDate vence = req.primerVencimiento() == null ? null : req.primerVencimiento().plusMonths(i);
            agregarCuota(c, i + 1, montos.get(i), vence);
        }
    }

    private void agregarCuota(ConceptoPago c, int numero, BigDecimal monto, LocalDate vence) {
        CuotaConcepto cuota = new CuotaConcepto();
        cuota.setConceptoPago(c);
        cuota.setNumero(numero);
        cuota.setMonto(monto);
        cuota.setFechaVencimiento(vence);
        c.getCuotas().add(cuota);
    }
}
