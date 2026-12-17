package com.parroquia.catequesis.servicio;

import com.parroquia.catequesis.dominio.*;
import com.parroquia.catequesis.repositorio.*;
import com.parroquia.catequesis.web.dto.MovimientosDtos;
import com.parroquia.catequesis.web.dto.MovimientosDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

/** Documentos entregados (solo se marcan) y estado de cuenta con registro de pagos. */
@Service
@Transactional
public class DocumentoPagoServicio {

    private final InscripcionRepositorio inscripciones;
    private final DocumentoEntregadoRepositorio documentos;
    private final CargoRepositorio cargos;
    private final PagoRepositorio pagos;
    private final Acceso acceso;

    public DocumentoPagoServicio(InscripcionRepositorio inscripciones, DocumentoEntregadoRepositorio documentos,
                                 CargoRepositorio cargos, PagoRepositorio pagos, Acceso acceso) {
        this.inscripciones = inscripciones;
        this.documentos = documentos;
        this.cargos = cargos;
        this.pagos = pagos;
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
        d.setEntregado(req.entregado());
        if (req.entregado()) {
            d.setFecha(req.fecha() == null ? LocalDate.now() : req.fecha());
            d.setRecibidoPor(acceso.nombreUsuario());
        } else {
            d.setFecha(null);
            d.setRecibidoPor(null);
        }
        return DocumentoResp.de(d);
    }

    @Transactional(readOnly = true)
    public EstadoCuentaResp estadoCuenta(Long inscripcionId) {
        Inscripcion i = Buscar.o404(inscripciones, inscripcionId, "Inscripción");
        List<CargoResp> lista = cargos.findByInscripcionId(inscripcionId).stream()
                .map(CargoResp::de)
                .sorted(Comparator.comparing(CargoResp::concepto).thenComparing(CargoResp::cuota))
                .toList();
        BigDecimal total = lista.stream().map(CargoResp::monto).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal pagado = lista.stream().map(CargoResp::pagado).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new EstadoCuentaResp(i.getId(), MovimientosDtos.nombre(i.getAlumno()), lista, total, pagado,
                total.subtract(pagado));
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
