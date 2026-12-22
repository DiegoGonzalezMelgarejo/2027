package com.parroquia.catequesis.servicio;

import com.parroquia.catequesis.dominio.*;
import com.parroquia.catequesis.repositorio.*;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

/**
 * Genera lo que un alumno debe cumplir al inscribirse: la lista de documentos pendientes
 * y un cargo por cada cuota de cada concepto de pago de su sacramento y periodo.
 */
@Component
@Transactional
public class GeneradorObligaciones {

    private final RequisitoPeriodoRepositorio requisitosPeriodo;
    private final ConceptoPagoRepositorio conceptos;
    private final DocumentoEntregadoRepositorio documentos;
    private final CargoRepositorio cargos;
    private final PrecioEspecialRepositorio preciosEspeciales;
    private final InscripcionRepositorio inscripciones;
    private final DescuentoRepositorio descuentos;

    public GeneradorObligaciones(RequisitoPeriodoRepositorio requisitosPeriodo, ConceptoPagoRepositorio conceptos,
                                 DocumentoEntregadoRepositorio documentos, CargoRepositorio cargos,
                                 PrecioEspecialRepositorio preciosEspeciales, InscripcionRepositorio inscripciones,
                                 DescuentoRepositorio descuentos) {
        this.requisitosPeriodo = requisitosPeriodo;
        this.conceptos = conceptos;
        this.documentos = documentos;
        this.cargos = cargos;
        this.preciosEspeciales = preciosEspeciales;
        this.inscripciones = inscripciones;
        this.descuentos = descuentos;
    }

    public void generarTodo(Inscripcion inscripcion) {
        Long periodoId = inscripcion.getPeriodo().getId();
        Long sacramentoId = inscripcion.getSacramento().getId();
        requisitosPeriodo.findByPeriodoIdAndSacramentoId(periodoId, sacramentoId)
                .forEach(rp -> generarDocumento(inscripcion, rp));
        conceptos.findByPeriodoIdAndSacramentoId(periodoId, sacramentoId)
                .forEach(c -> generarCargos(inscripcion, c));
    }

    public void generarDocumento(Inscripcion inscripcion, RequisitoPeriodo rp) {
        if (documentos.existsByInscripcionIdAndRequisitoPeriodoId(inscripcion.getId(), rp.getId())) {
            return;
        }
        DocumentoEntregado doc = new DocumentoEntregado();
        doc.setInscripcion(inscripcion);
        doc.setRequisitoPeriodo(rp);
        // Si ya lo entrego para otro sacramento del periodo, no se le pide de nuevo.
        documentos.findMismoDocumento(inscripcion.getAlumno().getId(), inscripcion.getPeriodo().getId(),
                        rp.getRequisito().getId(), inscripcion.getId()).stream()
                .filter(DocumentoEntregado::isEntregado)
                .findFirst()
                .ifPresent(otro -> {
                    doc.setEntregado(true);
                    doc.setFecha(otro.getFecha());
                    doc.setFechaExpedicion(otro.getFechaExpedicion());
                    doc.setRecibidoPor(otro.getRecibidoPor());
                });
        documentos.save(doc);
    }

    public void generarCargos(Inscripcion inscripcion, ConceptoPago concepto) {
        List<BigDecimal> montos = montosPorCuota(inscripcion, concepto);
        boolean especial = precioEspecial(inscripcion.getAlumno(), concepto).isPresent();
        List<CuotaConcepto> cuotas = concepto.getCuotas();
        for (int i = 0; i < cuotas.size(); i++) {
            CuotaConcepto cuota = cuotas.get(i);
            if (cargos.existsByInscripcionIdAndCuotaConceptoId(inscripcion.getId(), cuota.getId())) {
                continue;
            }
            Cargo cargo = new Cargo();
            cargo.setInscripcion(inscripcion);
            cargo.setCuotaConcepto(cuota);
            cargo.setMonto(montos.get(i));
            cargo.setPrecioEspecial(especial);
            cargos.save(cargo);
        }
    }

    /** Aplica a los ya inscritos un requisito agregado despues de abrir el periodo. */
    public int aplicarRequisitoAInscritos(RequisitoPeriodo rp) {
        List<Inscripcion> vigentes = inscripciones.findVigentes(rp.getPeriodo().getId(), rp.getSacramento().getId());
        vigentes.forEach(i -> generarDocumento(i, rp));
        return vigentes.size();
    }

    /** Aplica a los ya inscritos un concepto de pago agregado despues de abrir el periodo. */
    public int aplicarConceptoAInscritos(ConceptoPago concepto) {
        List<Inscripcion> vigentes = inscripciones.findVigentes(concepto.getPeriodo().getId(), concepto.getSacramento().getId());
        vigentes.forEach(i -> generarCargos(i, concepto));
        return vigentes.size();
    }

    /**
     * Recalcula los cargos de un concepto para los alumnos vigentes de una familia
     * cuando el parroco asigna, cambia o quita su precio especial.
     */
    public void recalcularFamilia(Familia familia, ConceptoPago concepto) {
        List<Inscripcion> vigentes = inscripciones.findVigentesDeFamilia(
                familia.getId(), concepto.getPeriodo().getId(), concepto.getSacramento().getId());
        vigentes.forEach(i -> recalcular(i, concepto));
    }

    /** Pone los cargos del alumno al precio que le toca: normal o especial, menos su descuento. */
    public void recalcular(Inscripcion inscripcion, ConceptoPago concepto) {
        List<BigDecimal> montos = montosPorCuota(inscripcion, concepto);
        boolean especial = precioEspecial(inscripcion.getAlumno(), concepto).isPresent();
        for (Cargo cargo : cargos.findByInscripcionYConcepto(inscripcion.getId(), concepto.getId())) {
            BigDecimal nuevo = montos.get(cargo.getCuotaConcepto().getNumero() - 1);
            if (nuevo.compareTo(cargo.getPagado()) < 0) {
                throw new ReglaNegocioException("La cuota " + cargo.getCuotaConcepto().getNumero()
                        + " de " + concepto.getNombre() + " ya tiene pagado más que el nuevo precio");
            }
            cargo.setMonto(nuevo);
            cargo.setPrecioEspecial(especial);
        }
    }

    private Optional<PrecioEspecial> precioEspecial(Alumno alumno, ConceptoPago concepto) {
        if (alumno.getFamilia() == null) {
            return Optional.empty();
        }
        return preciosEspeciales.findByFamiliaIdAndConceptoPagoId(alumno.getFamilia().getId(), concepto.getId());
    }

    private List<BigDecimal> montosPorCuota(Inscripcion inscripcion, ConceptoPago concepto) {
        List<BigDecimal> montos = montosSinDescuento(inscripcion.getAlumno(), concepto);
        return descuentos.findByInscripcionIdAndConceptoPagoId(inscripcion.getId(), concepto.getId())
                .map(d -> Montos.descontar(montos, d.getValor()))
                .orElse(montos);
    }

    /** Lo que pagaria el alumno por el concepto si no tuviera descuento. */
    BigDecimal precioSinDescuento(Alumno alumno, ConceptoPago concepto) {
        return montosSinDescuento(alumno, concepto).stream().reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private List<BigDecimal> montosSinDescuento(Alumno alumno, ConceptoPago concepto) {
        return precioEspecial(alumno, concepto)
                .map(pe -> Montos.repartir(pe.getMontoTotal(), concepto.getCuotas().size()))
                .orElseGet(() -> concepto.getCuotas().stream().map(CuotaConcepto::getMonto).toList());
    }
}
