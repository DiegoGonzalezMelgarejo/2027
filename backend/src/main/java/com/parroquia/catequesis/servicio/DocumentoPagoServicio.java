package com.parroquia.catequesis.servicio;

import com.parroquia.catequesis.dominio.*;
import com.parroquia.catequesis.repositorio.*;
import com.parroquia.catequesis.web.dto.MovimientosDtos;
import com.parroquia.catequesis.web.dto.MovimientosDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Documentos entregados (solo se marcan) y estado de cuenta con registro de pagos. */
@Service
@Transactional
public class DocumentoPagoServicio {

    private final InscripcionRepositorio inscripciones;
    private final DocumentoEntregadoRepositorio documentos;
    private final CargoRepositorio cargos;
    private final PagoRepositorio pagos;
    private final DescuentoRepositorio descuentos;
    private final GrupoRepositorio grupos;
    private final PeriodoRepositorio periodos;
    private final GeneradorObligaciones generador;
    private final Acceso acceso;

    public DocumentoPagoServicio(InscripcionRepositorio inscripciones, DocumentoEntregadoRepositorio documentos,
                                 CargoRepositorio cargos, PagoRepositorio pagos, DescuentoRepositorio descuentos,
                                 GrupoRepositorio grupos, PeriodoRepositorio periodos, GeneradorObligaciones generador,
                                 Acceso acceso) {
        this.inscripciones = inscripciones;
        this.documentos = documentos;
        this.cargos = cargos;
        this.pagos = pagos;
        this.descuentos = descuentos;
        this.grupos = grupos;
        this.periodos = periodos;
        this.generador = generador;
        this.acceso = acceso;
    }

    @Transactional(readOnly = true)
    public List<DocumentoResp> documentos(Long inscripcionId) {
        Buscar.o404(inscripciones, inscripcionId, "Inscripción");
        return documentos.findByInscripcionId(inscripcionId).stream()
                .map(DocumentoResp::de)
                .sorted(Comparator.comparing(DocumentoResp::requisito))
                .toList();
    }

    public DocumentoResp marcarDocumento(Long documentoId, MarcaDocumentoReq req) {
        DocumentoEntregado d = Buscar.o404(documentos, documentoId, "Documento");
        Buscar.periodoAbierto(d.getInscripcion().getPeriodo());
        boolean noAplica = Boolean.TRUE.equals(req.noAplica());
        if (noAplica && req.entregado()) {
            throw new ReglaNegocioException("Un documento que no aplica no se puede marcar como entregado");
        }
        boolean cambiaEntrega = d.isEntregado() || req.entregado();
        marcar(d, req, noAplica);
        // Es el mismo papel para los otros sacramentos que prepara en el periodo.
        // "No aplica" si depende del sacramento, asi que no se copia.
        if (cambiaEntrega) {
            Inscripcion i = d.getInscripcion();
            documentos.findMismoDocumento(i.getAlumno().getId(), i.getPeriodo().getId(),
                            d.getRequisitoPeriodo().getRequisito().getId(), i.getId()).stream()
                    .filter(otro -> !otro.isNoAplica())
                    .forEach(otro -> marcar(otro, req, false));
        }
        return DocumentoResp.de(d);
    }

    private void marcar(DocumentoEntregado d, MarcaDocumentoReq req, boolean noAplica) {
        boolean resuelto = req.entregado() || noAplica;
        d.setEntregado(req.entregado());
        d.setNoAplica(noAplica);
        d.setFecha(!resuelto ? null : req.fecha() == null ? LocalDate.now() : req.fecha());
        d.setFechaExpedicion(req.entregado() ? req.fechaExpedicion() : null);
        d.setRecibidoPor(resuelto ? acceso.nombreUsuario() : null);
    }

    @Transactional(readOnly = true)
    public EstadoCuentaResp estadoCuenta(Long inscripcionId) {
        Inscripcion i = Buscar.o404(inscripciones, inscripcionId, "Inscripción");
        List<CargoResp> lista = cargos.findByInscripcionId(inscripcionId).stream()
                .map(CargoResp::de)
                .sorted(Comparator.comparing(CargoResp::concepto).thenComparing(CargoResp::cuota))
                .toList();
        BigDecimal total = sumar(lista, CargoResp::monto);
        BigDecimal pagado = sumar(lista, CargoResp::pagado);
        return new EstadoCuentaResp(i.getId(), MovimientosDtos.nombre(i.getAlumno()), i.getSacramento().getNombre(),
                lista, descuentos.findByInscripcionId(inscripcionId).stream().map(DescuentoResp::de).toList(),
                total, pagado, total.subtract(pagado));
    }

    /**
     * Cuentas de los alumnos de un grupo, una por sacramento que preparan: tambien las inscripciones
     * que no llevan el grupo porque lo comparten con la del sacramento mayor.
     */
    @Transactional(readOnly = true)
    public List<CuentaResp> cuentasDelGrupo(Long grupoId) {
        Grupo g = Buscar.o404(grupos, grupoId, "Grupo");
        return cuentas(inscripciones.filtrar(g.getPeriodo().getId(), null, grupoId));
    }

    /** Cuentas de todas las inscripciones vigentes del periodo. */
    @Transactional(readOnly = true)
    public List<CuentaResp> cuentasDelPeriodo(Long periodoId) {
        Buscar.o404(periodos, periodoId, "Periodo");
        return cuentas(inscripciones.filtrar(periodoId, null, null));
    }

    private List<CuentaResp> cuentas(List<Inscripcion> lista) {
        if (lista.isEmpty()) {
            return List.of();
        }
        Map<Long, List<CargoResp>> porInscripcion = cargos.findConPagos(lista).stream()
                .collect(Collectors.groupingBy(c -> c.getInscripcion().getId(),
                        Collectors.mapping(CargoResp::de, Collectors.toList())));
        return lista.stream().map(i -> {
            List<CargoResp> suyos = porInscripcion.getOrDefault(i.getId(), List.of());
            return new CuentaResp(i.getId(), i.getAlumno().getId(), MovimientosDtos.nombre(i.getAlumno()),
                    i.getSacramento().getNombre(), sumar(suyos, CargoResp::monto), sumar(suyos, CargoResp::pagado),
                    sumar(suyos, CargoResp::saldo),
                    sumar(suyos.stream().filter(CargoResp::vencido).toList(), CargoResp::saldo));
        }).toList();
    }

    private static BigDecimal sumar(List<CargoResp> lista, Function<CargoResp, BigDecimal> valor) {
        return lista.stream().map(valor).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /** Un descuento por concepto: si ya habia uno, lo reemplaza. */
    public EstadoCuentaResp darDescuento(Long inscripcionId, DescuentoReq req) {
        Inscripcion i = editable(inscripcionId);
        List<Cargo> delConcepto = cargos.findByInscripcionYConcepto(inscripcionId, req.conceptoPagoId());
        if (delConcepto.isEmpty()) {
            throw new ReglaNegocioException("El alumno no tiene cobros de ese concepto");
        }
        ConceptoPago concepto = delConcepto.get(0).getCuotaConcepto().getConceptoPago();
        BigDecimal precio = generador.precioSinDescuento(i.getAlumno(), concepto);
        if (req.valor().compareTo(precio) > 0) {
            throw new ReglaNegocioException("El descuento no puede superar el precio, que es " + precio);
        }
        Descuento d = descuentos.findByInscripcionIdAndConceptoPagoId(inscripcionId, concepto.getId())
                .orElseGet(Descuento::new);
        d.setInscripcion(i);
        d.setConceptoPago(concepto);
        d.setValor(req.valor());
        d.setMotivo(req.motivo().trim());
        d.setAutorizadoPor(acceso.nombreUsuario());
        d.setFecha(OffsetDateTime.now());
        descuentos.saveAndFlush(d);
        generador.recalcular(i, concepto);
        return estadoCuenta(inscripcionId);
    }

    public EstadoCuentaResp quitarDescuento(Long inscripcionId, Long descuentoId) {
        Inscripcion i = editable(inscripcionId);
        Descuento d = Buscar.o404(descuentos, descuentoId, "Descuento");
        if (!d.getInscripcion().getId().equals(inscripcionId)) {
            throw new NoEncontradoException("Descuento", descuentoId);
        }
        descuentos.delete(d);
        descuentos.flush();
        generador.recalcular(i, d.getConceptoPago());
        return estadoCuenta(inscripcionId);
    }

    private Inscripcion editable(Long inscripcionId) {
        Inscripcion i = Buscar.o404(inscripciones, inscripcionId, "Inscripción");
        Buscar.periodoAbierto(i.getPeriodo());
        if (!i.isVigente()) {
            throw new ReglaNegocioException("La inscripción está retirada");
        }
        return i;
    }

    /** Registra un pago o abono parcial a una cuota. No puede superar el saldo. */
    public PagoResp registrarPago(Long cargoId, PagoReq req) {
        Cargo c = Buscar.o404(cargos, cargoId, "Cargo");
        Buscar.periodoAbierto(c.getInscripcion().getPeriodo());
        if (req.monto().compareTo(c.getSaldo()) > 0) {
            throw new ReglaNegocioException("El pago de " + req.monto() + " supera el saldo de la cuota, que es " + c.getSaldo());
        }
        Pago p = new Pago();
        p.setCargo(c);
        p.setMonto(req.monto());
        p.setFecha(req.fecha() == null ? LocalDate.now() : req.fecha());
        p.setMetodo(req.metodo());
        p.setNumeroRecibo(req.numeroRecibo() == null || req.numeroRecibo().isBlank() ? null : req.numeroRecibo().trim());
        p.setRegistradoPor(acceso.nombreUsuario());
        p = pagos.save(p);
        c.getPagos().add(p);
        return PagoResp.de(p);
    }
}
